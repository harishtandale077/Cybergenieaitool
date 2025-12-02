import { useState, useEffect } from 'react';
import { backendApi } from '../lib/backendApi';

export interface Alert {
  id: string;
  type: string;
  severity: string;
  message: string;
  data?: any;
  acknowledged: boolean;
  created_at: string;
  acknowledged_at?: string;
}

export const useRealTimeAlerts = () => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAlerts = async () => {
    try {
      const response = await backendApi.getAlerts(false, 50);
      if (response.data) {
        setAlerts(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch alerts');
    } finally {
      setLoading(false);
    }
  };

  const acknowledgeAlert = async (alertId: string) => {
    try {
      await backendApi.acknowledgeAlert(alertId);
      setAlerts(prev => prev.map(alert => 
        alert.id === alertId ? { ...alert, acknowledged: true } : alert
      ));
    } catch (err) {
      console.error('Error acknowledging alert:', err);
    }
  };

  const acknowledgeAll = async () => {
    try {
      await backendApi.acknowledgeAllAlerts();
      setAlerts(prev => prev.map(alert => ({ ...alert, acknowledged: true })));
    } catch (err) {
      console.error('Error acknowledging all alerts:', err);
    }
  };

  const deleteAlert = async (alertId: string) => {
    try {
      await backendApi.deleteAlert(alertId);
      setAlerts(prev => prev.filter(alert => alert.id !== alertId));
    } catch (err) {
      console.error('Error deleting alert:', err);
    }
  };

  useEffect(() => {
    fetchAlerts();

    // Set up WebSocket for real-time alert updates
    const unsubscribe = backendApi.subscribeToChannel('threat_detected', (data) => {
      if (data.data) {
        setAlerts(prev => [data.data, ...prev]);
      }
    });

    // Poll every 30 seconds
    const interval = setInterval(fetchAlerts, 30000);

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  return {
    alerts,
    loading,
    error,
    acknowledgeAlert,
    acknowledgeAll,
    deleteAlert,
    refresh: fetchAlerts
  };
};
