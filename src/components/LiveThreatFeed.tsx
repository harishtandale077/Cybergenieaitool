import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Shield, Globe, Clock } from 'lucide-react';
import { backendApi } from '../lib/backendApi';

interface ThreatData {
  id: string;
  url?: string;
  type: string;
  severity: string;
  source?: string;
  description?: string;
  indicators?: string[];
  timestamp?: string;
  created_at?: string;
}

const LiveThreatFeed: React.FC = () => {
  const [threats, setThreats] = useState<ThreatData[]>([]);
  const [isLive, setIsLive] = useState(true);

  useEffect(() => {
    const fetchRecentThreats = async () => {
      try {
        const response = await backendApi.getLiveThreats(10);
        if (response.data) {
          setThreats(response.data);
        }
      } catch (error) {
        console.error('Error fetching threats:', error);
      }
    };

    fetchRecentThreats();

    // Subscribe to real-time threat updates via WebSocket
    const unsubscribe = backendApi.subscribeToChannel('threat_detected', (data) => {
      if (data.data) {
        setThreats(prev => [data.data, ...prev.slice(0, 9)]);
      }
    });

    // Poll every 30 seconds as backup
    const interval = setInterval(fetchRecentThreats, 30000);

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  const getRiskColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical':
      case 'high':
        return 'text-red-600 bg-red-100 dark:bg-red-900/20';
      case 'medium':
        return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/20';
      case 'low':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900/20';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-900/20';
    }
  };

  const getRiskIcon = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical':
      case 'high':
        return <AlertTriangle className="h-4 w-4" />;
      case 'medium':
        return <Shield className="h-4 w-4" />;
      default:
        return <Globe className="h-4 w-4" />;
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-2">
          <div className={`w-3 h-3 rounded-full ${isLive ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Live Threat Feed
          </h2>
        </div>
        <button
          onClick={() => setIsLive(!isLive)}
          className={`px-3 py-1 rounded-full text-sm font-medium ${
            isLive 
              ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
              : 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400'
          }`}
        >
          {isLive ? 'Live' : 'Paused'}
        </button>
      </div>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {threats.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No recent threats detected</p>
          </div>
        ) : (
          threats.map((threat, index) => (
            <motion.div
              key={threat.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="border dark:border-gray-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getRiskColor(threat.severity)}`}>
                      {getRiskIcon(threat.severity)}
                      <span className="ml-1 capitalize">{threat.severity} Risk</span>
                    </span>
                    <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                      <Clock className="h-3 w-3 mr-1" />
                      {new Date(threat.timestamp || threat.created_at || Date.now()).toLocaleTimeString()}
                    </div>
                  </div>
                  
                  <p className="text-sm font-medium text-gray-900 dark:text-white break-all mb-2">
                    {threat.description || threat.type || 'Threat detected'}
                  </p>
                  
                  {threat.source && (
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      Source: {threat.source}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default LiveThreatFeed;
