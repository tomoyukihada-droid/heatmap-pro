/**
 * Heatmap & Funnel Analysis Tracking Script
 * 外部サイトに埋め込んでユーザー行動を計測するスクリプト
 * 
 * Usage:
 * <script src="https://your-domain.com/tracker.js" data-tracking-id="YOUR_TRACKING_ID"></script>
 */
(function() {
  'use strict';

  // 設定
  const CONFIG = {
    apiEndpoint: null, // 動的に設定される
    trackingId: null,
    sessionTimeout: 30 * 60 * 1000, // 30分
    scrollSampleInterval: 1000, // スクロール計測間隔（ミリ秒）
    attentionSampleInterval: 2000, // アテンション計測間隔
    sendInterval: 5000, // データ送信間隔（ミリ秒）
    batchSize: 50, // 一度に送信するイベント数の上限
  };

  // 状態管理
  const state = {
    sessionId: null,
    visitorId: null,
    eventQueue: [],
    maxScrollDepth: 0,
    lastActivityTime: Date.now(),
    isPageVisible: true,
    attentionStartTime: null,
    currentViewportTime: 0,
  };

  // ユーティリティ関数
  const utils = {
    // UUID v4 生成
    generateUUID: function() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    },

    // デバイスタイプ判定
    getDeviceType: function() {
      const ua = navigator.userAgent;
      if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
        return 'tablet';
      }
      if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) {
        return 'mobile';
      }
      return 'desktop';
    },

    // ボット判定
    isBot: function() {
      const botPatterns = [
        'bot', 'crawler', 'spider', 'scraper', 'headless',
        'googlebot', 'bingbot', 'slurp', 'duckduckbot',
        'baiduspider', 'yandexbot', 'sogou', 'exabot',
        'facebot', 'ia_archiver'
      ];
      const ua = navigator.userAgent.toLowerCase();
      return botPatterns.some(pattern => ua.includes(pattern));
    },

    // 要素の識別情報を取得
    getElementInfo: function(element) {
      if (!element || element === document.body || element === document.documentElement) {
        return null;
      }

      const info = {
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        className: element.className && typeof element.className === 'string' 
          ? element.className.split(' ').filter(c => c).slice(0, 3).join(' ') 
          : null,
        text: null,
        href: null,
        type: element.type || null,
        name: element.name || null,
      };

      // テキストの取得（最大50文字）
      const text = element.textContent || element.innerText;
      if (text) {
        info.text = text.trim().substring(0, 50);
      }

      // リンクのhref
      if (element.tagName === 'A') {
        info.href = element.href;
      }

      return info;
    },

    // スクロール深度を計算（パーセンテージ）
    getScrollDepth: function() {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const documentHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight,
        document.body.offsetHeight,
        document.documentElement.offsetHeight
      );
      
      if (documentHeight <= windowHeight) {
        return 100;
      }

      const scrollableHeight = documentHeight - windowHeight;
      const depth = Math.round((scrollTop / scrollableHeight) * 100);
      return Math.min(100, Math.max(0, depth));
    },

    // 正規化された座標を計算（0-1の範囲）
    getNormalizedCoordinates: function(x, y) {
      const documentWidth = Math.max(
        document.body.scrollWidth,
        document.documentElement.scrollWidth
      );
      const documentHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      );

      return {
        normalizedX: documentWidth > 0 ? x / documentWidth : 0,
        normalizedY: documentHeight > 0 ? y / documentHeight : 0,
      };
    },

    // LocalStorageの安全な操作
    storage: {
      get: function(key) {
        try {
          return localStorage.getItem('hm_' + key);
        } catch (e) {
          return null;
        }
      },
      set: function(key, value) {
        try {
          localStorage.setItem('hm_' + key, value);
        } catch (e) {
          // LocalStorageが利用できない場合は無視
        }
      },
    },
  };

  // トラッカー本体
  const tracker = {
    // 初期化
    init: function() {
      // スクリプトタグから設定を取得
      const scriptTag = document.currentScript || 
        document.querySelector('script[data-tracking-id]');
      
      if (!scriptTag) {
        console.error('[HeatmapTracker] Script tag not found');
        return;
      }

      CONFIG.trackingId = scriptTag.getAttribute('data-tracking-id');
      if (!CONFIG.trackingId) {
        console.error('[HeatmapTracker] Tracking ID not provided');
        return;
      }

      // APIエンドポイントの設定
      const scriptSrc = scriptTag.src;
      const baseUrl = scriptSrc.substring(0, scriptSrc.lastIndexOf('/'));
      CONFIG.apiEndpoint = baseUrl + '/api/track';

      // ボットは計測しない
      if (utils.isBot()) {
        return;
      }

      // セッション/訪問者IDの設定
      this.initSession();

      // イベントリスナーの設定
      this.setupEventListeners();

      // 初期ページビューの記録
      this.trackPageview();

      // 定期的なデータ送信
      setInterval(() => this.sendEvents(), CONFIG.sendInterval);

      // アテンション計測開始
      this.startAttentionTracking();
    },

    // セッションの初期化
    initSession: function() {
      // 永続的な訪問者ID
      state.visitorId = utils.storage.get('visitor_id');
      if (!state.visitorId) {
        state.visitorId = utils.generateUUID();
        utils.storage.set('visitor_id', state.visitorId);
      }

      // セッションID（タイムアウトでリセット）
      const lastActivity = parseInt(utils.storage.get('last_activity') || '0', 10);
      const savedSessionId = utils.storage.get('session_id');
      const now = Date.now();

      if (savedSessionId && (now - lastActivity) < CONFIG.sessionTimeout) {
        state.sessionId = savedSessionId;
      } else {
        state.sessionId = utils.generateUUID();
        utils.storage.set('session_id', state.sessionId);
        
        // 新規セッションの場合、セッション情報を送信
        this.sendSessionStart();
      }

      utils.storage.set('last_activity', now.toString());
    },

    // セッション開始情報の送信
    sendSessionStart: function() {
      const sessionData = {
        type: 'session_start',
        sessionId: state.sessionId,
        visitorId: state.visitorId,
        userAgent: navigator.userAgent,
        deviceType: utils.getDeviceType(),
        screenWidth: window.screen.width,
        screenHeight: window.screen.height,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        referrer: document.referrer,
        landingPage: window.location.href,
        timestamp: new Date().toISOString(),
      };

      this.sendToServer([sessionData], true);
    },

    // イベントリスナーの設定
    setupEventListeners: function() {
      // クリックイベント
      document.addEventListener('click', (e) => this.handleClick(e), true);

      // スクロールイベント（間引き）
      let scrollTimeout;
      window.addEventListener('scroll', () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => this.handleScroll(), CONFIG.scrollSampleInterval);
      }, { passive: true });

      // ページ離脱時
      window.addEventListener('beforeunload', () => this.handleBeforeUnload());
      document.addEventListener('visibilitychange', () => this.handleVisibilityChange());

      // フォームイベント
      document.addEventListener('submit', (e) => this.handleFormSubmit(e), true);

      // アクティビティ追跡
      ['mousemove', 'keydown', 'touchstart'].forEach(eventType => {
        document.addEventListener(eventType, () => {
          state.lastActivityTime = Date.now();
          utils.storage.set('last_activity', state.lastActivityTime.toString());
        }, { passive: true });
      });
    },

    // クリックイベント処理
    handleClick: function(e) {
      const target = e.target;
      const elementInfo = utils.getElementInfo(target);
      
      // ページ上の絶対座標を計算
      const scrollX = window.pageXOffset || document.documentElement.scrollLeft;
      const scrollY = window.pageYOffset || document.documentElement.scrollTop;
      const absoluteX = e.clientX + scrollX;
      const absoluteY = e.clientY + scrollY;

      const { normalizedX, normalizedY } = utils.getNormalizedCoordinates(absoluteX, absoluteY);

      const event = {
        type: 'click',
        pageUrl: window.location.href,
        pagePath: window.location.pathname,
        pageTitle: document.title,
        timestamp: new Date().toISOString(),
        data: {
          x: absoluteX,
          y: absoluteY,
          clientX: e.clientX,
          clientY: e.clientY,
          normalizedX: normalizedX,
          normalizedY: normalizedY,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          documentWidth: document.documentElement.scrollWidth,
          documentHeight: document.documentElement.scrollHeight,
          element: elementInfo,
          // イベント定義マッチング用の情報を追加
          elementId: elementInfo?.id || null,
          elementClassName: elementInfo?.className || null,
          elementTagName: elementInfo?.tag || null,
        },
      };

      this.queueEvent(event);
    },

    // スクロールイベント処理
    handleScroll: function() {
      const currentDepth = utils.getScrollDepth();
      
      // 最大スクロール深度を更新
      if (currentDepth > state.maxScrollDepth) {
        state.maxScrollDepth = currentDepth;
      }

      const event = {
        type: 'scroll',
        pageUrl: window.location.href,
        pagePath: window.location.pathname,
        pageTitle: document.title,
        timestamp: new Date().toISOString(),
        data: {
          depthPercent: currentDepth,
          maxDepthPercent: state.maxScrollDepth,
          viewportHeight: window.innerHeight,
          documentHeight: document.documentElement.scrollHeight,
        },
      };

      this.queueEvent(event);
    },

    // ページ離脱処理
    handleBeforeUnload: function() {
      // 残りのイベントを送信
      this.sendEvents(true);
      
      // 最終スクロール深度を送信
      const finalScrollEvent = {
        type: 'scroll',
        pageUrl: window.location.href,
        pagePath: window.location.pathname,
        pageTitle: document.title,
        timestamp: new Date().toISOString(),
        data: {
          depthPercent: utils.getScrollDepth(),
          maxDepthPercent: state.maxScrollDepth,
          viewportHeight: window.innerHeight,
          documentHeight: document.documentElement.scrollHeight,
          isFinal: true,
        },
      };

      this.sendToServer([this.enrichEvent(finalScrollEvent)], true);
    },

    // ページ可視性変更処理
    handleVisibilityChange: function() {
      state.isPageVisible = !document.hidden;

      if (document.hidden) {
        // ページが非表示になった時
        this.pauseAttentionTracking();
      } else {
        // ページが再表示された時
        this.resumeAttentionTracking();
      }
    },

    // フォーム送信処理
    handleFormSubmit: function(e) {
      const form = e.target;
      if (form.tagName !== 'FORM') return;

      const event = {
        type: 'form_submit',
        pageUrl: window.location.href,
        pagePath: window.location.pathname,
        pageTitle: document.title,
        timestamp: new Date().toISOString(),
        data: {
          formId: form.id || null,
          formName: form.name || null,
          formAction: form.action || null,
          formMethod: form.method || null,
        },
      };

      this.queueEvent(event);
    },

    // アテンション（滞在時間）計測
    startAttentionTracking: function() {
      state.attentionStartTime = Date.now();

      setInterval(() => {
        if (state.isPageVisible) {
          const now = Date.now();
          const timeOnPage = now - state.attentionStartTime;

          const event = {
            type: 'attention',
            pageUrl: window.location.href,
            pagePath: window.location.pathname,
            pageTitle: document.title,
            timestamp: new Date().toISOString(),
            data: {
              timeOnPageMs: timeOnPage,
              viewportScrollY: window.pageYOffset,
              viewportHeight: window.innerHeight,
              isActive: (now - state.lastActivityTime) < 30000, // 30秒以内にアクティビティがあったか
            },
          };

          this.queueEvent(event);
        }
      }, CONFIG.attentionSampleInterval);
    },

    pauseAttentionTracking: function() {
      state.currentViewportTime += Date.now() - (state.attentionStartTime || Date.now());
    },

    resumeAttentionTracking: function() {
      state.attentionStartTime = Date.now();
    },

    // ページビュー記録
    trackPageview: function() {
      const event = {
        type: 'pageview',
        pageUrl: window.location.href,
        pagePath: window.location.pathname,
        pageTitle: document.title,
        timestamp: new Date().toISOString(),
        data: {
          referrer: document.referrer,
          documentHeight: document.documentElement.scrollHeight,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        },
      };

      this.queueEvent(event);
    },

    // カスタムイベント（外部から呼び出し可能）
    track: function(eventName, properties) {
      const event = {
        type: 'custom',
        pageUrl: window.location.href,
        pagePath: window.location.pathname,
        pageTitle: document.title,
        timestamp: new Date().toISOString(),
        data: {
          eventName: eventName,
          properties: properties || {},
        },
      };

      this.queueEvent(event);
    },

    // イベントをキューに追加
    queueEvent: function(event) {
      state.eventQueue.push(this.enrichEvent(event));

      // キューがいっぱいになったら即座に送信
      if (state.eventQueue.length >= CONFIG.batchSize) {
        this.sendEvents();
      }
    },

    // イベントに共通情報を追加
    enrichEvent: function(event) {
      return {
        ...event,
        sessionId: state.sessionId,
        visitorId: state.visitorId,
        trackingId: CONFIG.trackingId,
      };
    },

    // イベント送信
    sendEvents: function(useBeacon) {
      if (state.eventQueue.length === 0) return;

      const eventsToSend = state.eventQueue.splice(0, CONFIG.batchSize);
      this.sendToServer(eventsToSend, useBeacon);
    },

    // サーバーへのデータ送信
    sendToServer: function(events, useBeacon) {
      const payload = JSON.stringify(events);

      if (useBeacon && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(CONFIG.apiEndpoint, blob);
      } else {
        fetch(CONFIG.apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: payload,
          keepalive: true,
        }).catch(() => {
          // エラー時はキューに戻す（次回送信試行）
          state.eventQueue.unshift(...events);
        });
      }
    },
  };

  // 初期化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => tracker.init());
  } else {
    tracker.init();
  }

  // グローバルAPIを公開
  window.HeatmapTracker = {
    track: (eventName, properties) => tracker.track(eventName, properties),
    getSessionId: () => state.sessionId,
    getVisitorId: () => state.visitorId,
  };

})();

