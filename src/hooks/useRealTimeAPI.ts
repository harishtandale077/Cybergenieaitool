import { useState, useEffect, useCallback, useRef } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { backendApi } from '../lib/backendApi';

export interface RealTimeStats {
  activeUsers: number;
  totalSessions: number;
  pageViews: number;
  averageSessionTime: number;
  bounceRate: number;
  engagementScore: number;
  deviceBreakdown: { device: string; count: number; percentage: number }[];
  geographicData: { country: string; users: number; percentage: number }[];
  browserStats: { browser: string; count: number }[];
  recentActivity: { type: string; description: string; timestamp: string }[];
  lastUpdated: string;
}

export interface UserSession {
  id: string;
  userId?: string;
  sessionId: string;
  deviceInfo: {
    browser: string;
    os: string;
    device: string;
    screenResolution: string;
    userAgent: string;
    isMobile: boolean;
    isTablet: boolean;
    isDesktop: boolean;
  };
  locationInfo: {
    country?: string;
    city?: string;
    timezone: string;
    ipAddress?: string;
  };
  engagementMetrics: {
    pageViews: number;
    timeSpent: number;
    interactions: number;
    scrollDepth: number;
    clicks: number;
    lastActivity: string;
    sessionStart: string;
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const SESSION_STORAGE_KEY = 'cybergenie_session_id';
const SESSION_START_KEY = 'cybergenie_session_start';

export const useRealTimeAPI = () => {
  const [stats, setStats] = useState<RealTimeStats>({
    activeUsers: 0,
    totalSessions: 0,
    pageViews: 0,
    averageSessionTime: 0,
    bounceRate: 0,
    engagementScore: 0,
    deviceBreakdown: [],
    geographicData: [],
    browserStats: [],
    recentActivity: [],
    lastUpdated: new Date().toISOString()
  });
  
  const [currentSession, setCurrentSession] = useState<UserSession | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  
  const user = useSelector((state: RootState) => state.auth.user);
  const sessionStartTime = useRef<number>(Date.now());
  const sessionId = useRef<string>('');
  const wsRef = useRef<WebSocket | null>(null);

  // Generate or retrieve session ID
  const getOrCreateSessionId = useCallback(() => {
    let storedSessionId = localStorage.getItem(SESSION_STORAGE_KEY);
    
    if (!storedSessionId) {
      storedSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem(SESSION_STORAGE_KEY, storedSessionId);
      localStorage.setItem(SESSION_START_KEY, Date.now().toString());
    }
    
    return storedSessionId;
  }, []);

  // Generate device info
  const getDeviceInfo = useCallback(() => {
    const userAgent = navigator.userAgent;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
    const isTablet = /iPad|Android(?=.*\bMobile\b)(?=.*\bSafari\b)/i.test(userAgent);
    
    return {
      browser: getBrowserName(userAgent),
      os: getOSName(userAgent),
      device: isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop',
      screenResolution: `${window.screen.width}x${window.screen.height}`,
      userAgent,
      isMobile,
      isTablet,
      isDesktop: !isMobile && !isTablet
    };
  }, []);

  // Get location info
  const getLocationInfo = useCallback(async () => {
    try {
      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();
      return {
        country: data.country_name || 'Unknown',
        city: data.city || 'Unknown',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        ipAddress: data.ip || 'Unknown'
      };
    } catch {
      return {
        country: 'Unknown',
        city: 'Unknown',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        ipAddress: 'Unknown'
      };
    }
  }, []);

  // Initialize session
  const initializeSession = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const currentSessionId = getOrCreateSessionId();
      sessionId.current = currentSessionId;
      const deviceInfo = getDeviceInfo();
      const locationInfo = await getLocationInfo();
      
      const mockSession: UserSession = {
        id: currentSessionId,
        userId: user?.id,
        sessionId: currentSessionId,
        deviceInfo,
        locationInfo,
        engagementMetrics: {
          pageViews: 1,
          timeSpent: 0,
          interactions: 0,
          scrollDepth: 0,
          clicks: 0,
          lastActivity: new Date().toISOString(),
          sessionStart: new Date().toISOString()
        },
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      setCurrentSession(mockSession);
      sessionStartTime.current = Date.now();
      setIsConnected(true);
    } catch (err) {
      console.warn('Error initializing session:', err);
      setError(err instanceof Error ? err.message : 'Failed to initialize session');
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  }, [user, getDeviceInfo, getLocationInfo, getOrCreateSessionId]);

  // Fetch real-time stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await backendApi.getLiveStats();
      if (response.data) {
        setStats({
          activeUsers: response.data.active_users || 0,
          totalSessions: response.data.total_sessions || 0,
          pageViews: response.data.page_views || 0,
          averageSessionTime: response.data.average_session_time || 0,
          bounceRate: response.data.bounce_rate || 0,
          engagementScore: response.data.engagement_score || 0,
          deviceBreakdown: response.data.device_breakdown || [],
          geographicData: response.data.geographic_data || [],
          browserStats: response.data.browser_stats || [],
          recentActivity: response.data.recent_activity || [],
          lastUpdated: new Date().toISOString()
        });
      }
    } catch (err) {
      console.warn('Error fetching stats:', err);
    }
  }, []);

  // Send real-time event (mock)
  const sendEvent = useCallback(async (eventType: string, data: Record<string, any> = {}) => {
    if (!isConnected) return;
    console.log('Event:', eventType, data);
  }, [isConnected]);

  // End session
  const endSession = useCallback(async () => {
    if (!currentSession || !isConnected) return;

    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(SESSION_START_KEY);
      setCurrentSession(null);
      setIsConnected(false);
    } catch (err) {
      console.warn('Error ending session:', err);
    }
  }, [currentSession, isConnected]);

  // Setup WebSocket connection
  const setupWebSocket = useCallback(() => {
    const ws = backendApi.connectWebSocket((data) => {
      if (data.type === 'stats_updated') {
        fetchStats();
      }
    });
    
    wsRef.current = ws;
    
    return () => {
      backendApi.disconnectWebSocket();
    };
  }, [fetchStats]);

  // Initialize everything
  useEffect(() => {
    const initialize = async () => {
      await initializeSession();
      await fetchStats();
      const cleanup = setupWebSocket();
      
      // Set up periodic stats updates
      const statsInterval = setInterval(fetchStats, 30000);
      
      return () => {
        clearInterval(statsInterval);
        cleanup();
      };
    };

    const cleanupPromise = initialize();

    // Track beforeunload
    const handleBeforeUnload = () => {
      endSession();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      cleanupPromise.then(cleanup => cleanup && cleanup());
      endSession();
    };
  }, []);

  return {
    stats,
    currentSession,
    isConnected,
    error,
    loading,
    sendEvent,
    fetchStats,
    endSession
  };
};

// Helper functions
function getBrowserName(userAgent: string): string {
  if (userAgent.includes('Chrome')) return 'Chrome';
  if (userAgent.includes('Firefox')) return 'Firefox';
  if (userAgent.includes('Safari')) return 'Safari';
  if (userAgent.includes('Edge')) return 'Edge';
  return 'Unknown';
}

function getOSName(userAgent: string): string {
  if (userAgent.includes('Windows')) return 'Windows';
  if (userAgent.includes('Mac')) return 'macOS';
  if (userAgent.includes('Linux')) return 'Linux';
  if (userAgent.includes('Android')) return 'Android';
  if (userAgent.includes('iOS')) return 'iOS';
  return 'Unknown';
}
