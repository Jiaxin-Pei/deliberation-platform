import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  Alert,
  Stepper,
  Step,
  StepLabel,
  Container,
  Snackbar,
  Divider,
  Card,
  CardContent,
  LinearProgress,
  useTheme,
  alpha,
} from '@mui/material';
import axios from 'axios';
import ModuleFactory from '../components/modules/ModuleFactory';
import { Module } from '../types/modules';
import { processModuleReferences } from '../utils/moduleReferences';
import api from '../utils/api';  // Import our API utility

// Generate a unique session ID
const generateSessionId = (): string => {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${randomStr}`;
};

interface DeliberationConfig {
  modules: Module[];
  totalPages: number;
}

interface Deliberation {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  config: DeliberationConfig;
}

const Participate: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [moduleValues, setModuleValues] = useState<Record<string, any>>({});
  const [currentPage, setCurrentPage] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [pageValid, setPageValid] = useState(true);
  const theme = useTheme();

  // Calculate progress percentage
  const totalPages = deliberation?.config.totalPages || 1;
  const progressPercentage = ((currentPage + 1) / (totalPages + 1)) * 100;
  
  useEffect(() => {
    // Generate or retrieve session ID
    const storedSessionId = localStorage.getItem(`deliberation_session_${id}`);
    if (storedSessionId) {
      setSessionId(storedSessionId);
    } else {
      const newSessionId = generateSessionId();
      localStorage.setItem(`deliberation_session_${id}`, newSessionId);
      setSessionId(newSessionId);
    }

    const fetchDeliberation = async () => {
      setLoading(true);
      try {
        const response = await api.get(`/api/deliberations/${id}/public`);
        setDeliberation(response.data);
        
        // Initialize the module values with empty data
        const initialValues: Record<string, any> = {};
        if (response.data.config && response.data.config.modules) {
          response.data.config.modules.forEach((module: Module) => {
            // Create comprehensive module data object with both module config and value
            initialValues[module.id] = {
              // Module configuration
              ...module,
              
              // Module value
              value: getDefaultValueForModule(module)
            };
          });
        }
        setModuleValues(initialValues);
      } catch (err) {
        console.error('Error loading deliberation:', err);
        setError('Failed to load deliberation');
      } finally {
        setLoading(false);
      }
    };

    fetchDeliberation();
  }, [id]);

  // Returns a default value based on module type
  const getDefaultValueForModule = (module: Module): any => {
    switch (module.type) {
      case 'text':
        return '';
      case 'likert':
        return 0;
      case 'select':
        return module.multiple ? [] : '';
      case 'distribution':
        const distributionDefault: Record<string, number> = {};
        if ('options' in module) {
          module.options.forEach(option => {
            distributionDefault[option] = 0;
          });
        }
        return distributionDefault;
      case 'vote':
        return null;
      case 'plaintext':
        return null; // Plain text modules don't need user input
      default:
        return null;
    }
  };

  const handleModuleChange = (moduleId: string, value: any) => {
    setModuleValues(prev => ({
      ...prev,
      [moduleId]: {
        ...prev[moduleId],
        value: value
      }
    }));
  };

  const validateCurrentPage = (): boolean => {
    if (!deliberation?.config) return false;

    const currentPageModules = deliberation.config.modules.filter(
      m => m.pageIndex === currentPage
    );

    // Check if all required modules on this page have values
    let valid = true;
    for (const module of currentPageModules) {
      if (module.required) {
        const moduleData = moduleValues[module.id];
        const value = moduleData?.value;
        
        // Check if the value is empty based on module type
        switch (module.type) {
          case 'text':
            if (!value || value.trim() === '') valid = false;
            break;
          case 'likert':
            if (value === null || value === undefined) valid = false;
            break;
          case 'select':
            if (Array.isArray(value) ? value.length === 0 : !value) valid = false;
            break;
          case 'distribution':
            if (!value || Object.values(value).reduce((a, b) => (a as number) + (b as number), 0) === 0) valid = false;
            break;
          default:
            break;
        }
      }
    }
    return valid;
  };

  const handleNext = () => {
    const isValid = validateCurrentPage();
    setPageValid(isValid);
    
    if (!isValid) {
      return;
    }
    
    if (currentPage < (deliberation?.config.totalPages || 1) - 1) {
      setCurrentPage(prev => prev + 1);
      window.scrollTo(0, 0);
    } else {
      // On last page, show review instead
      setCurrentPage((deliberation?.config.totalPages || 1));
      window.scrollTo(0, 0);
    }
  };

  const handleBack = () => {
    if (currentPage > 0) {
      setCurrentPage(prev => prev - 1);
      window.scrollTo(0, 0);
    }
  };

  const handleSubmit = async () => {
    if (!deliberation || !id) return;

    setSubmitting(true);
    try {
      // Get a default vote value from the first likert or select module if available
      let defaultVote = "";
      const firstVoteModule = deliberation.config.modules.find(m => 
        m.type === 'likert' || m.type === 'select');
      if (firstVoteModule && moduleValues[firstVoteModule.id]) {
        defaultVote = String(moduleValues[firstVoteModule.id].value);
      }

      // Extract some text from the first text module if available
      let defaultOpinion = "";
      const firstTextModule = deliberation.config.modules.find(m => m.type === 'text');
      if (firstTextModule && moduleValues[firstTextModule.id]) {
        defaultOpinion = String(moduleValues[firstTextModule.id].value);
      }

      // Create response metadata with just the values
      const responseMetadata: Record<string, any> = {};
      Object.keys(moduleValues).forEach(moduleId => {
        responseMetadata[moduleId] = moduleValues[moduleId].value;
      });

      await api.post(
        `/api/responses/deliberation/${id}`,
        {
          deliberation_id: id,
          session_id: sessionId,
          // Add required fields
          vote: defaultVote || "no-vote", // Vote is required
          opinion_text: defaultOpinion || "", // Opinion text is optional
          // Store the complete module values in response_metadata
          response_metadata: responseMetadata  // This matches what the backend model expects
        },
        {
          headers: {
            'X-Session-ID': sessionId
          }
        }
      );
      setSubmitted(true);
      window.scrollTo(0, 0);
    } catch (err: any) {
      console.error('Error submitting response:', err);
      const errorMessage = err.response?.data?.detail || 'Failed to submit response';
      setError(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Box 
        sx={{ 
          display: 'flex', 
          flexDirection: 'column',
          justifyContent: 'center', 
          alignItems: 'center', 
          minHeight: '80vh' 
        }}
      >
        <CircularProgress size={60} thickness={4} />
        <Typography variant="h6" sx={{ mt: 3, color: 'text.secondary' }}>
          Loading deliberation...
        </Typography>
      </Box>
    );
  }

  if (!deliberation) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Alert 
          severity="error" 
          variant="filled"
          sx={{ 
            py: 2,
            borderRadius: 2, 
            boxShadow: theme.shadows[3] 
          }}
        >
          Deliberation not found
        </Alert>
      </Container>
    );
  }

  if (deliberation.status !== 'active') {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Alert 
          severity="info"
          variant="filled" 
          sx={{ 
            py: 2,
            borderRadius: 2, 
            boxShadow: theme.shadows[3] 
          }}
        >
          This deliberation is not currently active
        </Alert>
      </Container>
    );
  }

  if (submitted) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Card 
          elevation={3} 
          sx={{ 
            borderRadius: 3,
            overflow: 'hidden',
            position: 'relative'
          }}
        >
          <Box 
            sx={{ 
              height: 6, 
              width: '100%', 
              bgcolor: 'success.main' 
            }} 
          />
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <Typography variant="h4" gutterBottom color="success.main">
              Thank You!
            </Typography>
            <Typography variant="h6" color="text.secondary" paragraph>
              Your response has been recorded successfully.
            </Typography>
            <Typography variant="body1" sx={{ mb: 4, maxWidth: 600, mx: 'auto' }}>
              Thank you for participating in this deliberation. Your input is valuable 
              and will contribute to the discussion.
            </Typography>
            <Button 
              variant="outlined" 
              color="primary"
              onClick={() => navigate('/')}
              sx={{ mr: 2 }}
            >
              Return Home
            </Button>
          </CardContent>
        </Card>
      </Container>
    );
  }

  // Get modules for the current page
  const currentPageModules = 
    deliberation.config.modules.filter(module => module.pageIndex === currentPage);
  
  // If we're on the review page (after all regular pages)
  const isReviewPage = currentPage === deliberation.config.totalPages;

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Paper 
        elevation={3} 
        sx={{ 
          borderRadius: 3,
          overflow: 'hidden',
          position: 'relative'
        }}
      >
        {/* Progress bar at the very top */}
        <LinearProgress 
          variant="determinate" 
          value={progressPercentage} 
          sx={{ 
            height: 6, 
            borderRadius: 0,
            '& .MuiLinearProgress-bar': {
              transition: 'transform 0.3s ease'
            }
          }} 
        />
        
        <Box sx={{ p: { xs: 3, md: 5 } }}>
          <Typography 
            variant="h4" 
            fontWeight="500"
            sx={{ mb: 1 }}
          >
            {deliberation.title}
          </Typography>
          
          {!isReviewPage && (
            <Typography 
              variant="body1" 
              color="text.secondary" 
              sx={{ mb: 4 }}
            >
              {deliberation.description}
            </Typography>
          )}

          <Stepper 
            activeStep={currentPage} 
            sx={{ 
              mb: 4,
              '& .MuiStepLabel-root': {
                color: theme.palette.text.secondary
              },
              '& .MuiStepIcon-root.Mui-active': {
                color: theme.palette.primary.main
              },
              '& .MuiStepIcon-root.Mui-completed': {
                color: theme.palette.success.main
              }
            }}
            alternativeLabel
          >
            {Array.from({ length: deliberation.config.totalPages + 1 }).map((_, i) => (
              <Step key={i}>
                <StepLabel>
                  {i === deliberation.config.totalPages ? 'Review' : `Page ${i + 1}`}
                </StepLabel>
              </Step>
            ))}
          </Stepper>

          {!pageValid && (
            <Alert 
              severity="warning" 
              variant="filled"
              sx={{ 
                mb: 3, 
                py: 1.5,
                borderRadius: 2 
              }}
            >
              Please fill in all required fields before proceeding.
            </Alert>
          )}

          {isReviewPage ? (
            // Review page
            <Box>
              <Typography 
                variant="h5" 
                sx={{ 
                  mb: 3, 
                  pb: 2, 
                  borderBottom: `1px solid ${theme.palette.divider}` 
                }}
              >
                Review Your Responses
              </Typography>
              
              {deliberation.config.modules.map((module, index) => (
                <Card 
                  key={module.id} 
                  variant="outlined" 
                  sx={{ 
                    mb: 3, 
                    borderRadius: 2,
                    borderColor: theme.palette.divider,
                    backgroundColor: index % 2 === 0 ? 
                      alpha(theme.palette.primary.light, 0.05) : 
                      'background.paper'
                  }}
                >
                  <CardContent sx={{ p: 3 }}>
                    <Typography variant="h6" fontWeight="medium">
                      {module.title}
                    </Typography>
                    
                    {module.description && (
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        {module.description}
                      </Typography>
                    )}
                    
                    <Box 
                      sx={{ 
                        mt: 2, 
                        p: 2, 
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                        border: `1px solid ${theme.palette.divider}`
                      }}
                    >
                      {/* For plaintext modules, we'll use ModuleFactory to properly render any references */}
                      {module.type === 'plaintext' ? (
                        <ModuleFactory
                          module={module}
                          onDelete={() => {}}
                          isEditing={false}
                          value={moduleValues[module.id]?.value}
                          moduleValues={moduleValues}
                          moduleReferences={moduleValues}
                        />
                      ) : (
                        <Typography variant="body1">
                          {renderResponseValue(module, moduleValues[module.id]?.value, moduleValues)}
                        </Typography>
                      )}
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            // Regular module page
            <Box>
              <Typography 
                variant="h5" 
                sx={{ 
                  mb: 4, 
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                Page {currentPage + 1}
                <Typography 
                  variant="body2" 
                  color="text.secondary"
                  sx={{ 
                    fontSize: '0.875rem', 
                    fontWeight: 'normal' 
                  }}
                >
                  {currentPageModules.length} question{currentPageModules.length !== 1 ? 's' : ''}
                </Typography>
              </Typography>
              
              {currentPageModules.map((module, index) => (
                <Box 
                  key={module.id} 
                  sx={{ 
                    mb: 4,
                    p: 3,
                    borderRadius: 2,
                    backgroundColor: index % 2 === 0 ? 
                      alpha(theme.palette.primary.light, 0.05) : 
                      'background.paper',
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <ModuleFactory
                    module={module}
                    onDelete={() => {}}
                    isEditing={false}
                    value={moduleValues[module.id]?.value}
                    onChange={(value) => handleModuleChange(module.id, value)}
                    moduleValues={moduleValues}
                    moduleReferences={moduleValues}
                  />
                </Box>
              ))}

              {currentPageModules.length === 0 && (
                <Alert 
                  severity="info" 
                  variant="outlined"
                  sx={{ 
                    mb: 3, 
                    p: 2,
                    borderRadius: 2 
                  }}
                >
                  This page has no questions. Click Next to continue.
                </Alert>
              )}
            </Box>
          )}

          <Divider sx={{ my: 4 }} />

          <Box 
            sx={{ 
              display: 'flex', 
              justifyContent: 'space-between'
            }}
          >
            <Button
              variant="outlined"
              onClick={handleBack}
              disabled={currentPage === 0}
              sx={{ 
                px: 3,
                borderRadius: 2,
                textTransform: 'none'
              }}
            >
              Back
            </Button>
            
            {isReviewPage ? (
              <Button
                variant="contained"
                onClick={handleSubmit}
                disabled={submitting}
                color="primary"
                sx={{ 
                  px: 4,
                  py: 1.5,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 500
                }}
              >
                {submitting ? 'Submitting...' : 'Submit Responses'}
              </Button>
            ) : (
              <Button
                variant="contained"
                onClick={handleNext}
                color="primary"
                sx={{ 
                  px: 4,
                  py: 1.5,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 500
                }}
              >
                Next
              </Button>
            )}
          </Box>
        </Box>
      </Paper>

      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={() => setError('')}
        message={error}
      />
    </Container>
  );
};

// Helper function to render the response value based on module type
const renderResponseValue = (
  module: Module, 
  value: any, 
  moduleValues: Record<string, any> = {}
): string => {
  if (value === undefined || value === null) {
    return 'No response';
  }

  switch (module.type) {
    case 'text':
      // For text modules, we should also process any module references that might be in the text
      return value ? processModuleReferences(value, moduleValues, module.id) : 'No text provided';
    
    case 'likert':
      if ('steps' in module) {
        return `Rating: ${value} / ${module.steps}`;
      }
      return `${value}`;
    
    case 'select':
      if (Array.isArray(value)) {
        return value.length > 0 ? value.join(', ') : 'No options selected';
      }
      return value || 'No option selected';
    
    case 'distribution':
      if (typeof value === 'object' && value !== null) {
        return Object.entries(value)
          .map(([key, val]) => `${key}: ${val}`)
          .join(', ');
      }
      return 'No distribution provided';
    
    case 'plaintext':
      // Plain text modules don't have a user response
      return 'Informational content only';
    
    case 'ai_chatbot':
      if (value && value.messages && Array.isArray(value.messages)) {
        // Extract just the last user message and AI response for summary
        const userMessages = value.messages.filter((m: {role: string, content: string}) => m.role === 'user');
        const assistantMessages = value.messages.filter((m: {role: string, content: string}) => m.role === 'assistant');
        
        if (userMessages.length === 0) return 'No conversation yet';
        
        const lastUserMsg = userMessages[userMessages.length - 1].content;
        const lastAssistantMsg = assistantMessages.length > 0 
          ? assistantMessages[assistantMessages.length - 1].content 
          : 'No response';
          
        return `Last question: "${lastUserMsg.substring(0, 30)}${lastUserMsg.length > 30 ? '...' : ''}" - ${value.round - 1} of ${module.maxRounds} rounds completed`;
      }
      return 'No conversation recorded';
    
    default:
      return JSON.stringify(value);
  }
};

export default Participate; 