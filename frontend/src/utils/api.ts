import axios from 'axios';

// Use environment variable with fallback to localhost for development
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000';

// Create an axios instance with the base URL
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add authorization header to requests that need it
api.interceptors.request.use(
  (config) => {
    // Skip adding auth token for public endpoints
    const publicEndpoints = [
      '/api/deliberations/public',
      '/api/responses/deliberation',
      '/api/auth/login',
      '/api/auth/signup'
    ];
    
    // Check if the request URL contains any of the public endpoints, ends with /public, 
    // or is for module responses when accessing as a participant
    const isPublicEndpoint = 
      publicEndpoints.some(endpoint => config.url?.includes(endpoint)) || 
      config.url?.endsWith('/public') ||
      config.url?.includes('/module/') && (
        config.url?.includes('/participate/') || 
        config.url?.includes('/public')
      );
    
    // Only add the token if it's not a public endpoint
    if (!isPublicEndpoint) {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Handle unauthorized errors
    if (error.response && error.response.status === 401) {
      // Don't immediately redirect on 401 - check if we're on an admin page
      const currentPath = window.location.pathname;
      const isAdminPage = currentPath.startsWith('/dashboard') || 
                          currentPath.startsWith('/admin') || 
                          currentPath.startsWith('/deliberation/');
      
      // Only consider special handling for admin pages
      if (isAdminPage) {
        const tokenTimestamp = localStorage.getItem('token_timestamp');
        const currentTime = new Date().getTime();
        const token = localStorage.getItem('token');
        
        // If token exists and timestamp exists and is less than 24 hours old, try to refresh the session
        if (token && tokenTimestamp && (currentTime - parseInt(tokenTimestamp)) < 24 * 60 * 60 * 1000) {
          // Token is still within our extended session window
          // Update the timestamp to refresh the session
          localStorage.setItem('token_timestamp', currentTime.toString());
          
          // We could optionally try to silently validate the token here
          try {
            // Only attempt this for specific admin-required endpoints
            if (!error.config.url?.includes('/api/auth/validate')) {
              // Try to silently validate the token without causing a loop
              await apiService.validateToken();
              
              // If successful, retry the original request
              return api(error.config);
            }
          } catch (validationError) {
            // If validation fails, continue with normal error handling
            console.log('Token validation failed, proceeding with normal error flow');
          }
          
          // If we didn't retry or retry failed, just return the original error
          return Promise.reject(error);
        }
        
        // Token is too old or timestamp doesn't exist - clear all auth data
        localStorage.removeItem('token');
        localStorage.removeItem('token_timestamp');
        
        // Only redirect to login for admin pages
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Helper functions for common API calls
export const apiService = {
  // Auth related
  login: (formData: Record<string, string>) => api.post('/api/auth/login', 
    new URLSearchParams(formData).toString(),
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    }
  ),
  signup: (userData: Record<string, string>) => api.post('/api/auth/signup', userData),
  validateToken: () => api.get('/api/auth/validate'),
  
  // Deliberations
  getDeliberations: (params: Record<string, any> = {}) => api.get('/api/deliberations', { params }),
  getDeliberation: (id: string) => api.get(`/api/deliberations/${id}`),
  getPublicDeliberation: (id: string, accessCode?: string) => {
    const headers: Record<string, string> = {};
    if (accessCode) {
      headers['X-Access-Code'] = accessCode;
    }
    return api.get(`/api/deliberations/${id}/public`, { headers });
  },
  createDeliberation: (data: any) => api.post('/api/deliberations', data),
  updateDeliberation: (id: string, data: any) => api.put(`/api/deliberations/${id}`, data),
  deleteDeliberation: (id: string, force = false) => api.delete(`/api/deliberations/${id}`, { params: { force } }),
  
  // Deliberation actions
  startDeliberation: (id: string) => api.post(`/api/deliberations/${id}/start`),
  endDeliberation: (id: string) => api.post(`/api/deliberations/${id}/end`),
  completeDeliberation: (id: string) => api.post(`/api/deliberations/${id}/complete`),
  pauseDeliberation: (id: string) => api.post(`/api/deliberations/${id}/pause`),
  resumeDeliberation: (id: string) => api.post(`/api/deliberations/${id}/resume`),
  duplicateDeliberation: (id: string) => api.post(`/api/deliberations/${id}/duplicate`),
  
  // Participants
  getParticipants: (deliberationId: string) => api.get(`/api/participants/deliberation/${deliberationId}`),
  inviteParticipants: (deliberationId: string, emails: string[]) => api.post(`/api/deliberations/${deliberationId}/invite`, { emails }),
  removeParticipant: (participantId: string) => api.delete(`/api/participants/${participantId}`),
  
  // Responses
  getResponses: (deliberationId: string) => api.get(`/api/responses/deliberation/${deliberationId}`),
  getModuleResponses: (deliberationId: string, moduleId: string) => api.get(`/api/responses/deliberation/${deliberationId}/module/${moduleId}`),
  getPublicModuleResponses: (deliberationId: string, moduleId: string, accessCode?: string) => {
    const headers: Record<string, string> = {};
    if (accessCode) {
      headers['X-Access-Code'] = accessCode;
    }
    return api.get(`/api/responses/deliberation/${deliberationId}/module/${moduleId}/public`, { headers });
  },
  submitResponse: (deliberationId: string, data: any, accessCode?: string) => {
    // Ensure the session ID is included in the headers
    const sessionId = data.session_id || localStorage.getItem(`deliberation_session_${deliberationId}`);
    const headers: Record<string, string> = { 'X-Session-ID': sessionId };
    
    // Add access code header if provided
    if (accessCode) {
      headers['X-Access-Code'] = accessCode;
    }
    
    return api.post(`/api/responses/deliberation/${deliberationId}`, data, {
      headers
    });
  },
  getParticipantResponse: (deliberationId: string) => api.get(`/api/deliberations/${deliberationId}/response`),
  updateResponse: (deliberationId: string, data: any) => api.put(`/api/deliberations/${deliberationId}/response`, data),
  
  // Analytics
  getDeliberationAnalytics: (deliberationId: string) => api.get(`/api/analytics/deliberation/${deliberationId}`),
  getModuleAnalytics: (deliberationId: string, moduleId: string) => api.get(`/api/analytics/deliberation/${deliberationId}/module/${moduleId}`),
  
  // Export
  exportDeliberationData: (deliberationId: string, format: string = 'csv') => api.get(`/api/responses/deliberation/${deliberationId}/export`, { 
    responseType: 'blob',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  }),
};

export default api; 