import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Globe, AlertTriangle, TrendingUp, Database, Zap } from 'lucide-react';

interface ThreatData {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  source: string;
  description: string;
  indicators: string[];
  timestamp: string;
  affected_regions: string[];
  mitigation: string;
}

const ThreatIntelligence: React.FC = () => {
  const [threats, setThreats] = useState<ThreatData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');

  useEffect(() => {
    const fetchThreatIntelligence = async () => {
      try {
        // Simulate threat intelligence data (in production, this would come from threat feeds)
        const mockThreats: ThreatData[] = [
          {
            id: '1',
            type: 'Phishing Campaign',
            severity: 'high',
            source: 'Global Threat Feed',
            description: 'Large-scale phishing campaign targeting banking customers',
            indicators: ['suspicious-bank-login.com', 'fake-security-alert.net'],
            timestamp: new Date().toISOString(),
            affected_regions: ['North America', 'Europe'],
            mitigation: 'Block domains, educate users about banking phishing'
          },
          {
            id: '2',
            type: 'Malware Distribution',
            severity: 'critical',
            source: 'Security Vendor',
            description: 'New ransomware variant spreading via email attachments',
            indicators: ['invoice.pdf.exe', 'document_scan.zip'],
            timestamp: new Date(Date.now() - 3600000).toISOString(),
            affected_regions: ['Global'],
            mitigation: 'Update antivirus signatures, block file extensions'
          },
          {
            id: '3',
            type: 'Domain Spoofing',
            severity: 'medium',
            source: 'Community Reports',
            description: 'Typosquatting domains mimicking popular services',
            indicators: ['g00gle.com', 'fac3book.com', 'amaz0n.com'],
            timestamp: new Date(Date.now() - 7200000).toISOString(),
            affected_regions: ['Asia Pacific'],
            mitigation: 'DNS filtering, user awareness training'
          }
        ];

        setThreats(mockThreats);
      } catch (error) {
        console.error('Error fetching threat intelligence:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchThreatIntelligence();

    // Subscribe to real-time threat updates
    const channel = supabase
      .channel('threat_intelligence')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'real_time_alerts',
        },
        () => {
          fetchThreatIntelligence();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'text-red-600 bg-red-100 dark:bg-red-900/20';
      case 'high':
        return 'text-orange-600 bg-orange-100 dark:bg-orange-900/20';
      case 'medium':
        return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/20';
      case 'low':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900/20';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-900/20';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <AlertTriangle className="h-4 w-4" />;
      case 'high':
        return <TrendingUp className="h-4 w-4" />;
      case 'medium':
        return <Shield className="h-4 w-4" />;
      default:
        return <Database className="h-4 w-4" />;
    }
  };

  const filteredThreats = filter === 'all' 
    ? threats 
    : threats.filter(threat => threat.severity === filter);

  if (loading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-2">
          <Zap className="h-6 w-6 text-indigo-600" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Threat Intelligence
          </h2>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as any)}
          className="px-3 py-1 border dark:border-gray-600 dark:bg-gray-700 rounded-lg text-sm"
        >
          <option value="all">All Threats</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      <div className="space-y-4">
        {filteredThreats.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No threats matching the selected filter</p>
          </div>
        ) : (
          filteredThreats.map((threat, index) => (
            <motion.div
              key={threat.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="border dark:border-gray-700 rounded-lg p-4"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getSeverityColor(threat.severity)}`}>
                    {getSeverityIcon(threat.severity)}
                    <span className="ml-1 capitalize">{threat.severity}</span>
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {threat.source}
                  </span>
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {new Date(threat.timestamp).toLocaleString()}
                </span>
              </div>

              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                {threat.type}
              </h3>
              
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                {threat.description}
              </p>

              {threat.indicators.length > 0 && (
                <div className="mb-3">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                    Indicators of Compromise:
                  </h4>
                  <div className="flex flex-wrap gap-1">
                    {threat.indicators.map((indicator, i) => (
                      <span
                        key={i}
                        className="px-2 py-1 bg-gray-100 dark:bg-gray-700 text-xs rounded font-mono"
                      >
                        {indicator}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center space-x-2">
                  <Globe className="h-4 w-4 text-gray-500" />
                  <span className="text-gray-600 dark:text-gray-400">
                    Affected: {threat.affected_regions.join(', ')}
                  </span>
                </div>
              </div>

              <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-sm">
                <strong className="text-blue-800 dark:text-blue-200">Mitigation:</strong>
                <span className="text-blue-700 dark:text-blue-300 ml-1">
                  {threat.mitigation}
                </span>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default ThreatIntelligence;