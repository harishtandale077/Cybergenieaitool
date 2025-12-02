import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, AlertTriangle, TrendingUp, Users } from 'lucide-react';

interface StatsData {
  totalScans: number;
  threatsBlocked: number;
  activeUsers: number;
  riskTrends: {
    high: number;
    medium: number;
    low: number;
    safe: number;
  };
}

const RealTimeStats: React.FC = () => {
  const [stats, setStats] = useState<StatsData>({
    totalScans: 0,
    threatsBlocked: 0,
    activeUsers: 0,
    riskTrends: { high: 0, medium: 0, low: 0, safe: 0 }
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        // Get total scans from scan_reports
        const { count: totalScans } = await supabase
          .from('scan_reports')
          .select('*', { count: 'exact', head: true });

        // Get threats blocked (high and medium risk) from scan_reports
        const { count: threatsBlocked } = await supabase
          .from('scan_reports')
          .select('*', { count: 'exact', head: true })
          .in('risk_level', ['high', 'medium']);

        // Get active users (users who have scanned in the last 24 hours)
        const { count: activeUsers } = await supabase
          .from('scans')
          .select('user_id', { count: 'exact', head: true })
          .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

        // Get risk trends from scan_reports
        const { data: riskData } = await supabase
          .from('scan_reports')
          .select('risk_level')
          .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

        const riskTrends = riskData?.reduce((acc, scan) => {
          const riskLevel = scan.risk_level || 'safe';
          acc[riskLevel as keyof typeof acc] = (acc[riskLevel as keyof typeof acc] || 0) + 1;
          return acc;
        }, { high: 0, medium: 0, low: 0, safe: 0 }) || { high: 0, medium: 0, low: 0, safe: 0 };

        setStats({
          totalScans: totalScans || 0,
          threatsBlocked: threatsBlocked || 0,
          activeUsers: activeUsers || 0,
          riskTrends
        });
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();

    // Update stats every 30 seconds
    const interval = setInterval(fetchStats, 30000);

    // Subscribe to real-time updates
    const channel = supabase
      .channel('stats_updates')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'scan_reports',
        },
        () => {
          fetchStats();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, []);

  const statCards = [
    {
      title: 'Total Scans',
      value: stats.totalScans.toLocaleString(),
      icon: <Shield className="h-6 w-6 text-blue-600" />,
      color: 'bg-blue-100 dark:bg-blue-900/20'
    },
    {
      title: 'Threats Blocked',
      value: stats.threatsBlocked.toLocaleString(),
      icon: <AlertTriangle className="h-6 w-6 text-red-600" />,
      color: 'bg-red-100 dark:bg-red-900/20'
    },
    {
      title: 'Active Users (24h)',
      value: stats.activeUsers.toLocaleString(),
      icon: <Users className="h-6 w-6 text-green-600" />,
      color: 'bg-green-100 dark:bg-green-900/20'
    },
    {
      title: 'Detection Rate',
      value: stats.totalScans > 0 ? `${Math.round((stats.threatsBlocked / stats.totalScans) * 100)}%` : '0%',
      icon: <TrendingUp className="h-6 w-6 text-purple-600" />,
      color: 'bg-purple-100 dark:bg-purple-900/20'
    }
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 animate-pulse">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-4"></div>
            <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  {stat.title}
                </p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stat.value}
                </p>
              </div>
              <div className={`p-3 rounded-lg ${stat.color}`}>
                {stat.icon}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Risk Trends Chart */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Risk Distribution (Last 7 Days)
        </h3>
        <div className="space-y-3">
          {Object.entries(stats.riskTrends).map(([risk, count]) => {
            const total = Object.values(stats.riskTrends).reduce((a, b) => a + b, 0);
            const percentage = total > 0 ? (count / total) * 100 : 0;
            
            const colors = {
              high: 'bg-red-500',
              medium: 'bg-yellow-500',
              low: 'bg-blue-500',
              safe: 'bg-green-500'
            };

            return (
              <div key={risk} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-3 h-3 rounded-full ${colors[risk as keyof typeof colors]}`} />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 capitalize">
                    {risk} Risk
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-24 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${colors[risk as keyof typeof colors]}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <span className="text-sm text-gray-600 dark:text-gray-400 w-12 text-right">
                    {count}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default RealTimeStats;