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
      '/api/auth/login',
      '/api/auth/signup'
    ];
    
    // Check if the request URL matches public endpoints exactly or ends with /public
    const isPublicEndpoint = 
      publicEndpoints.some(endpoint => config.url?.includes(endpoint)) || 
      config.url?.endsWith('/public') ||
      config.url?.endsWith('/vote-statistics') ||
      (config.url?.includes('/module/') && (
        config.url?.includes('/participate/') || 
        config.url?.includes('/public') ||
        config.url?.includes('/vote-statistics')
      )) ||
      // Allow public response submission
      (config.url?.includes('/api/responses/deliberation/') && 
       config.method === 'post' && 
       !config.url?.includes('/flagged') && 
       !config.url?.includes('/flag') && 
       !config.url?.includes('/export'));
    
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
  // Authentication
  login: (credentials: { email: string; password: string }) => api.post('/auth/login', credentials),
  register: (userData: { email: string; password: string; fullName: string }) => api.post('/auth/register', userData),
  getCurrentUser: () => api.get('/auth/me'),

  // Deliberations
  getDeliberations: (params: Record<string, any> = {}) => api.get('/api/deliberations', { params }),
  getDeliberation: (id: string) => api.get(`/api/deliberations/${id}`),
  createDeliberation: (data: any) => api.post('/api/deliberations', data),
  updateDeliberation: (id: string, data: any) => api.put(`/api/deliberations/${id}`, data),
  deleteDeliberation: (id: string, force = false) => api.delete(`/api/deliberations/${id}`, { params: { force } }),
  duplicateDeliberation: (id: string) => api.post(`/api/deliberations/${id}/duplicate`),
  updateDeliberationStatus: (id: string, status: string) => api.patch(`/api/deliberations/${id}/status`, { status }),
  getPublicDeliberation: (id: string, accessCode?: string) => {
    const headers: Record<string, string> = {};
    if (accessCode) {
      headers['X-Access-Code'] = accessCode;
    }
    return api.get(`/api/deliberations/${id}/public`, { headers });
  },
  
  // Deliberation actions
  startDeliberation: (id: string) => api.post(`/api/deliberations/${id}/launch`),
  endDeliberation: (id: string) => api.post(`/api/deliberations/${id}/complete`),
  pauseDeliberation: (id: string) => api.post(`/api/deliberations/${id}/pause`),
  resumeDeliberation: (id: string) => api.post(`/api/deliberations/${id}/resume`),
  completeDeliberation: (id: string) => api.post(`/api/deliberations/${id}/complete`),
  
  // Participants
  getParticipants: (
    deliberationId: string, 
    params?: {
      page?: number;
      page_size?: number;
      email?: string;
      full_name?: string;
      has_responded?: boolean;
      is_active?: boolean;
      participation_code?: string;
    }
  ) => api.get(`/api/participants/deliberation/${deliberationId}`, { params }),
  
  getParticipant: (participantId: string) => api.get(`/api/participants/${participantId}`),
  
  createParticipant: (deliberationId: string, data: {
    email: string;
    full_name?: string;
    generate_code?: boolean;
    participation_code?: string;
    code_config?: {
      length?: number;
      use_letters?: boolean;
      use_numbers?: boolean;
      use_lowercase?: boolean;
      use_uppercase?: boolean;
      custom_chars?: string;
      exclude_chars?: string;
    };
  }) => api.post(`/api/participants/deliberation/${deliberationId}`, data),
  
  createParticipantsBatch: (deliberationId: string, data: {
    emails: string[];
    full_names?: string[];
    generate_codes?: boolean;
    code_config?: {
      length?: number;
      use_letters?: boolean;
      use_numbers?: boolean;
      use_lowercase?: boolean;
      use_uppercase?: boolean;
      custom_chars?: string;
      exclude_chars?: string;
    };
  }) => api.post(`/api/participants/deliberation/${deliberationId}/batch`, data),

  validateParticipantsBatch: (deliberationId: string, data: {
    emails: string[];
    full_names?: string[];
    generate_codes?: boolean;
    code_config?: {
      length?: number;
      use_letters?: boolean;
      use_numbers?: boolean;
      use_lowercase?: boolean;
      use_uppercase?: boolean;
      custom_chars?: string;
      exclude_chars?: string;
    };
  }) => api.post(`/api/participants/deliberation/${deliberationId}/batch/validate`, data),
  
  updateParticipant: (participantId: string, data: {
    email?: string;
    full_name?: string;
    is_active?: boolean;
    participation_code?: string;
  }) => api.put(`/api/participants/${participantId}`, data),
  
  updateParticipantsBatch: (data: {
    participant_ids: number[];
    updates: {
      email?: string;
      full_name?: string;
      is_active?: boolean;
      participation_code?: string;
    };
  }) => api.put('/api/participants/batch/update', data),
  
  deleteParticipant: (participantId: string) => api.delete(`/api/participants/${participantId}`),
  
  deleteParticipantsBatch: (participantIds: number[]) => 
    api.delete('/api/participants/batch/delete', { data: { participant_ids: participantIds } }),
  
  regenerateParticipationCodes: (data: {
    participant_ids: number[];
    code_config?: {
      length?: number;
      use_letters?: boolean;
      use_numbers?: boolean;
      use_lowercase?: boolean;
      use_uppercase?: boolean;
      custom_chars?: string;
      exclude_chars?: string;
    };
  }) => api.put('/api/participants/batch/regenerate-codes', data),
  
  getParticipantStats: (deliberationId: string) => api.get(`/api/participants/deliberation/${deliberationId}/stats`),
  
  getParticipantByToken: (token: string) => api.get(`/api/participants/token/${token}`),
  
  // Legacy method names for backward compatibility
  inviteParticipants: (deliberationId: string, emails: string[]) => 
    api.post(`/api/participants/deliberation/${deliberationId}/batch`, { emails }),
  
  removeParticipant: (participantId: string) => api.delete(`/api/participants/${participantId}`),
  
  // Responses
  getResponses: (deliberationId: string, includeFlagged: boolean = true) => api.get(`/api/responses/deliberation/${deliberationId}`, { params: { include_flagged: includeFlagged } }),
  getResponseCount: (deliberationId: string, includeFlagged: boolean = true) => api.get(`/api/responses/deliberation/${deliberationId}/count`, { params: { include_flagged: includeFlagged } }),
  getModuleResponses: (deliberationId: string, moduleId: string, includeFlagged: boolean = false) => api.get(`/api/responses/deliberation/${deliberationId}/module/${moduleId}`, { params: { include_flagged: includeFlagged } }),
  getPublicModuleResponses: (deliberationId: string, moduleId: string, accessCode?: string) => {
    const headers: Record<string, string> = {};
    if (accessCode) {
      headers['X-Access-Code'] = accessCode;
    }
    return api.get(`/api/responses/deliberation/${deliberationId}/module/${moduleId}/public`, { headers });
  },
  getCommentVoteStatistics: (deliberationId: string, moduleId: string, accessCode?: string) => {
    const headers: Record<string, string> = {};
    if (accessCode) {
      headers['X-Access-Code'] = accessCode;
    }
    return api.get(`/api/responses/deliberation/${deliberationId}/module/${moduleId}/vote-statistics`, { headers });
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
  
  // Moderation
  getFlaggedResponses: (deliberationId: string) => api.get(`/api/responses/deliberation/${deliberationId}/flagged`),
  flagResponse: (responseId: number, reason?: string) => api.post(`/api/responses/${responseId}/flag`, { reason }),
  unflagResponse: (responseId: number) => api.post(`/api/responses/${responseId}/unflag`),
  
  // Response deletion
  deleteResponse: (responseId: number) => api.delete(`/api/responses/${responseId}`),
  deleteResponsesBatch: (responseIds: number[]) => api.post('/api/responses/batch/delete', responseIds),
  
  // Analytics
  getDeliberationAnalytics: (deliberationId: string) => api.get(`/api/analytics/deliberation/${deliberationId}`),
  getModuleAnalytics: (deliberationId: string, moduleId: string) => api.get(`/api/analytics/deliberation/${deliberationId}/module/${moduleId}`),
  getDeliberationStats: (deliberationId: string) => api.get(`/api/deliberations/${deliberationId}/stats`),
  
  // Public participation
  getPublicParticipation: (deliberationId: string, accessCode?: string) => {
    const headers: Record<string, string> = {};
    if (accessCode) {
      headers['X-Access-Code'] = accessCode;
    }
    return api.get(`/api/participate/${deliberationId}`, { headers });
  },
  
  // File uploads
  uploadFile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/api/files/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
  },

  // Auth related
  signup: (userData: Record<string, string>) => api.post('/api/auth/signup', userData),
  validateToken: () => api.get('/api/auth/validate'),

  // Export
  exportDeliberationData: (deliberationId: string, format: string = 'csv') => api.get(`/api/responses/deliberation/${deliberationId}/export`, { 
    responseType: 'blob',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  }),
  
  exportParticipantsData: (deliberationId: string, format: string = 'csv') => api.get(`/api/participants/deliberation/${deliberationId}/export`, { 
    responseType: 'blob',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  }),

  // Export deliberation configuration and previews
  exportDeliberationYaml: (deliberationId: string) => api.get(`/api/deliberations/${deliberationId}/export/yaml`, {
    responseType: 'blob',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  }),

  exportDeliberationPdf: (deliberationId: string) => api.get(`/api/deliberations/${deliberationId}/export/pdf`, {
    responseType: 'blob',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  }),
};

export default api; 