import React, { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import axios from 'axios';
import { apiService } from '../utils/api';

interface User {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  is_superuser: boolean;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, fullName: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.ComponentType<AuthProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Check for stored token and validate it
    const token = localStorage.getItem('token');
    if (token) {
      validateToken(token);
    }
  }, []);

  const validateToken = async (token: string) => {
    try {
      const response = await apiService.validateToken();
      setUser(response.data);
      setIsAuthenticated(true);
      
      // Store or update the token timestamp if not already present
      if (!localStorage.getItem('token_timestamp')) {
        localStorage.setItem('token_timestamp', new Date().getTime().toString());
      }
    } catch (error) {
      localStorage.removeItem('token');
      localStorage.removeItem('token_timestamp');
      setUser(null);
      setIsAuthenticated(false);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const formData = new URLSearchParams();
      formData.append('username', email);
      formData.append('password', password);
      
      // Use axios directly to ensure proper content-type header
      const response = await axios.post(
        `${process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000'}/api/auth/login`, 
        formData.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }
      );
      
      const { access_token } = response.data;
      localStorage.setItem('token', access_token);
      localStorage.setItem('token_timestamp', new Date().getTime().toString());
      await validateToken(access_token);
    } catch (error) {
      console.error('Login error:', error);
      throw new Error('Login failed');
    }
  };

  const signup = async (email: string, password: string, fullName: string) => {
    try {
      const response = await apiService.signup({
        email,
        password,
        full_name: fullName
      });
      const { access_token } = response.data;
      localStorage.setItem('token', access_token);
      localStorage.setItem('token_timestamp', new Date().getTime().toString());
      await validateToken(access_token);
    } catch (error) {
      throw new Error('Signup failed');
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('token_timestamp');
    setUser(null);
    setIsAuthenticated(false);
  };

  // Function to check token validity and refresh if needed
  const checkAndRefreshToken = () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    
    const tokenTimestamp = localStorage.getItem('token_timestamp');
    if (tokenTimestamp) {
      const currentTime = new Date().getTime();
      // If token is more than 23 hours old (but less than 24 hours), refresh it
      if ((currentTime - parseInt(tokenTimestamp)) > 23 * 60 * 60 * 1000 &&
          (currentTime - parseInt(tokenTimestamp)) < 24 * 60 * 60 * 1000) {
        // Update token timestamp to extend session
        localStorage.setItem('token_timestamp', currentTime.toString());
      }
    }
  };

  // Add a periodic check for token validity
  useEffect(() => {
    // Check token every hour
    const intervalId = setInterval(checkAndRefreshToken, 60 * 60 * 1000);
    
    return () => clearInterval(intervalId);
  }, []);

  const value: AuthContextType = {
    isAuthenticated,
    user,
    login,
    signup,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}; 