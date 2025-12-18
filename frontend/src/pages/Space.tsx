import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  Alert,
  CircularProgress,
  Button,
  Chip,
  LinearProgress,
  useTheme,
  alpha,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  IconButton,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Timeline as TimelineIcon,
  PieChart as PieChartIcon,
  Comment as CommentIcon,
  TrendingUp as TrendingUpIcon,
  Refresh as RefreshIcon,
  Share as ShareIcon,
  Lock as LockIcon,
  Public as PublicIcon,
  Group as GroupIcon,
  Person as PersonIcon,
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
  ThumbUp as ThumbUpIcon,
  Message as MessageIcon,
  Assessment as AssessmentIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart,
} from 'recharts';
import { apiService } from '../utils/api';
import { useAuth } from '../hooks/useAuth';
import { SpaceModule } from '../types/modules';
import { processModuleReferences } from '../utils/moduleReferences';

// Default system prompt for AI Summary module
const DEFAULT_AI_SUMMARY_PROMPT = 'You are an expert assistant that creates comprehensive summaries of deliberations. Analyze all provided data including participant responses, comments, opinion distributions, and deliberation statistics. Format your response using HTML for better readability (use <h3> for section headers, <p> for paragraphs, <strong> for emphasis, <ul> and <li> for lists, <blockquote> for comment quotes). When discussing results from specific modules, always reference the module name in bold (e.g., "<strong>Module Name:</strong>"). Structure your summary to highlight: 1) Key themes and insights, 2) Opinion distributions and patterns (with module references), 3) Comments analysis - when discussing comment modules, identify high-frequency themes, provide representative example comments in blockquotes, and importantly include minority opinion comments that offer contrasting or unique perspectives, 4) Overall participation and engagement metrics. Be concise yet comprehensive.';

// Default system prompt for Comment Summarization
const DEFAULT_COMMENT_SUMMARY_PROMPT = 'You are a helpful assistant that summarizes comments from a deliberation. Format your response using HTML for better readability (use <h3> for section headers, <p> for paragraphs, <strong> for emphasis, <ul> and <li> for lists, <blockquote> for direct comment quotes). Analyze the provided comments and identify: 1) High-frequency themes and common concerns, 2) Representative example comments that illustrate major viewpoints (use blockquotes for direct quotes), 3) Minority opinions that offer contrasting or unique perspectives. Provide a concise summary highlighting key themes, concerns, and suggestions. Be balanced and ensure diverse perspectives are represented.';

interface Deliberation {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  apiKeys?: Record<string, string>;
  config: {
    space?: {
      enabled: boolean;
      title: string;
      description: string;
      modules: SpaceModule[];
      accessControl: {
        type: 'public' | 'group_code' | 'individual_participation_code';
        groups: Array<{
          id: string;
          name: string;
          code: string;
        }>;
      };
    };
  };
}

interface ResponseData {
  total_responses: number;
  vote_counts: Record<string, number>;
  vote_percentages: Record<string, number>;
  response_timeline: Array<{
    date: string;
    count: number;
  }>;
}

const COLORS = ['#4A90E2', '#50C878', '#F39C12', '#E74C3C', '#9B59B6', '#34495E', '#16A085', '#D35400'];

