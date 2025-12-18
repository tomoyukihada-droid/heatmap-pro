import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import type { EventType, Project } from '@/types/database'

// CORS headers for cross-origin tracking
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

// Handle preflight requests
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  })
}

interface TrackingEvent {
  type: string
  sessionId: string
  visitorId?: string
  trackingId: string
  pageUrl?: string
  pagePath?: string
  pageTitle?: string
  timestamp: string
  data?: Record<string, unknown>
  // Session start specific fields
  userAgent?: string
  deviceType?: string
  screenWidth?: number
  screenHeight?: number
  viewportWidth?: number
  viewportHeight?: number
  referrer?: string
  landingPage?: string
}

export async function POST(request: NextRequest) {
  try {
    // Parse the request body
    let events: TrackingEvent[]
    
    const contentType = request.headers.get('content-type')
    if (contentType?.includes('application/json')) {
      events = await request.json()
    } else {
      // Handle sendBeacon blob
      const text = await request.text()
      events = JSON.parse(text)
    }

    if (!Array.isArray(events) || events.length === 0) {
      return new NextResponse(JSON.stringify({ error: 'Invalid events data' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabase = createServiceClient()

    // Process each event
    for (const event of events) {
      if (!event.trackingId || !event.sessionId) {
        continue // Skip invalid events
      }

      // Verify the tracking ID exists and get project
      const { data: projectData } = await supabase
        .from('projects')
        .select('id, is_active')
        .eq('tracking_id', event.trackingId)
        .single()

      const project = projectData as Pick<Project, 'id' | 'is_active'> | null

      if (!project || !project.is_active) {
        continue // Skip events for invalid or inactive projects
      }

      if (event.type === 'session_start') {
        // Create or update session
        await handleSessionStart(supabase, project.id, event, request)
      } else {
        // Store regular event
        await handleEvent(supabase, project.id, event)
      }
    }

    return new NextResponse(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[Track API Error]', error)
    return new NextResponse(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function handleSessionStart(
  supabase: any,
  projectId: string,
  event: TrackingEvent,
  request: NextRequest
) {
  // Get IP address from headers
  const forwardedFor = request.headers.get('x-forwarded-for')
  const realIp = request.headers.get('x-real-ip')
  const ipAddress = forwardedFor?.split(',')[0] || realIp || null

  // Check if session already exists
  const { data: existingSession } = await supabase
    .from('sessions')
    .select('id')
    .eq('project_id', projectId)
    .eq('session_id', event.sessionId)
    .single()

  if (existingSession) {
    // Session already exists, skip
    return
  }

  // Create new session
  await supabase.from('sessions').insert({
    project_id: projectId,
    session_id: event.sessionId,
    visitor_id: event.visitorId || null,
    user_agent: event.userAgent || null,
    device_type: (event.deviceType as 'desktop' | 'mobile' | 'tablet') || null,
    screen_width: event.screenWidth || null,
    screen_height: event.screenHeight || null,
    viewport_width: event.viewportWidth || null,
    viewport_height: event.viewportHeight || null,
    referrer: event.referrer || null,
    landing_page: event.landingPage || null,
    ip_address: ipAddress,
    is_bot: false,
  })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function handleEvent(
  supabase: any,
  projectId: string,
  event: TrackingEvent
) {
  // Get the internal session ID from the client session ID
  const { data: session } = await supabase
    .from('sessions')
    .select('id')
    .eq('project_id', projectId)
    .eq('session_id', event.sessionId)
    .single()

  if (!session) {
    // Session not found - create it on the fly
    const { data: newSession } = await supabase
      .from('sessions')
      .insert({
        project_id: projectId,
        session_id: event.sessionId,
        visitor_id: event.visitorId || null,
        is_bot: false,
      })
      .select('id')
      .single()

    if (!newSession) {
      return
    }

    // Match event definition and insert event
    const matchedDefinitionId = await matchEventDefinition(supabase, projectId, event)
    await insertEvent(supabase, newSession.id, event, matchedDefinitionId)
  } else {
    // Match event definition and insert event
    const matchedDefinitionId = await matchEventDefinition(supabase, projectId, event)
    await insertEvent(supabase, session.id, event, matchedDefinitionId)
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function matchEventDefinition(
  supabase: any,
  projectId: string,
  event: TrackingEvent
): Promise<string | null> {
  // Get active event definitions for this project
  const { data: definitions } = await supabase
    .from('event_definitions')
    .select('*')
    .eq('project_id', projectId)
    .eq('is_active', true)
    .eq('trigger_type', event.type)

  if (!definitions || definitions.length === 0) {
    return null
  }

  // Check each definition
  for (const def of definitions) {
    let matches = true

    // Check path match condition
    if (def.path_match) {
      const pagePath = event.pagePath || ''
      const matchType = def.path_match_type || 'exact'

      switch (matchType) {
        case 'exact':
          if (pagePath !== def.path_match) {
            matches = false
          }
          break
        case 'contains':
          if (!pagePath.includes(def.path_match)) {
            matches = false
          }
          break
        case 'starts_with':
          if (!pagePath.startsWith(def.path_match)) {
            matches = false
          }
          break
        case 'regex':
          try {
            const regex = new RegExp(def.path_match)
            if (!regex.test(pagePath)) {
              matches = false
            }
          } catch {
            // Invalid regex, skip this definition
            matches = false
          }
          break
      }
    }

    if (!matches) {
      continue
    }

    // For click events, check selector match
    if (event.type === 'click' && def.selector) {
      const elementData = event.data?.element as any
      const elementId = event.data?.elementId as string | null
      const elementClassName = event.data?.elementClassName as string | null
      const elementTagName = event.data?.elementTagName as string | null

      // Try to match selector
      // Simple matching: check if selector matches element ID, class, or tag
      const selector = def.selector.trim()
      
      // ID selector (#id)
      if (selector.startsWith('#')) {
        const expectedId = selector.substring(1)
        if (elementId !== expectedId) {
          matches = false
        }
      }
      // Class selector (.class)
      else if (selector.startsWith('.')) {
        const expectedClass = selector.substring(1)
        if (!elementClassName || !elementClassName.split(' ').includes(expectedClass)) {
          matches = false
        }
      }
      // Tag selector (tag)
      else if (!selector.includes(' ') && !selector.includes('[') && !selector.includes(':')) {
        if (elementTagName?.toLowerCase() !== selector.toLowerCase()) {
          matches = false
        }
      }
      // Complex selector - try to match using DOM (if available)
      // For now, we'll do a simple check on the element data
      else {
        // For complex selectors, we check if the element info matches
        // This is a simplified matching - in production, you might want to use a CSS selector library
        const hasId = selector.includes('#') && elementId
        const hasClass = selector.includes('.') && elementClassName
        const hasTag = !selector.includes('#') && !selector.includes('.') && elementTagName

        if (!hasId && !hasClass && !hasTag) {
          matches = false
        }
      }
    }

    if (matches) {
      return def.id
    }
  }

  return null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function insertEvent(
  supabase: any,
  sessionId: string,
  event: TrackingEvent,
  eventDefinitionId: string | null = null
) {
  // Map event type to database enum
  const typeMap: Record<string, EventType> = {
    pageview: 'pageview',
    click: 'click',
    scroll: 'scroll',
    mousemove: 'mousemove',
    attention: 'attention',
    form_submit: 'form_submit',
    form_focus: 'form_focus',
    custom: 'custom',
  }

  const eventType = typeMap[event.type]
  if (!eventType) {
    return // Skip unknown event types
  }

  // Extract normalized coordinates for click events
  let normalizedX: number | null = null
  let normalizedY: number | null = null

  if (event.type === 'click' && event.data) {
    normalizedX = typeof event.data.normalizedX === 'number' ? event.data.normalizedX : null
    normalizedY = typeof event.data.normalizedY === 'number' ? event.data.normalizedY : null
  }

  await supabase.from('events').insert({
    session_id: sessionId,
    type: eventType,
    page_url: event.pageUrl || '',
    page_path: event.pagePath || null,
    page_title: event.pageTitle || null,
    data: event.data || {},
    normalized_x: normalizedX,
    normalized_y: normalizedY,
    event_definition_id: eventDefinitionId,
  })
}

