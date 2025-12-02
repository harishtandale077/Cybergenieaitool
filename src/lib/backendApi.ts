// Backend API Client for CyberGenie
// This replaces Supabase calls with FastAPI backend calls

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || '/api';

interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  status: number;
}

class BackendApiClient {
  private baseUrl: string;
  private ws: WebSocket | null = null;
  private wsListeners: Map<string, Set<(data: any) => void>> = new Map();

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private getAuthToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  // Make request method public for use in components
  async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const url = `${this.baseUrl}${endpoint}`;
      const token = this.getAuthToken();

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) || {}),
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const config: RequestInit = {
        ...options,
        headers,
      };

      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        return {
          error: data.detail || data.error || `HTTP ${response.status}: ${response.statusText}`,
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Network error occurred',
        status: 0,
      };
    }
  }

  // WebSocket Connection
  connectWebSocket(onMessage?: (data: any) => void) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return this.ws;
    }

    const wsUrl = this.baseUrl.replace('http', 'ws').replace('/api', '') + '/api/ws';
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('✅ WebSocket connected');
      // Send ping every 30 seconds to keep connection alive
      setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 30000);
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        // Call global onMessage handler
        if (onMessage) {
          onMessage(data);
        }

        // Call specific listeners
        const listeners = this.wsListeners.get(data.type);
        if (listeners) {
          listeners.forEach(callback => callback(data));
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    this.ws.onclose = () => {
      console.log('❌ WebSocket disconnected');
      // Reconnect after 3 seconds
      setTimeout(() => this.connectWebSocket(onMessage), 3000);
    };

    return this.ws;
  }

  subscribeToChannel(channel: string, callback: (data: any) => void) {
    if (!this.wsListeners.has(channel)) {
      this.wsListeners.set(channel, new Set());
    }
    this.wsListeners.get(channel)!.add(callback);

    // Subscribe to channel via WebSocket
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'subscribe', channel }));
    }

    // Return unsubscribe function
    return () => {
      const listeners = this.wsListeners.get(channel);
      if (listeners) {
        listeners.delete(callback);
      }
    };
  }

  disconnectWebSocket() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  // ===== STATS APIs =====
  async getStats() {
    return this.request('/stats');
  }

  async getLiveStats() {
    return this.request('/stats/live');
  }

  // ===== THREATS APIs =====
  async getLiveThreats(limit: number = 20, severity?: string) {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (severity) params.append('severity', severity);
    return this.request(`/threats/live?${params.toString()}`);
  }

  async getThreatActivity(hours: number = 24) {
    return this.request(`/threats/activity?hours=${hours}`);
  }

  async getGlobalThreats() {
    return this.request('/threats/global');
  }

  // ===== SCANNING APIs =====
  async scanUrl(url: string) {
    return this.request('/scan/url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  }

  async getScanHistory(limit: number = 20) {
    return this.request(`/scan/history?limit=${limit}`);
  }

  async getScanResult(scanId: string) {
    return this.request(`/scan/${scanId}`);
  }

  // ===== ANALYTICS APIs =====
  async getRealtimeAnalytics(timeframe: string = '1h') {
    return this.request(`/analytics/realtime?timeframe=${timeframe}`);
  }

  async getSecurityAnalytics() {
    return this.request('/analytics/security');
  }

  async getEngagementAnalytics() {
    return this.request('/analytics/engagement');
  }

  // ===== AUTH APIs =====
  async register(email: string, password: string, fullName?: string) {
    const response = await this.request<{ access_token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name: fullName }),
    });

    if (response.data?.access_token) {
      localStorage.setItem('auth_token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }

    return response;
  }

  async login(email: string, password: string) {
    const response = await this.request<{ access_token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (response.data?.access_token) {
      localStorage.setItem('auth_token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }

    return response;
  }

  async logout() {
    const response = await this.request('/auth/logout', { method: 'POST' });
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    return response;
  }

  async getCurrentUser() {
    return this.request('/auth/me');
  }

  // ===== ALERTS APIs =====
  async getAlerts(acknowledged?: boolean, limit: number = 20) {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (acknowledged !== undefined) params.append('acknowledged', acknowledged.toString());
    return this.request(`/alerts?${params.toString()}`);
  }

  async createAlert(type: string, severity: string, message: string, data?: any) {
    return this.request('/alerts', {
      method: 'POST',
      body: JSON.stringify({ type, severity, message, data }),
    });
  }

  async acknowledgeAlert(alertId: string) {
    return this.request(`/alerts/${alertId}/acknowledge`, { method: 'PATCH' });
  }

  async acknowledgeAllAlerts() {
    return this.request('/alerts/acknowledge-all', { method: 'POST' });
  }

  async deleteAlert(alertId: string) {
    return this.request(`/alerts/${alertId}`, { method: 'DELETE' });
  }

  // ===== GMAIL APIs =====
  async connectGmail() {
    return this.request('/gmail/connect');
  }

  async getGmailStatus() {
    return this.request('/gmail/status');
  }

  async disconnectGmail() {
    return this.request('/gmail/disconnect', { method: 'POST' });
  }

  async getRecentEmails(maxResults: number = 10) {
    return this.request(`/gmail/emails/recent?max_results=${maxResults}`);
  }

  // ===== PHISHING APIs =====
  async reportPhishing(data: any) {
    return this.request('/phishing/report', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getPhishingReports(limit: number = 20) {
    return this.request(`/phishing/reports?limit=${limit}`);
  }

  // ===== EMAIL SCAN APIs =====
  async scanEmail(emailData: any) {
    return this.request('/email/scan', {
      method: 'POST',
      body: JSON.stringify(emailData),
    });
  }

  async getEmailScans(limit: number = 20) {
    return this.request(`/email/scans?limit=${limit}`);
  }

  // ===== HEALTH CHECK =====
  async healthCheck() {
    return this.request('/health');
  }
}

// Create singleton instance
export const backendApi = new BackendApiClient();

// Convenience exports
export default backendApi;