const Space: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const { isAuthenticated } = useAuth();
  
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [responseData, setResponseData] = useState<ResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  
  // State for comment summarization
  const [showSummary, setShowSummary] = useState<Record<string, boolean>>({});
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [loadingSummary, setLoadingSummary] = useState<Record<string, boolean>>({});
  const [summaryErrors, setSummaryErrors] = useState<Record<string, string | null>>({});
  const [error, setError] = useState('');
  const [accessGranted, setAccessGranted] = useState(false);
  const [accessCode, setAccessCode] = useState(''); // Store the validated access code
  const [accessCodeEntry, setAccessCodeEntry] = useState('');
  const [accessCodeError, setAccessCodeError] = useState('');
  const [showAccessDialog, setShowAccessDialog] = useState(false);
  const [validatingAccess, setValidatingAccess] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [realComments, setRealComments] = useState<Record<string, any[]>>({});
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});
  const [moduleResponses, setModuleResponses] = useState<Record<string, any[]>>({});
  const [loadingModuleResponses, setLoadingModuleResponses] = useState<Record<string, boolean>>({});
  
  // State for AI summary
  const [aiSummary, setAiSummary] = useState<Record<string, string>>({});
  const [loadingAiSummary, setLoadingAiSummary] = useState<Record<string, boolean>>({});
  const [aiSummaryErrors, setAiSummaryErrors] = useState<Record<string, string | null>>({});
  const [customSystemPrompts, setCustomSystemPrompts] = useState<Record<string, string>>({});
  const [editingSystemPrompt, setEditingSystemPrompt] = useState<{ moduleId: string; prompt: string } | null>(null);
  
  // Helper function to get height styles based on module config
  const getModuleHeightStyle = (module: SpaceModule) => {
    const height = module.config?.height || 'medium';
    const heightMap = {
      small: '300px',
      medium: '400px',
      large: '600px'
    };
    return { minHeight: heightMap[height as keyof typeof heightMap] || heightMap.medium };
  };
  
  // Auto-refresh data every 30 seconds
  useEffect(() => {
    if (accessGranted && deliberation?.config.space?.enabled) {
      const interval = setInterval(() => {
        fetchResponseData();
        // Also refresh module data
        const spaceModules = deliberation.config.space?.modules?.filter(m => m.enabled);
        spaceModules?.forEach(module => {
          if (module.type === 'comments') {
            const sourceTextModuleId = module.config?.sourceTextModuleId;
            if (sourceTextModuleId) {
              fetchCommentsWithVotes(sourceTextModuleId, accessCode || undefined);
            }
          } else if (module.type === 'opinion_distribution') {
            const sourceModuleId = module.config?.sourceLikertModuleId || module.config?.sourceSelectModuleId;
            if (sourceModuleId) {
              fetchModuleResponses(sourceModuleId, accessCode || undefined);
            }
          }
        });
      }, 30000);
      setRefreshInterval(interval);
      
      return () => {
        if (interval) clearInterval(interval);
      };
    }
  }, [accessGranted, deliberation, accessCode]);
  
  const fetchDeliberation = async () => {
    try {
      // First try to get the deliberation without access code to check its basic configuration
      const response = await apiService.getPublicDeliberation(id || '');
      const deliberationData = response.data;
      setDeliberation(deliberationData);
      
      // Check if space is enabled
      if (!deliberationData.config.space?.enabled) {
        setError('Space is not enabled for this deliberation');
        return;
      }
      
      // Handle access control based on type
      const spaceAccessControl = deliberationData.config.space.accessControl;
      
      if (spaceAccessControl.type === 'public') {
        // For public access, no code needed
        setAccessGranted(true);
        setAccessCode(''); // Ensure no access code is set
        await fetchResponseData();
      } else {
        // For group or individual access, show dialog
        setShowAccessDialog(true);
      }
    } catch (err: any) {
      if (err.response?.status === 403) {
        setError('Access denied. This deliberation space may require access credentials.');
      } else {
        setError(err.response?.data?.detail || err.message || 'Failed to load deliberation');
      }
    } finally {
      setLoading(false);
    }
  };
  
  const validateAccessCode = async (code: string): Promise<boolean> => {
    if (!deliberation || !code.trim()) return false;
    
    setValidatingAccess(true);
    setAccessCodeError('');
    
    try {
      // Try to get the deliberation with the access code
      const response = await apiService.getPublicDeliberation(id || '', code);
      
      // If successful, the code is valid
      return true;
    } catch (err: any) {
      if (err.response?.status === 403) {
        setAccessCodeError('Invalid access code. Please check your code and try again.');
      } else if (err.response?.status === 404) {
        setAccessCodeError('Access code not found.');
      } else {
        setAccessCodeError(err.response?.data?.detail || 'Failed to validate access code');
      }
      return false;
    } finally {
      setValidatingAccess(false);
    }
  };
  
  const fetchResponseData = async () => {
    try {
      // For public spaces, call without access code
      // For protected spaces, use the validated access code
      const response = await apiService.getDeliberationStats(id || '');
      setResponseData(response.data);
      setLastUpdated(new Date());
    } catch (err: any) {
      console.error('Failed to fetch response data:', err);
      // Don't show error to user for stats fetch failure
    }
  };

  const fetchRealComments = async (moduleId: string, accessCode?: string) => {
    try {
      setLoadingComments(prev => ({ ...prev, [moduleId]: true }));
      
      const response = await apiService.getPublicModuleResponses(id || '', moduleId, accessCode);
      
      if (Array.isArray(response.data)) {
        const processedComments = response.data.map((item: any, index: number) => {
          let text = '';
          if (typeof item === 'string') {
            text = item;
          } else if (typeof item === 'object' && item !== null) {
            if ('value' in item) {
              text = String(item.value);
            } else if ('text' in item) {
              text = String(item.text);
            }
          }
          
          return {
            id: item.id || index,
            text: text,
            votes: Math.floor(Math.random() * 15) + 1, // Random votes for now
            timestamp: item.created_at || new Date().toISOString(),
          };
        }).filter(comment => comment.text.trim() !== '');
        
        setRealComments(prev => ({ ...prev, [moduleId]: processedComments }));
        console.log(`Fetched ${processedComments.length} real comments for module ${moduleId}`);
      }
    } catch (err: any) {
      console.error(`Failed to fetch comments for module ${moduleId}:`, err);
      if (err.response?.status === 403) {
        setError('Access denied. Your access code may have expired or be invalid.');
      }
      // Keep empty array as fallback
      setRealComments(prev => ({ ...prev, [moduleId]: [] }));
    } finally {
      setLoadingComments(prev => ({ ...prev, [moduleId]: false }));
    }
  };

  const fetchCommentsWithVotes = async (moduleId: string, accessCode?: string) => {
    try {
      setLoadingComments(prev => ({ ...prev, [moduleId]: true }));
      
      // First, get the comments from the text module
      const commentsResponse = await apiService.getPublicModuleResponses(id || '', moduleId, accessCode);
      
      if (!Array.isArray(commentsResponse.data)) {
        setRealComments(prev => ({ ...prev, [moduleId]: [] }));
        return;
      }

      // Process comments
      const processedComments = commentsResponse.data.map((item: any, index: number) => {
        let text = '';
        if (typeof item === 'string') {
          text = item;
        } else if (typeof item === 'object' && item !== null) {
          if ('value' in item) {
            text = String(item.value);
          } else if ('text' in item) {
            text = String(item.text);
          }
        }
        
        const commentId = item.id || index;
        return {
          id: commentId,
          text: text,
          votes: 0, // Will be updated with real votes
          timestamp: item.created_at || new Date().toISOString(),
          voteStats: null // Will be updated with vote statistics
        };
      }).filter(comment => comment.text.trim() !== '');

      // Now get vote statistics using the new API
      try {
        const deliberationResponse = await apiService.getPublicDeliberation(id || '', accessCode);
        
        if (deliberationResponse.data && deliberationResponse.data.config.modules) {
          // Find comment voting modules that reference this text module
          const commentVotingModules = deliberationResponse.data.config.modules.filter(
            (module: any) => module.type === 'comment_voting' && module.sourceTextModule === moduleId
          );
          
          for (const votingModule of commentVotingModules) {
            try {
              const statsResponse = await apiService.getCommentVoteStatistics(id || '', votingModule.id, accessCode);
              const voteStats = statsResponse.data || {};
              
              // Update comments with their vote statistics using comment text as key
              processedComments.forEach(comment => {
                if (voteStats[comment.text]) {
                  comment.voteStats = voteStats[comment.text];
                  comment.votes = voteStats[comment.text].total; // Use total votes for backward compatibility
                }
              });
            } catch (error) {
              console.error(`Failed to fetch vote statistics for module ${votingModule.id}:`, error);
            }
          }
        }
      } catch (statsError) {
        console.warn(`Failed to fetch deliberation data for vote statistics:`, statsError);
        // Keep comments without vote statistics
      }
      
      setRealComments(prev => ({ ...prev, [moduleId]: processedComments }));
      console.log(`Fetched ${processedComments.length} real comments with vote counts for module ${moduleId}`);
      
    } catch (err: any) {
      console.error(`Failed to fetch comments for module ${moduleId}:`, err);
      if (err.response?.status === 403) {
        setError('Access denied. Your access code may have expired or be invalid.');
      }
      // Keep empty array as fallback
      setRealComments(prev => ({ ...prev, [moduleId]: [] }));
    } finally {
      setLoadingComments(prev => ({ ...prev, [moduleId]: false }));
    }
  };

  const fetchModuleResponses = async (moduleId: string, accessCode?: string) => {
    try {
      setLoadingModuleResponses(prev => ({ ...prev, [moduleId]: true }));
      
      const response = await apiService.getPublicModuleResponses(id || '', moduleId, accessCode);
      
      if (Array.isArray(response.data)) {
        setModuleResponses(prev => ({ ...prev, [moduleId]: response.data }));
        console.log(`Fetched ${response.data.length} responses for module ${moduleId}`);
      }
    } catch (err: any) {
      console.error(`Failed to fetch responses for module ${moduleId}:`, err);
      if (err.response?.status === 403) {
        setError('Access denied. Your access code may have expired or be invalid.');
      }
      // Keep empty array as fallback
      setModuleResponses(prev => ({ ...prev, [moduleId]: [] }));
    } finally {
      setLoadingModuleResponses(prev => ({ ...prev, [moduleId]: false }));
    }
  };
  
  const handleAccessCodeSubmit = async () => {
    if (!deliberation?.config.space?.accessControl || !accessCodeEntry.trim()) {
      setAccessCodeError('Please enter an access code');
      return;
    }
    
    const isValid = await validateAccessCode(accessCodeEntry.trim());
      
    if (isValid) {
      setAccessCode(accessCodeEntry.trim());
          setAccessGranted(true);
          setShowAccessDialog(false);
      setAccessCodeError('');
      await fetchResponseData();
        }
  };

  const handleAccessCodeChange = (value: string) => {
    setAccessCodeEntry(value);
    setAccessCodeError(''); // Clear error when user types
  };

  const handleAccessDialogClose = () => {
          setShowAccessDialog(false);
    setAccessCodeEntry('');
    setAccessCodeError('');
  };

  const handleRetryAccess = () => {
    setError('');
    setAccessGranted(false);
    setAccessCode('');
    setShowAccessDialog(true);
  };
  
  useEffect(() => {
    if (id) {
      fetchDeliberation();
    }
  }, [id]);

  // Fetch data for all space modules when access is granted
  useEffect(() => {
    if (accessGranted && deliberation?.config.space?.enabled) {
      const spaceModules = deliberation.config.space.modules?.filter(m => m.enabled);
      
      spaceModules?.forEach(module => {
        if (module.type === 'comments') {
          const sourceTextModuleId = module.config?.sourceTextModuleId;
          if (sourceTextModuleId && !realComments[sourceTextModuleId] && !loadingComments[sourceTextModuleId]) {
            console.log(`Initial fetch of comments for module ${sourceTextModuleId}`);
            fetchCommentsWithVotes(sourceTextModuleId, accessCode || undefined);
          }
        } else if (module.type === 'opinion_distribution') {
          const sourceModuleId = module.config?.sourceLikertModuleId || module.config?.sourceSelectModuleId;
          if (sourceModuleId && !moduleResponses[sourceModuleId] && !loadingModuleResponses[sourceModuleId]) {
            console.log(`Initial fetch of responses for opinion distribution module ${sourceModuleId}`);
            fetchModuleResponses(sourceModuleId, accessCode || undefined);
          }
        }
      });
    }
  }, [accessGranted, deliberation, accessCode]);
  
  const renderResponseStatusModule = (module: SpaceModule) => {
    if (!responseData) return null;
    
    return (
      <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flex: 1, overflow: 'auto' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <TrendingUpIcon color="primary" sx={{ mr: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {module.title}
            </Typography>
          </Box>
          
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h3" color="primary" sx={{ fontWeight: 700 }}>
                  {responseData.total_responses}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Responses
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h3" color="secondary" sx={{ fontWeight: 700 }}>
                  {deliberation?.status === 'active' ? 'Live' : 'Completed'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Status
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    );
  };
  
  const renderOpinionDistributionModule = (module: SpaceModule) => {
    const sourceModuleId = module.config?.sourceLikertModuleId || module.config?.sourceSelectModuleId;
    
    if (!sourceModuleId) {
      return (
        <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
          <CardContent sx={{ flex: 1, overflow: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <PieChartIcon color="primary" sx={{ mr: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {module.title}
              </Typography>
            </Box>
            <Alert severity="warning">
              No source module configured for this opinion distribution.
            </Alert>
          </CardContent>
        </Card>
      );
    }

    // Find the source module to determine its type
    const sourceModule = (deliberation?.config as any)?.modules?.find((m: any) => m.id === sourceModuleId);
    const sourceModuleType = sourceModule?.type || 'unknown';

    // Get module-specific data
    const moduleData = moduleResponses[sourceModuleId] || [];
    
    // Process the data based on module type
    let pieData: Array<{name: string, value: number, percentage: number}> = [];
    
    if (moduleData.length > 0) {
      // Count responses for each option
      const counts: Record<string, number> = {};
      
      moduleData.forEach((response: any) => {
        if (sourceModuleType === 'select') {
          // Handle select module responses (can be single value or array for multi-select)
          if (Array.isArray(response)) {
            // Multi-select: count each selected option
            response.forEach((option: string) => {
              const key = String(option);
              counts[key] = (counts[key] || 0) + 1;
            });
          } else {
            // Single select or wrapped value
            let value = response;
            if (typeof response === 'object' && response !== null) {
              value = response.value || response.selected || response;
            }
            if (value !== null && value !== undefined && value !== '') {
              const key = String(value);
              counts[key] = (counts[key] || 0) + 1;
            }
          }
        } else {
          // Handle other module types (likert, etc.)
          let value = response;
          if (typeof response === 'object' && response !== null) {
            value = response.value || response.text || response;
          }
          
          if (value !== null && value !== undefined && value !== '') {
            const key = String(value);
            counts[key] = (counts[key] || 0) + 1;
          }
        }
      });
      
      const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
      
      pieData = Object.entries(counts)
        .map(([key, value]) => ({
          name: key,
          value,
          percentage: total > 0 ? (value / total) * 100 : 0
        }))
        .sort((a, b) => {
          // For Likert scales, sort by numeric value (ascending order)
          if (sourceModuleType === 'likert') {
            const numA = parseInt(a.name);
            const numB = parseInt(b.name);
            if (!isNaN(numA) && !isNaN(numB)) {
              return numA - numB;
            }
          }
          // For other types, sort by count descending
          return b.value - a.value;
        });
    } else {
      // Show loading or no data state
      return (
        <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
          <CardContent sx={{ flex: 1, overflow: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <PieChartIcon color="primary" sx={{ mr: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {module.title}
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              {loadingModuleResponses[sourceModuleId] ? 
                'Loading opinion data...' : 
                'No responses available yet. Check back as participants submit their responses.'
              }
            </Typography>
          </CardContent>
        </Card>
      );
    }
    
    // Check if percentage display is enabled
    const showPercentages = module.config?.showPercentages !== false;
    
    // Function to format Y-axis values as percentages
    const formatYAxisTick = (value: number) => {
      if (!showPercentages) return value.toString();
      
      const total = pieData.reduce((sum, item) => sum + item.value, 0);
      if (total === 0) return '0%';
      return `${Math.round((value / total) * 100)}%`;
    };

    // Function to format tooltip values
    const formatTooltipValue = (value: number, name: string): [string, string] => {
      const total = pieData.reduce((sum, item) => sum + item.value, 0);
      if (showPercentages && total > 0) {
        const percentage = Math.round((value / total) * 100);
        return [`${value} responses (${percentage}%)`, 'Count'];
      }
      return [`${value} responses`, 'Count'];
    };
    
    return (
      <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flex: 1, overflow: 'auto' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <PieChartIcon color="primary" sx={{ mr: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {module.title}
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Source: {sourceModuleId}
          </Typography>
          
          {module.config?.chartType === 'bar' ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={pieData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="name" 
                  tickFormatter={(value) => {
                    // For Likert scales, show meaningful labels for min/max values
                    if (sourceModuleType === 'likert' && sourceModule) {
                      const numValue = parseInt(value);
                      if (numValue === 1 && sourceModule.minLabel) {
                        return `1 (${sourceModule.minLabel.replace(/<[^>]*>/g, '')})`;
                      }
                      if (numValue === sourceModule.steps && sourceModule.maxLabel) {
                        return `${sourceModule.steps} (${sourceModule.maxLabel.replace(/<[^>]*>/g, '')})`;
                      }
                    }
                    return value;
                  }}
                />
                <YAxis tickFormatter={formatYAxisTick} />
                <RechartsTooltip formatter={formatTooltipValue} />
                <Bar dataKey="value">
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percentage }) => `${name}: ${percentage.toFixed(1)}%`}
                  outerRadius={80}
                  innerRadius={module.config?.chartType === 'doughnut' ? 40 : 0}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    );
  };
  
  const renderResponseTimelineModule = (module: SpaceModule) => {
    if (!responseData || !responseData.response_timeline) return null;
    
    return (
      <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flex: 1, overflow: 'auto' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <TimelineIcon color="primary" sx={{ mr: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {module.title}
            </Typography>
          </Box>
          
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={responseData.response_timeline}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <RechartsTooltip />
              <Area
                type="monotone"
                dataKey="count"
                stroke={theme.palette.primary.main}
                fill={alpha(theme.palette.primary.main, 0.3)}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    );
  };

  const renderAiSummaryModule = (module: SpaceModule) => {
    const moduleId = module.id;
    
    const handleGenerateSummary = async () => {
      setLoadingAiSummary(prev => ({ ...prev, [moduleId]: true }));
      setAiSummaryErrors(prev => ({ ...prev, [moduleId]: null }));
      
      try {
        // Use custom system prompt if available, otherwise use module config or default
        const systemPrompt = customSystemPrompts[moduleId] || module.config?.aiSummarySystemPrompt || DEFAULT_AI_SUMMARY_PROMPT;
        
        const response = await fetch(`/api/deliberations/${id}/generate-ai-summary`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            spaceModuleId: moduleId,
            model: module.config?.aiSummaryModel || 'gpt-4',
            systemPrompt: systemPrompt,
          })
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ detail: 'Failed to generate AI summary' }));
          throw new Error(errorData.detail || 'Failed to generate AI summary');
        }

        const data = await response.json();
        setAiSummary(prev => ({ ...prev, [moduleId]: data.summary }));
      } catch (error) {
        console.error('Error generating AI summary:', error);
        setAiSummaryErrors(prev => ({ ...prev, [moduleId]: error instanceof Error ? error.message : 'Failed to generate AI summary' }));
      } finally {
        setLoadingAiSummary(prev => ({ ...prev, [moduleId]: false }));
      }
    };

    const handleEditSystemPrompt = () => {
      const currentPrompt = customSystemPrompts[moduleId] || module.config?.aiSummarySystemPrompt || DEFAULT_AI_SUMMARY_PROMPT;
      setEditingSystemPrompt({ moduleId, prompt: currentPrompt });
    };

    const handleSaveSystemPrompt = () => {
      if (editingSystemPrompt) {
        setCustomSystemPrompts(prev => ({ 
          ...prev, 
          [editingSystemPrompt.moduleId]: editingSystemPrompt.prompt 
        }));
        setEditingSystemPrompt(null);
      }
    };

    const handleResetSystemPrompt = () => {
      setCustomSystemPrompts(prev => {
        const newPrompts = { ...prev };
        delete newPrompts[moduleId];
        return newPrompts;
      });
    };

    return (
      <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flex: 1, overflow: 'auto' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <AssessmentIcon color="primary" sx={{ mr: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {module.title}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              {module.config?.allowSystemPromptEdit && (
                <>
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={handleEditSystemPrompt}
                  >
                    Edit Prompt
                  </Button>
                  {customSystemPrompts[moduleId] && (
                    <Tooltip title="Reset to default prompt">
                      <IconButton
                        size="small"
                        onClick={handleResetSystemPrompt}
                        color="primary"
                      >
                        <RefreshIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </>
              )}
              <Button
                variant="contained"
                size="small"
                onClick={handleGenerateSummary}
                disabled={loadingAiSummary[moduleId]}
                startIcon={loadingAiSummary[moduleId] ? <CircularProgress size={16} /> : undefined}
              >
                {loadingAiSummary[moduleId] ? 'Generating...' : aiSummary[moduleId] ? 'Regenerate' : 'Generate'}
              </Button>
            </Box>
          </Box>

          {customSystemPrompts[moduleId] && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Using a custom system prompt for this summary generation.
            </Alert>
          )}

          {aiSummaryErrors[moduleId] && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setAiSummaryErrors(prev => ({ ...prev, [moduleId]: null }))}>
              {aiSummaryErrors[moduleId]}
            </Alert>
          )}

          {aiSummary[moduleId] ? (
            <Paper 
              variant="outlined" 
              sx={{ 
                p: 3, 
                bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(144, 202, 249, 0.08)' : 'rgba(25, 118, 210, 0.08)',
                borderColor: 'primary.main',
                maxHeight: 600,
                overflowY: 'auto',
                '& h3': {
                  mt: 2,
                  mb: 1,
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  color: 'primary.main'
                },
                '& p': {
                  mb: 1.5,
                  lineHeight: 1.7
                },
                '& ul': {
                  mb: 1.5,
                  pl: 3
                },
                '& li': {
                  mb: 0.5
                },
                '& strong': {
                  fontWeight: 600,
                  color: 'text.primary'
                },
                '& blockquote': {
                  borderLeft: '4px solid',
                  borderColor: 'primary.light',
                  pl: 2,
                  py: 1,
                  my: 1.5,
                  ml: 0,
                  mr: 0,
                  fontStyle: 'italic',
                  bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                  color: 'text.secondary'
                }
              }}
            >
              <Box 
                sx={{ lineHeight: 1.7 }}
                dangerouslySetInnerHTML={{ __html: aiSummary[moduleId] }}
              />
            </Paper>
          ) : (
            <Box sx={{ 
              p: 4, 
              textAlign: 'center',
              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.1),
              borderRadius: 1
            }}>
              <Typography variant="body1" color="text.secondary">
                Click "Generate" to create AI-powered insights about this deliberation.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                The generated content will analyze participant responses, comments, opinion distributions, and engagement metrics.
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    );
  };

  const renderPureDisplayModule = (module: SpaceModule) => {
    const content = module.config?.content || '';
    const variant = module.config?.variant || 'default';
    
    // Process module references in the content
    // Note: For space modules, we don't have moduleValues available like in participate mode
    // This is a pure display, so references won't be resolved unless we fetch participant data
    const processedContent = processModuleReferences(content, {}, module.id);
    
    // Get fixed height based on module config
    const height = module.config?.height || 'medium';
    const heightMap = {
      small: '300px',
      medium: '400px',
      large: '600px'
    };
    const fixedHeight = heightMap[height as keyof typeof heightMap] || heightMap.medium;
    
    return (
      <Card elevation={2} sx={{ height: fixedHeight, display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, flexShrink: 0 }}>
            <MessageIcon color="primary" sx={{ mr: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {module.title}
            </Typography>
          </Box>
          
          <Box sx={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
            <Paper
              elevation={0}
              sx={{
                p: 3,
                borderRadius: 2,
                fontSize: '1rem',
                lineHeight: 1.6,
                fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
                ...(variant === 'info' && {
                  backgroundColor: alpha(theme.palette.info.light, 0.1),
                  borderLeft: `4px solid ${theme.palette.info.main}`,
                }),
                ...(variant === 'warning' && {
                  backgroundColor: alpha(theme.palette.warning.light, 0.1),
                  borderLeft: `4px solid ${theme.palette.warning.main}`,
                }),
                ...(variant === 'success' && {
                  backgroundColor: alpha(theme.palette.success.light, 0.1),
                  borderLeft: `4px solid ${theme.palette.success.main}`,
                }),
                ...(variant === 'default' && {
                  bgcolor: 'transparent',
                  p: 0
                })
              }}
            >
              <div 
                dangerouslySetInnerHTML={{ __html: processedContent }}
              />
            </Paper>
          </Box>
        </CardContent>
      </Card>
    );
  };

  const renderCommentsModule = (module: SpaceModule) => {
    const sourceTextModuleId = module.config?.sourceTextModuleId;
    const moduleId = module.id;
    
    if (!sourceTextModuleId) {
      return (
        <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
          <CardContent sx={{ flex: 1, overflow: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <CommentIcon color="primary" sx={{ mr: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {module.title}
              </Typography>
            </Box>
            <Alert severity="warning">
              No source text module configured for this comments module.
            </Alert>
          </CardContent>
        </Card>
      );
    }

    // Comments are fetched via useEffect when access is granted

    // Use real comments if available, otherwise show loading or empty state
    const commentsToUse = realComments[sourceTextModuleId] || [];
    
    // Apply sorting based on module configuration
    const sortBy = module.config?.sortBy || 'votes';
    const maxComments = module.config?.maxComments || 10;

    let sortedComments = [...commentsToUse];
    if (sortBy === 'votes' || sortBy === 'votes_desc') {
      // Sort by total votes (highest to lowest) - backwards compatible with 'votes'
      sortedComments.sort((a, b) => {
        const aTotal = a.voteStats?.total || a.votes || 0;
        const bTotal = b.voteStats?.total || b.votes || 0;
        return bTotal - aTotal;
      });
    } else if (sortBy === 'votes_asc') {
      // Sort by total votes (lowest to highest)
      sortedComments.sort((a, b) => {
        const aTotal = a.voteStats?.total || a.votes || 0;
        const bTotal = b.voteStats?.total || b.votes || 0;
        return aTotal - bTotal;
      });
    } else if (sortBy === 'score_desc') {
      // Sort by score (highest to lowest)
      sortedComments.sort((a, b) => {
        const aScore = a.voteStats?.score || 0;
        const bScore = b.voteStats?.score || 0;
        return bScore - aScore;
      });
    } else if (sortBy === 'score_asc') {
      // Sort by score (lowest to highest)
      sortedComments.sort((a, b) => {
        const aScore = a.voteStats?.score || 0;
        const bScore = b.voteStats?.score || 0;
        return aScore - bScore;
      });
    } else if (sortBy === 'time') {
      sortedComments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } else if (sortBy === 'random') {
      sortedComments.sort(() => Math.random() - 0.5);
    }

    const displayedComments = sortedComments.slice(0, maxComments);

    const handleSummarize = async () => {
      if (commentsToUse.length === 0) {
        setSummaryErrors(prev => ({ ...prev, [moduleId]: 'No comments available to summarize.' }));
        return;
      }

      setLoadingSummary(prev => ({ ...prev, [moduleId]: true }));
      setSummaryErrors(prev => ({ ...prev, [moduleId]: null }));
      
      try {
        const response = await fetch(`/api/deliberations/${id}/summarize-comments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            spaceModuleId: moduleId,
            moduleId: sourceTextModuleId,
            comments: commentsToUse,
            model: module.config?.summarizationModel || 'gpt-4',
            systemPrompt: module.config?.summarizationSystemPrompt || DEFAULT_COMMENT_SUMMARY_PROMPT,
            includeVoteStats: module.config?.includeVoteStatsInSummary !== false
          })
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ detail: 'Failed to generate summary' }));
          throw new Error(errorData.detail || 'Failed to generate summary');
        }

        const data = await response.json();
        setSummaries(prev => ({ ...prev, [moduleId]: data.summary }));
        setShowSummary(prev => ({ ...prev, [moduleId]: true }));
      } catch (error) {
        console.error('Error generating summary:', error);
        setSummaryErrors(prev => ({ ...prev, [moduleId]: error instanceof Error ? error.message : 'Failed to generate summary' }));
      } finally {
        setLoadingSummary(prev => ({ ...prev, [moduleId]: false }));
      }
    };

    return (
      <Card elevation={2} sx={{ ...getModuleHeightStyle(module), display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <CommentIcon color="primary" sx={{ mr: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {module.title}
              </Typography>
            </Box>
            {module.config?.enableSummarization && commentsToUse.length > 0 && (
              <Button
                variant="outlined"
                size="small"
                onClick={handleSummarize}
                disabled={loadingSummary[moduleId]}
                startIcon={loadingSummary[moduleId] ? <CircularProgress size={16} /> : undefined}
              >
                {loadingSummary[moduleId] ? 'Summarizing...' : showSummary[moduleId] ? 'Regenerate Summary' : 'Summarize'}
              </Button>
            )}
          </Box>

          {summaryErrors[moduleId] && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setSummaryErrors(prev => ({ ...prev, [moduleId]: null }))}>
              {summaryErrors[moduleId]}
            </Alert>
          )}

          {showSummary[moduleId] && summaries[moduleId] && (
            <Paper 
              variant="outlined" 
              sx={{ 
                p: 2, 
                mb: 2, 
                bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(144, 202, 249, 0.08)' : 'rgba(25, 118, 210, 0.08)',
                borderColor: 'primary.main',
                '& h3': {
                  mt: 2,
                  mb: 1,
                  fontSize: '1rem',
                  fontWeight: 600,
                  color: 'primary.main'
                },
                '& p': {
                  mb: 1.5,
                  lineHeight: 1.7
                },
                '& ul': {
                  mb: 1.5,
                  pl: 3
                },
                '& li': {
                  mb: 0.5
                },
                '& strong': {
                  fontWeight: 600,
                  color: 'text.primary'
                },
                '& blockquote': {
                  borderLeft: '4px solid',
                  borderColor: 'primary.light',
                  pl: 2,
                  py: 1,
                  my: 1.5,
                  ml: 0,
                  mr: 0,
                  fontStyle: 'italic',
                  bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                  color: 'text.secondary'
                }
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 600 }}>
                  AI Summary
                </Typography>
                <IconButton 
                  size="small" 
                  onClick={() => setShowSummary(prev => ({ ...prev, [moduleId]: false }))}
                  sx={{ mt: -0.5, mr: -0.5 }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
              <Box 
                sx={{ lineHeight: 1.7 }}
                dangerouslySetInnerHTML={{ __html: summaries[moduleId] }}
              />
            </Paper>
          )}
          
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {(sortBy === 'votes' || sortBy === 'votes_desc') && 'Sorted by most votes'}
            {sortBy === 'votes_asc' && 'Sorted by least votes'}
            {sortBy === 'score_desc' && 'Sorted by highest score'}
            {sortBy === 'score_asc' && 'Sorted by lowest score'}
            {sortBy === 'time' && 'Sorted by most recent'}
            {sortBy === 'random' && 'Random order'}
            {' • '}
            {loadingComments[sourceTextModuleId] 
              ? 'Loading comments...'
              : `Showing ${displayedComments.length} of ${commentsToUse.length} comments`
            }
            {commentsToUse.length > 0 && ' • Real comments'}
          </Typography>
          
          <Box sx={{ maxHeight: 400, overflow: 'auto' }}>
            {loadingComments[sourceTextModuleId] ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                Loading comments...
              </Typography>
            ) : displayedComments.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                No comments available yet. Check back later as participants submit their responses.
              </Typography>
            ) : (
              displayedComments.map((comment) => (
                <Paper key={comment.id} variant="outlined" sx={{ p: 2, mb: 2 }}>
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    {comment.text}
                  </Typography>
                  
                  {/* Display vote statistics if configured and available */}
                  {module.config?.displayVoteStats && module.config.displayVoteStats.length > 0 && comment.voteStats && (
                    <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {module.config.displayVoteStats.map((statType: string) => {
                        let label = '';
                        let value: string | number = '';
                        let color: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' = 'default';
                        
                        switch (statType) {
                          case 'approve':
                            label = 'Approve';
                            value = comment.voteStats.approve;
                            color = 'success';
                            break;
                          case 'disapprove':
                            label = 'Disapprove';
                            value = comment.voteStats.disapprove;
                            color = 'error';
                            break;
                          case 'pass':
                            label = 'Pass';
                            value = comment.voteStats.pass;
                            color = 'default';
                            break;
                          case 'total':
                            label = 'Total';
                            value = comment.voteStats.total;
                            color = 'primary';
                            break;
                          case 'approval_rate':
                            label = 'Approval Rate';
                            value = `${Math.round(comment.voteStats.approval_rate * 100)}%`;
                            color = comment.voteStats.approval_rate > 0.5 ? 'success' : 'warning';
                            break;
                          case 'score':
                            label = 'Score';
                            value = comment.voteStats.score > 0 ? `+${comment.voteStats.score}` : `${comment.voteStats.score}`;
                            color = comment.voteStats.score > 0 ? 'success' : comment.voteStats.score < 0 ? 'error' : 'default';
                            break;
                          default:
                            return null;
                        }
                        
                        return (
                          <Chip
                            key={statType}
                            label={`${label}: ${value}`}
                            size="small"
                            color={color}
                            variant="outlined"
                          />
                        );
                      })}
                    </Box>
                  )}
                  
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', mt: 1 }}>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(comment.timestamp).toLocaleDateString()}
                    </Typography>
                  </Box>
                </Paper>
              ))
            )}
          </Box>
        </CardContent>
      </Card>
    );
  };
  
  const renderModule = (module: SpaceModule) => {
    if (!module.enabled) return null;
    
    switch (module.type) {
      case 'pure_display':
        return renderPureDisplayModule(module);
      case 'ai_summary':
        return renderAiSummaryModule(module);
      case 'response_status':
        return renderResponseStatusModule(module);
      case 'opinion_distribution':
        return renderOpinionDistributionModule(module);
      case 'response_timeline':
        return renderResponseTimelineModule(module);
      case 'comments':
        return renderCommentsModule(module);
      default:
        return null;
    }
  };
  
  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }
  
  // Error and access handling is moved to after the access dialog section
  
  if (!accessGranted) {
    return (
      <>
        <Container maxWidth="sm" sx={{ py: 4 }}>
          <Paper elevation={3} sx={{ p: 4, textAlign: 'center' }}>
            <LockIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h5" sx={{ mb: 2 }}>
              Access Required
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
              This deliberation space requires access credentials to view.
            </Typography>
            <Button
              variant="contained"
              onClick={() => setShowAccessDialog(true)}
              startIcon={<LockIcon />}
            >
              Enter Access Code
            </Button>
          </Paper>
        </Container>
        
        <Dialog open={showAccessDialog} onClose={handleAccessDialogClose}>
          <DialogTitle>Enter Access Code</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              margin="dense"
              label="Access Code"
              type="text"
              fullWidth
              variant="outlined"
              value={accessCodeEntry}
              onChange={e => handleAccessCodeChange(e.target.value)}
              error={!!accessCodeError}
              helperText={accessCodeError}
              disabled={validatingAccess}
            />
            {validatingAccess && (
              <LinearProgress sx={{ mt: 2 }} />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleAccessDialogClose} disabled={validatingAccess}>Cancel</Button>
            <Button onClick={handleAccessCodeSubmit} variant="contained" disabled={validatingAccess}>
              Submit
            </Button>
          </DialogActions>
        </Dialog>
      </>
    );
  }
  
  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
        <Button variant="outlined" onClick={() => navigate('/')}>
          Go to Home
        </Button>
        {error.includes('Access denied') && (
          <Button variant="contained" onClick={handleRetryAccess} sx={{ ml: 1 }}>
            Retry Access
          </Button>
        )}
      </Container>
    );
  }
  
  if (!deliberation || !deliberation.config.space?.enabled) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="info" sx={{ mb: 3 }}>
          Space is not available for this deliberation.
        </Alert>
        <Button variant="outlined" onClick={() => navigate('/')}>
          Go to Home
        </Button>
      </Container>
    );
  }
  
  const spaceConfig = deliberation.config.space;
  // Sort modules by order
  const sortedModules = spaceConfig.modules.sort((a, b) => a.order - b.order);
  
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {/* Header */}
      <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', mb: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
              {spaceConfig.title}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
              {spaceConfig.description}
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              {deliberation.title}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {deliberation.description}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Refresh Data">
              <IconButton onClick={fetchResponseData}>
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Share Space">
              <IconButton onClick={() => navigator.clipboard.writeText(window.location.href)}>
                <ShareIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Chip
            icon={deliberation.status === 'active' ? <CheckCircleIcon /> : <ScheduleIcon />}
            label={deliberation.status.charAt(0).toUpperCase() + deliberation.status.slice(1)}
            color={deliberation.status === 'active' ? 'success' : 'default'}
            variant="outlined"
          />
          <Chip
            icon={
              spaceConfig.accessControl.type === 'public' ? <PublicIcon /> :
              spaceConfig.accessControl.type === 'group_code' ? <GroupIcon /> :
              <PersonIcon />
            }
            label={
              spaceConfig.accessControl.type === 'public' ? 'Public' :
              spaceConfig.accessControl.type === 'group_code' ? 'Group Access' :
              'Individual Access'
            }
            variant="outlined"
          />
          {lastUpdated && (
            <Typography variant="caption" color="text.secondary">
              Last updated: {lastUpdated.toLocaleTimeString()}
            </Typography>
          )}
        </Box>
      </Paper>
      
      {/* Modules */}
      <Grid container spacing={3}>
        {sortedModules.map((module) => {
          // Determine grid sizing based on module width config
          const isFullWidth = module.config?.width === 'full';
          const gridProps = isFullWidth 
            ? { xs: 12 } 
            : { xs: 12, md: 6, lg: 6 };
          
          return (
            <Grid item {...gridProps} key={module.id}>
              {renderModule(module)}
            </Grid>
          );
        })}
      </Grid>
      
      {sortedModules.length === 0 && (
        <Paper elevation={1} sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" color="text.secondary">
            No modules configured for this space
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Contact the administrator to configure space modules.
          </Typography>
        </Paper>
      )}

      {/* System Prompt Editor Dialog */}
      <Dialog
        open={!!editingSystemPrompt}
        onClose={() => setEditingSystemPrompt(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Edit System Prompt
          <IconButton
            aria-label="close"
            onClick={() => setEditingSystemPrompt(null)}
            sx={{
              position: 'absolute',
              right: 8,
              top: 8,
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Customize the system prompt to control how the AI summary is generated. This will only affect the next generation and won't be saved permanently.
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={15}
            value={editingSystemPrompt?.prompt || ''}
            onChange={(e) => setEditingSystemPrompt(prev => 
              prev ? { ...prev, prompt: e.target.value } : null
            )}
            placeholder="Enter your custom system prompt..."
            variant="outlined"
            sx={{
              '& .MuiInputBase-root': {
                fontFamily: 'monospace',
                fontSize: '0.875rem',
              }
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingSystemPrompt(null)}>
            Cancel
          </Button>
          <Button 
            onClick={() => {
              if (editingSystemPrompt) {
                setCustomSystemPrompts(prev => ({ 
                  ...prev, 
                  [editingSystemPrompt.moduleId]: editingSystemPrompt.prompt 
                }));
                setEditingSystemPrompt(null);
              }
            }}
            variant="contained"
            disabled={!editingSystemPrompt?.prompt.trim()}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Space; 