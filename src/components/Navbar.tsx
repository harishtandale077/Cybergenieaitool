import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { 
  Shield, 
  History, 
  LogOut, 
  Moon, 
  Sun, 
  Menu, 
  X, 
  User, 
  BookOpen, 
  AlertTriangle, 
  Settings, 
  ChevronDown, 
  Users, 
  Activity,
  Eye,
  TrendingUp,
  Bell,
  UserCheck,
  Wifi,
  Briefcase
} from 'lucide-react';
import { RootState } from '../store/store';
import { setUser } from '../store/slices/authSlice';
import { motion, AnimatePresence } from 'framer-motion';
import { useRealTimeAPI } from '../hooks/useRealTimeAPI';
import { useTheme } from '../contexts/ThemeContext';
import { backendApi } from '../lib/backendApi';

interface DropdownItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  description?: string;
  badge?: string;
  isNew?: boolean;
}

const Navbar = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const user = useSelector((state: RootState) => state.auth.user);
  const { darkMode, toggleDarkMode } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);

  // Real-time API integration
  const { stats, isConnected, loading } = useRealTimeAPI();

  useEffect(() => {
    // Handle scroll effect
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogout = async () => {
    try {
      await backendApi.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      dispatch(setUser(null));
    }
  };

  const navItems = {
    security: {
      label: 'Security',
      items: [
        {
          label: 'Threat Scanner',
          path: '/dashboard',
          icon: <Shield className="h-4 w-4" />,
          description: 'Scan URLs and analyze potential threats'
        },
        {
          label: 'Security Dashboard',
          path: '/security-dashboard',
          icon: <TrendingUp className="h-4 w-4" />,
          description: 'Comprehensive security overview and analytics',
          isNew: true
        },
        {
          label: 'Security Command Center',
          path: '/security-command-center',
          icon: <Activity className="h-4 w-4" />,
          description: 'Advanced real-time security monitoring',
          badge: 'Protected'
        },
        {
          label: 'Security Features',
          path: '/security-features',
          icon: <Settings className="h-4 w-4" />,
          description: 'Manage advanced security features and settings'
        },
        {
          label: 'Scan History',
          path: '/scan-history',
          icon: <AlertTriangle className="h-4 w-4" />,
          description: 'View your previous security scans'
        },
        {
          label: 'Real-time Alerts',
          path: '/alerts',
          icon: <Bell className="h-4 w-4" />,
          description: 'Live security alerts and notifications',
          badge: 'Live'
        }
      ]
    },
    learn: {
      label: 'Learn',
      items: [
        {
          label: 'Learning Center',
          path: '/learn',
          icon: <BookOpen className="h-4 w-4" />,
          description: 'Comprehensive security learning hub'
        },
        {
          label: 'Phishing Basics',
          path: '/learn/basics',
          icon: <BookOpen className="h-4 w-4" />,
          description: 'Understand the fundamentals of phishing attacks'
        },
        {
          label: 'Attack Types',
          path: '/learn/attacks',
          icon: <AlertTriangle className="h-4 w-4" />,
          description: 'Learn about different types of cyber attacks'
        },
        {
          label: 'Case Studies',
          path: '/learn/cases',
          icon: <Eye className="h-4 w-4" />,
          description: 'Real-world cybersecurity incidents and lessons'
        },
        {
          label: 'Security Guides',
          path: '/learn/guides',
          icon: <BookOpen className="h-4 w-4" />,
          description: 'Comprehensive security implementation guides'
        },
        {
          label: 'Video Tutorials',
          path: '/learn/videos',
          icon: <AlertTriangle className="h-4 w-4" />,
          description: 'Expert-led video tutorials and training'
        }
      ]
    },
    prevention: {
      label: 'Prevention',
      items: [
        {
          label: 'Prevention Guide',
          path: '/prevention',
          icon: <Shield className="h-4 w-4" />,
          description: 'Comprehensive prevention strategies and tips'
        },
        {
          label: 'Best Practices',
          path: '/prevention/best-practices',
          icon: <Shield className="h-4 w-4" />,
          description: 'Essential security practices for protection'
        },
        {
          label: 'Email Security',
          path: '/prevention/email',
          icon: <Settings className="h-4 w-4" />,
          description: 'Protect against email-based threats'
        },
        {
          label: 'Password Security',
          path: '/prevention/passwords',
          icon: <Settings className="h-4 w-4" />,
          description: 'Create and manage strong passwords'
        }
      ]
    },
    analytics: {
      label: 'Analytics',
      items: [
        {
          label: 'Real-time Analytics',
          path: '/analytics/realtime',
          icon: <TrendingUp className="h-4 w-4" />,
          description: 'Real-time user engagement analytics',
          badge: 'Live'
        },
        {
          label: 'Security Analytics',
          path: '/analytics/security',
          icon: <Shield className="h-4 w-4" />,
          description: 'Security metrics and threat analysis'
        },
        {
          label: 'User Engagement',
          path: '/analytics/engagement',
          icon: <Users className="h-4 w-4" />,
          description: 'User behavior and engagement insights'
        }
      ]
    },
    resources: {
      label: 'Resources',
      items: [
        {
          label: 'Documentation',
          path: '/documentation',
          icon: <BookOpen className="h-4 w-4" />,
          description: 'Complete API docs and guides'
        },
        {
          label: 'Community Forum',
          path: '/community',
          icon: <Users className="h-4 w-4" />,
          description: 'Connect with security professionals'
        },
        {
          label: 'Security Blog',
          path: '/blog',
          icon: <BookOpen className="h-4 w-4" />,
          description: 'Latest security insights and news'
        },
        {
          label: 'Browser Extension',
          path: '/resources/extension',
          icon: <Settings className="h-4 w-4" />,
          description: 'Download our browser security extension'
        },
        {
          label: 'Security News',
          path: '/resources/news',
          icon: <TrendingUp className="h-4 w-4" />,
          description: 'Latest cybersecurity news and updates'
        },
        {
          label: 'All Resources',
          path: '/resources',
          icon: <Settings className="h-4 w-4" />,
          description: 'Tools, extensions, and resources'
        }
      ]
    }
  };

  const renderDropdownMenu = (items: DropdownItem[]) => (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="absolute top-full left-0 w-80 mt-2 bg-white dark:bg-gray-800 rounded-xl shadow-xl border dark:border-gray-700 py-2 z-50 max-h-96 overflow-y-auto"
    >
      {items.map((item, index) => (
        <Link
          key={index}
          to={item.path}
          className="block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          onClick={() => setActiveDropdown(null)}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start">
              <div className="flex-shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400">
                {item.icon}
              </div>
              <div className="ml-3">
                <div className="flex items-center">
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="ml-2 px-2 py-0.5 text-xs bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 rounded-full">
                      {item.badge}
                    </span>
                  )}
                  {item.isNew && (
                    <span className="ml-2 px-2 py-0.5 text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full">
                      New
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Link>
      ))}
    </motion.div>
  );

  const isActivePath = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  // Live stats component
  const LiveStats = () => {
    if (loading) {
      return (
        <div className="flex items-center space-x-2 px-3 py-1 bg-gray-100 dark:bg-gray-800 rounded-full">
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" />
          <span className="text-sm text-gray-600 dark:text-gray-400">Loading...</span>
        </div>
      );
    }

    return (
      <div className="flex items-center space-x-2 px-3 py-1 bg-green-100 dark:bg-green-900/20 rounded-full">
        <div className="flex items-center space-x-1">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
          <Wifi className={`h-3 w-3 ${isConnected ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`} />
        </div>
        <div className="flex items-center space-x-1">
          <Users className="h-3 w-3 text-green-600 dark:text-green-400" />
          <span className="text-sm font-medium text-green-700 dark:text-green-300">
            {stats.activeUsers}
          </span>
        </div>
        <div className="flex items-center space-x-1">
          <Activity className="h-3 w-3 text-blue-600 dark:text-blue-400" />
          <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
            {stats.totalSessions}
          </span>
        </div>
      </div>
    );
  };

  return (
    <nav className={`fixed w-full top-0 z-50 transition-all duration-300 ${
      scrolled 
        ? 'bg-white/95 dark:bg-gray-900/95 backdrop-blur-md shadow-lg' 
        : 'bg-white dark:bg-gray-900 shadow-sm'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2 group">
              <img
                src="/favicon.ico"
                alt="CyberGenie"
                className="h-8 w-8"
              />
              <span className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                CyberGenie
              </span>
            </Link>

            {/* Live Stats */}
            <div className="hidden md:flex ml-6">
              <LiveStats />
            </div>

            <div className="hidden md:flex ml-10 space-x-1">
              {Object.entries(navItems).map(([key, section]) => (
                <div
                  key={key}
                  className="relative"
                  onMouseEnter={() => setActiveDropdown(key)}
                  onMouseLeave={() => setActiveDropdown(null)}
                >
                  <button
                    className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                      section.items.some(item => isActivePath(item.path))
                        ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20'
                        : 'text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    {section.label}
                    <ChevronDown className={`ml-1 h-4 w-4 transition-transform duration-200 ${
                      activeDropdown === key ? 'rotate-180' : ''
                    }`} />
                  </button>
                  <AnimatePresence>
                    {activeDropdown === key && renderDropdownMenu(section.items)}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleDarkMode}
              className="p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Toggle dark mode"
            >
              {darkMode ? (
                <Sun className="h-5 w-5 text-yellow-500" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </motion.button>

            {user && (
              <div className="flex items-center space-x-2">
                <Bell className="h-5 w-5 text-gray-500 dark:text-gray-400" />
              </div>
            )}

            {user ? (
              <div className="relative">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                  className="flex items-center space-x-2 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-center text-sm font-medium">
                    {user.email?.[0].toUpperCase()}
                  </div>
                  <div className="hidden md:block text-left">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {user.email?.split('@')[0]}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center">
                      <UserCheck className="h-3 w-3 mr-1" />
                      Online
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 text-gray-500" />
                </motion.button>

                <AnimatePresence>
                  {isProfileDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-xl shadow-xl border dark:border-gray-700 py-2 z-50"
                    >
                      <div className="px-4 py-3 border-b dark:border-gray-700">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {user.email}
                        </p>
                        <div className="flex items-center mt-1">
                          <div className="w-2 h-2 bg-green-500 rounded-full mr-2" />
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Active session
                          </p>
                        </div>
                      </div>
                      
                      <Link
                        to="/dashboard"
                        className="flex items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                        onClick={() => setIsProfileDropdownOpen(false)}
                      >
                        <User className="h-4 w-4 mr-3" />
                        Dashboard
                      </Link>
                      
                      <Link
                        to="/profile"
                        className="flex items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                        onClick={() => setIsProfileDropdownOpen(false)}
                      >
                        <Settings className="h-4 w-4 mr-3" />
                        Profile Settings
                      </Link>
                      
                      <Link
                        to="/history"
                        className="flex items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                        onClick={() => setIsProfileDropdownOpen(false)}
                      >
                        <History className="h-4 w-4 mr-3" />
                        Scan History
                      </Link>
                      
                      <div className="border-t dark:border-gray-700 mt-2 pt-2">
                        <button
                          onClick={handleLogout}
                          className="flex items-center w-full px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <LogOut className="h-4 w-4 mr-3" />
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 transition-all duration-200 shadow-md hover:shadow-lg"
              >
                Sign In
              </Link>
            )}

            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden p-2 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {isMenuOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <Menu className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white dark:bg-gray-900 border-t dark:border-gray-800"
          >
            {/* Mobile Live Stats */}
            <div className="px-4 py-3 border-b dark:border-gray-700">
              <div className="flex items-center justify-center">
                <LiveStats />
              </div>
            </div>

            <div className="px-4 py-6 space-y-4 max-h-96 overflow-y-auto">
              {Object.entries(navItems).map(([key, section]) => (
                <div key={key} className="space-y-2">
                  <div className="font-medium text-gray-900 dark:text-white border-b dark:border-gray-700 pb-2">
                    {section.label}
                  </div>
                  {section.items.map((item, index) => (
                    <Link
                      key={index}
                      to={item.path}
                      className="flex items-center px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      {item.icon}
                      <span className="ml-3">{item.label}</span>
                      {item.badge && (
                        <span className="ml-auto px-2 py-0.5 text-xs bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 rounded-full">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;