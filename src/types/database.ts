export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type EventType = 
  | 'pageview'
  | 'click'
  | 'scroll'
  | 'mousemove'
  | 'attention'
  | 'form_submit'
  | 'form_focus'
  | 'custom'

export type StepType = 
  | 'pageview'
  | 'click'
  | 'form_submit'
  | 'custom'

export type DeviceType = 'desktop' | 'mobile' | 'tablet'
export type MemberRole = 'owner' | 'member'
export type ProjectRole = 'owner' | 'viewer'
export type TriggerType = 'click' | 'pageview' | 'form_submit' | 'custom'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      projects: {
        Row: {
          id: string
          user_id: string
          organization_id: string | null
          name: string
          domain: string
          tracking_id: string
          is_active: boolean
          settings: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          organization_id?: string | null
          name: string
          domain: string
          tracking_id?: string
          is_active?: boolean
          settings?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          organization_id?: string | null
          name?: string
          domain?: string
          tracking_id?: string
          is_active?: boolean
          settings?: Json
          created_at?: string
          updated_at?: string
        }
      }
      organizations: {
        Row: {
          id: string
          name: string
          slug: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          created_at?: string
          updated_at?: string
        }
      }
      organization_members: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          role: MemberRole
          invited_by: string | null
          joined_at: string
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          role?: MemberRole
          invited_by?: string | null
          joined_at?: string
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          role?: MemberRole
          invited_by?: string | null
          joined_at?: string
          created_at?: string
        }
      }
      event_definitions: {
        Row: {
          id: string
          project_id: string
          name: string
          trigger_type: TriggerType
          selector: string | null
          path_match: string | null
          path_match_type: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          name: string
          trigger_type: TriggerType
          selector?: string | null
          path_match?: string | null
          path_match_type?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          name?: string
          trigger_type?: TriggerType
          selector?: string | null
          path_match?: string | null
          path_match_type?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      sessions: {
        Row: {
          id: string
          project_id: string
          session_id: string
          visitor_id: string | null
          user_agent: string | null
          device_type: DeviceType | null
          screen_width: number | null
          screen_height: number | null
          viewport_width: number | null
          viewport_height: number | null
          referrer: string | null
          landing_page: string | null
          country: string | null
          city: string | null
          ip_address: string | null
          started_at: string
          ended_at: string | null
          is_bot: boolean
        }
        Insert: {
          id?: string
          project_id: string
          session_id: string
          visitor_id?: string | null
          user_agent?: string | null
          device_type?: DeviceType | null
          screen_width?: number | null
          screen_height?: number | null
          viewport_width?: number | null
          viewport_height?: number | null
          referrer?: string | null
          landing_page?: string | null
          country?: string | null
          city?: string | null
          ip_address?: string | null
          started_at?: string
          ended_at?: string | null
          is_bot?: boolean
        }
        Update: {
          id?: string
          project_id?: string
          session_id?: string
          visitor_id?: string | null
          user_agent?: string | null
          device_type?: DeviceType | null
          screen_width?: number | null
          screen_height?: number | null
          viewport_width?: number | null
          viewport_height?: number | null
          referrer?: string | null
          landing_page?: string | null
          country?: string | null
          city?: string | null
          ip_address?: string | null
          started_at?: string
          ended_at?: string | null
          is_bot?: boolean
        }
      }
      events: {
        Row: {
          id: string
          session_id: string
          type: EventType
          page_url: string
          page_path: string | null
          page_title: string | null
          data: Json
          normalized_x: number | null
          normalized_y: number | null
          event_definition_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          type: EventType
          page_url: string
          page_path?: string | null
          page_title?: string | null
          data?: Json
          normalized_x?: number | null
          normalized_y?: number | null
          event_definition_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          session_id?: string
          type?: EventType
          page_url?: string
          page_path?: string | null
          page_title?: string | null
          data?: Json
          normalized_x?: number | null
          normalized_y?: number | null
          event_definition_id?: string | null
          created_at?: string
        }
      }
      funnels: {
        Row: {
          id: string
          project_id: string
          name: string
          description: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          name: string
          description?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          name?: string
          description?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      funnel_steps: {
        Row: {
          id: string
          funnel_id: string
          step_order: number
          name: string
          type: StepType
          conditions: Json
          created_at: string
        }
        Insert: {
          id?: string
          funnel_id: string
          step_order: number
          name: string
          type: StepType
          conditions?: Json
          created_at?: string
        }
        Update: {
          id?: string
          funnel_id?: string
          step_order?: number
          name?: string
          type?: StepType
          conditions?: Json
          created_at?: string
        }
      }
      project_members: {
        Row: {
          id: string
          project_id: string
          user_id: string
          role: ProjectRole
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          user_id: string
          role?: ProjectRole
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          user_id?: string
          role?: ProjectRole
          created_at?: string
        }
      }
      pages: {
        Row: {
          id: string
          project_id: string
          url: string
          path: string
          title: string | null
          screenshot_url: string | null
          document_height: number | null
          last_captured_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          url: string
          path: string
          title?: string | null
          screenshot_url?: string | null
          document_height?: number | null
          last_captured_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          url?: string
          path?: string
          title?: string | null
          screenshot_url?: string | null
          document_height?: number | null
          last_captured_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      page_click_stats: {
        Row: {
          project_id: string
          page_path: string
          total_clicks: number
          unique_sessions: number
          date: string
        }
      }
      scroll_depth_stats: {
        Row: {
          project_id: string
          page_path: string
          depth_range: string
          session_count: number
          date: string
        }
      }
    }
    Functions: {
      cleanup_old_events: {
        Args: { days_to_keep?: number }
        Returns: number
      }
    }
    Enums: {
      event_type: EventType
      step_type: StepType
      member_role: MemberRole
      project_role: ProjectRole
      trigger_type: TriggerType
    }
  }
}

// Helper types
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type InsertTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type UpdateTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']

export type Project = Tables<'projects'>
export type Session = Tables<'sessions'>
export type Event = Tables<'events'>
export type Funnel = Tables<'funnels'>
export type FunnelStep = Tables<'funnel_steps'>
export type Page = Tables<'pages'>
export type Profile = Tables<'profiles'>
export type Organization = Tables<'organizations'>
export type OrganizationMember = Tables<'organization_members'>
export type ProjectMember = Tables<'project_members'>
export type EventDefinition = Tables<'event_definitions'>

