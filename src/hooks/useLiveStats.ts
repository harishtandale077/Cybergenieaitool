import { useState, useEffect } from 'react';
import { backendApi } from '../lib/backendApi';

interface LiveStats {
  users_protected: number;
  threats_detected: number;
  attacks_blocked: number;
  active_threats: number;
  real_time_scans: number;
  countries_covered: number;
  satisfaction_rate: number;
  updated_at?: string;
}

export const useLiveStats = () => {
  const [stats, setStats] = useState<LiveStats>({
    users_protected: 0,
    threats_detected: 0,
    attacks_blocked: 0,
    active_threats: 0,
    real_time_scans: 0,
    countries_covered: 0,
    satisfaction_rate: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const response = await backendApi.getStats();
        
        if (response.error) {
          setError(response.error);
        } else if (response.data) {
          setStats(response.data);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch stats');
      } finally {
        setLoading(false);
      }
    };

    fetchStats();

    // Set up WebSocket for real-time updates
    const unsubscribe = backendApi.subscribeToChannel('stats_updated', (data) => {
      if (data.data) {
        setStats(prev => ({
          ...prev,
          ...data.data
        }));
      }
    });

    // Poll every 30 seconds as backup
    const interval = setInterval(fetchStats, 30000);

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  return { stats, loading, error };
};
