import { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { backendApi } from '../lib/backendApi';
import UAParser from 'ua-parser-js';

export interface UserSession {
  id: string;
  user_id?: string;
  session_id: string;
  device_info: {
    browser: string;
    os: string;
    device: string;
    screen_resolution: string;
    user_agent: string;
    is_mobile: boolean;
    is_tablet: boolean;
    is_desktop: boolean;
  };
  location_info: {
    country?: string;
    city?: string;
    timezone: string;
    ip_address?: string;
  };
  engagement_metrics: {
    page_views: number;
    time_spent: number;
    interactions: number;
    scroll_depth: number;
    clicks: number;
    last_activity: string;
    session_start: string;
  };
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RealTimeStats {
  active_users: number;
  total_sessions: number;
  page_views: number;
  average_session_time: number;
  bounce_rate: number;
  top_pages: { page: string; views: number }[];
  device_breakdown: { device: string; count: number; percentage: number }[];
  geographic_data: { country: string; users: number; percentage: number }[];
  browser_stats: { browser: string; count: number }[];
  engagement_score: number;
  conversion_rate: number;
}

export const useRealTimeEngagement = () => {
  const [currentSession, setCurrentSession] = useState<UserSession | null>(null);
  const [realTimeStats, setRealTimeStats] = useState<RealTimeStats>({
    active_users: 0,
    total_sessions: 0,
    page_views: 0,
    average_session_time: 0,
    bounce_rate: 0,
    top_pages: [],
    device_breakdown: [],
    geographic_data: [],
    browser_stats: [],
    engagement_score: 0,
    conversion_rate: 0
  });
  const [isTracking, setIsTracking] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<number>(Date.now());
  const user = useSelector((state: RootState) => state.auth.user);

  const generateSessionId = () => {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  const getDeviceInfo = () => {
    const parser = new UAParser();
    const result = parser.getResult();
    
    return {
      browser: `${result.browser.name || 'Unknown'} ${result.browser.version || ''}`.trim(),
      os: `${result.os.name || 'Unknown'} ${result.os.version || ''}`.trim(),
      device: result.device.type || 'desktop',
      screen_resolution: `${window.screen.width}x${window.screen.height}`,
      user_agent: navigator.userAgent,
      is_mobile: result.device.type === 'mobile',
      is_tablet: result.device.type === 'tablet',
      is_desktop: !result.device.type || result.device.type === 'desktop'
    };
  };

  const getLocationInfo = async () => {
    try {
      const response = await fetch('https://ipapi.co/json/', { timeout: 5000 } as any);
      const locationData = await response.json();
      
      return {
        country: locationData?.country_name || 'Unknown',
        city: locationData?.city || 'Unknown',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        ip_address: locationData?.ip || 'Unknown'
      };
    } catch (error) {
      return {
        country: 'Unknown',
        city: 'Unknown',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        ip_address: 'Unknown'
      };
    }
  };

  const startSession = useCallback(async () => {
    if (isTracking) return;

    const sessionId = generateSessionId();
    const deviceInfo = getDeviceInfo();
    const locationInfo = await getLocationInfo();
    const now = new Date().toISOString();

    const sessionData: UserSession = {
      id: sessionId,
      user_id: user?.id,
      session_id: sessionId,
      device_info: deviceInfo,
      location_info: locationInfo,
      engagement_metrics: {
        page_views: 1,
        time_spent: 0,
        interactions: 0,
        scroll_depth: 0,
        clicks: 0,
        last_activity: now,
        session_start: now
      },
      is_active: true,
      created_at: now,
      updated_at: now
    };

    setCurrentSession(sessionData);
    setIsTracking(true);
    setSessionStartTime(Date.now());

    // Store session ID in localStorage
    localStorage.setItem('cybergenie_session_id', sessionId);
    localStorage.setItem('cybergenie_session_start', Date.now().toString());

  }, [user, isTracking]);

  const updateEngagement = useCallback(async (type: 'page_view' | 'interaction' | 'time_update' | 'scroll' | 'click', data?: any) => {
    if (!currentSession) return;

    try {
      const now = new Date().toISOString();
      const timeSpent = Math.floor((Date.now() - sessionStartTime) / 1000);

      const updatedMetrics = {
        ...currentSession.engagement_metrics,
        last_activity: now,
        time_spent: timeSpent
      };

      switch (type) {
        case 'page_view':
          updatedMetrics.page_views += 1;
          break;
        case 'interaction':
          updatedMetrics.interactions += 1;
          break;
        case 'scroll':
          updatedMetrics.scroll_depth = Math.max(
            updatedMetrics.scroll_depth,
            data?.scrollDepth || 0
          );
          break;
        case 'click':
          updatedMetrics.clicks += 1;
          break;
      }

      setCurrentSession(prev => prev ? {
        ...prev,
        engagement_metrics: updatedMetrics
      } : null);

    } catch (error) {
      console.error('Error updating engagement:', error);
    }
  }, [currentSession, sessionStartTime]);

  const endSession = useCallback(async () => {
    if (!currentSession) return;

    try {
      setIsTracking(false);
      setCurrentSession(null);
      localStorage.removeItem('cybergenie_session_id');
      localStorage.removeItem('cybergenie_session_start');
    } catch (error) {
      console.error('Error ending session:', error);
    }
  }, [currentSession]);

  const fetchRealTimeStats = useCallback(async () => {
    try {
      const response = await backendApi.getEngagementAnalytics();
      if (response.data) {
        setRealTimeStats(response.data);
      }
    } catch (error) {
      console.error('Error fetching real-time stats:', error);
    }
  }, []);

  // Track scroll depth
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.pageYOffset;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollDepth = Math.round((scrollTop / docHeight) * 100);
      
      if (scrollDepth > 0 && scrollDepth % 25 === 0) {
        updateEngagement('scroll', { scrollDepth });
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [updateEngagement]);

  // Track clicks
  useEffect(() => {
    const handleClick = () => {
      updateEngagement('click');
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [updateEngagement]);

  // Initialize session
  useEffect(() => {
    startSession();
    fetchRealTimeStats();
    
    const statsInterval = setInterval(fetchRealTimeStats, 30000);

    const handleBeforeUnload = () => {
      endSession();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(statsInterval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      endSession();
    };
  }, []);

  // Track route changes
  useEffect(() => {
    updateEngagement('page_view');
  }, [window.location.pathname]);

  return {
    currentSession,
    realTimeStats,
    isTracking,
    updateEngagement,
    endSession,
    fetchRealTimeStats
  };
};
