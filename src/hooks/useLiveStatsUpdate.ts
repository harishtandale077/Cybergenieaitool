import { useEffect } from 'react';
import { backendApi } from '../lib/backendApi';

export const useLiveStatsUpdate = () => {
  useEffect(() => {
    // Connect to WebSocket for real-time stats updates
    const ws = backendApi.connectWebSocket((data) => {
      if (data.type === 'stats_updated') {
        console.log('Stats updated:', data.data);
      }
    });

    // Subscribe to stats channel
    const unsubscribe = backendApi.subscribeToChannel('stats_updated', (data) => {
      console.log('Stats channel update:', data);
    });

    return () => {
      unsubscribe();
    };
  }, []);
};
