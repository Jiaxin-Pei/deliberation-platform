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
  (error) => {
    // Handle unauthorized errors
    if (error.response && error.response.status === 401) {
      // Redirect to login or refresh token
      localStorage.removeItem('token');
      window.location.href = '/login';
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
  getPublicDeliberation: (id: string) => api.get(`/api/deliberations/${id}/public`),
  createDeliberation: (data: any) => api.post('/api/deliberations', data),
  updateDeliberation: (id: string, data: any) => api.put(`/api/deliberations/${id}`, data),
  deleteDeliberation: (id: string, force = false) => api.delete(`/api/deliberations/${id}`, { params: { force } }),
  
  // Deliberation actions
  startDeliberation: (id: string) => api.post(`/api/deliberations/${id}/start`),
  endDeliberation: (id: string) => api.post(`/api/deliberations/${id}/end`),
  pauseDeliberation: (id: string) => api.post(`/api/deliberations/${id}/pause`),
  resumeDeliberation: (id: string) => api.post(`/api/deliberations/${id}/resume`),
  
  // Participants
  getParticipants: (deliberationId: string) => api.get(`/api/participants/deliberation/${deliberationId}`),
  inviteParticipants: (deliberationId: string, emails: string[]) => api.post(`/api/deliberations/${deliberationId}/invite`, { emails }),
  removeParticipant: (participantId: string) => api.delete(`/api/participants/${participantId}`),
  
  // Responses
  getResponses: (deliberationId: string) => api.get(`/api/responses/deliberation/${deliberationId}`),
  getModuleResponses: (deliberationId: string, moduleId: string) => api.get(`/api/responses/deliberation/${deliberationId}/module/${moduleId}`),
  getPublicModuleResponses: (deliberationId: string, moduleId: string) => api.get(`/api/responses/deliberation/${deliberationId}/module/${moduleId}/public`),
  submitResponse: (deliberationId: string, data: any) => {
    // Ensure the session ID is included in the headers
    const sessionId = data.session_id || localStorage.getItem(`deliberation_session_${deliberationId}`);
    return api.post(`/api/responses/deliberation/${deliberationId}`, data, {
      headers: { 'X-Session-ID': sessionId }
    });
  },
  getParticipantResponse: (deliberationId: string) => api.get(`/api/deliberations/${deliberationId}/response`),
  updateResponse: (deliberationId: string, data: any) => api.put(`/api/deliberations/${deliberationId}/response`, data),
  
  // Analytics
  getDeliberationAnalytics: (deliberationId: string) => api.get(`/api/analytics/deliberation/${deliberationId}`),
  getModuleAnalytics: (deliberationId: string, moduleId: string) => api.get(`/api/analytics/deliberation/${deliberationId}/module/${moduleId}`),
  
  // Export
  exportDeliberationData: (deliberationId: string, format: string = 'csv') => api.get(`/api/export/deliberation/${deliberationId}`, { 
    params: { format },
    responseType: 'blob'
  }),
};

export default api; 