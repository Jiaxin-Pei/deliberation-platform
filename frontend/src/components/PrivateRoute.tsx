import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface PrivateRouteProps {
  children: React.ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const { isAuthenticated } = useAuth();

  // Check if there's a token but we're not authenticated
  if (!isAuthenticated) {
    // Check if there's a token and a valid timestamp before redirecting
    const token = localStorage.getItem('token');
    const tokenTimestamp = localStorage.getItem('token_timestamp');
    
    if (token && tokenTimestamp) {
      // If token exists and was created less than 24 hours ago, allow access
      const currentTime = new Date().getTime();
      if ((currentTime - parseInt(tokenTimestamp)) < 24 * 60 * 60 * 1000) {
        // Token is less than 24 hours old, render children
        return <>{children}</>;
      }
    }
    
    // Otherwise redirect to login
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default PrivateRoute; 