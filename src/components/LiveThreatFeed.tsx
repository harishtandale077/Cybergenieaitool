import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Shield, Globe, Clock } from 'lucide-react';

interface ThreatData {
  id: string;
  url: string;
  risk_level: string;
  indicators: string[];
  created_at: string;
}

const LiveThreatFeed: React.FC = () => {
  const [threats, setThreats] = useState<ThreatData[]>([]);
  const [isLive, setIsLive] = useState(true);

  useEffect(() => {
    const fetchRecentThreats = async () => {
      try {
        const { data, error } = await supabase
          .from('scan_reports')
          .select('id, url, risk_level, indicators, created_at')
          .in('risk_level', ['high', 'medium'])
          .order('created_at', { ascending: false })
          .limit(10);

        if (error) throw error;
        setThreats(data || []);
      } catch (error) {
        console.error('Error fetching threats:', error);
      }
    };

    fetchRecentThreats();

    // Subscribe to real-time threat updates
    const channel = supabase
      .channel('threat_feed')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'scan_reports',
        },
        (payload) => {
          const newThreat = payload.new as ThreatData;
          if (newThreat.risk_level === 'high' || newThreat.risk_level === 'medium') {
            setThreats(prev => [newThreat, ...prev.slice(0, 9)]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'high':
        return 'text-red-600 bg-red-100 dark:bg-red-900/20';
      case 'medium':
        return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/20';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-900/20';
    }
  };

  const getRiskIcon = (risk: string) => {
    switch (risk) {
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
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getRiskColor(threat.risk_level)}`}>
                      {getRiskIcon(threat.risk_level)}
                      <span className="ml-1 capitalize">{threat.risk_level} Risk</span>
                    </span>
                    <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                      <Clock className="h-3 w-3 mr-1" />
                      {new Date(threat.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                  
                  <p className="text-sm font-medium text-gray-900 dark:text-white break-all mb-2">
                    {threat.url || 'Unknown URL'}
                  </p>
                  
                  {threat.indicators && threat.indicators.length > 0 && (
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      <span className="font-medium">Indicators:</span>
                      <ul className="mt-1 space-y-1">
                        {threat.indicators.slice(0, 2).map((indicator, i) => (
                          <li key={i} className="flex items-center">
                            <div className="w-1 h-1 bg-gray-400 rounded-full mr-2" />
                            {indicator}
                          </li>
                        ))}
                        {threat.indicators.length > 2 && (
                          <li className="text-gray-500">
                            +{threat.indicators.length - 2} more
                          </li>
                        )}
                      </ul>
                    </div>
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