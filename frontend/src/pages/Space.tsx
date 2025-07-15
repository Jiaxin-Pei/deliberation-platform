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

interface Deliberation {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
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

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#9370DB', '#FF6B6B'];

const Space: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const { isAuthenticated } = useAuth();
  
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [responseData, setResponseData] = useState<ResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessGranted, setAccessGranted] = useState(false);
  const [accessCodeEntry, setAccessCodeEntry] = useState('');
  const [accessCodeError, setAccessCodeError] = useState('');
  const [showAccessDialog, setShowAccessDialog] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [realComments, setRealComments] = useState<Record<string, any[]>>({});
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});
  const [moduleResponses, setModuleResponses] = useState<Record<string, any[]>>({});
  const [loadingModuleResponses, setLoadingModuleResponses] = useState<Record<string, boolean>>({});
  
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
              fetchCommentsWithVotes(sourceTextModuleId, accessCodeEntry || undefined);
            }
          } else if (module.type === 'opinion_distribution') {
            const sourceModuleId = module.config?.sourceLikertModuleId || module.config?.sourceSelectModuleId;
            if (sourceModuleId) {
              fetchModuleResponses(sourceModuleId, accessCodeEntry || undefined);
            }
          }
        });
      }, 30000);
      setRefreshInterval(interval);
      
      return () => {
        if (interval) clearInterval(interval);
      };
    }
  }, [accessGranted, deliberation]);
  
  const fetchDeliberation = async () => {
    try {
      const response = await apiService.getPublicDeliberation(id || '');
      const deliberationData = response.data;
      setDeliberation(deliberationData);
      
      // Check if space is enabled
      if (!deliberationData.config.space?.enabled) {
        setError('Space is not enabled for this deliberation');
        return;
      }
      
      // Check access control
      const spaceAccessControl = deliberationData.config.space.accessControl;
      if (spaceAccessControl.type === 'public') {
        setAccessGranted(true);
        fetchResponseData();
      } else {
        setShowAccessDialog(true);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load deliberation');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchResponseData = async () => {
    try {
      // Fetch response statistics
      const response = await apiService.getDeliberationStats(id || '');
      setResponseData(response.data);
      setLastUpdated(new Date());
    } catch (err: any) {
      console.error('Failed to fetch response data:', err);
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
    } catch (err) {
      console.error(`Failed to fetch comments for module ${moduleId}:`, err);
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

      // Process comments and create a map for vote aggregation
      const commentMap = new Map<string, any>();
      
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
        const comment = {
          id: commentId,
          text: text,
          votes: 0, // Will be updated with real votes
          timestamp: item.created_at || new Date().toISOString(),
        };
        
        commentMap.set(commentId.toString(), comment);
        return comment;
      }).filter(comment => comment.text.trim() !== '');

      // Now get all responses to aggregate votes
      try {
        const statsResponse = await apiService.getDeliberationStats(id || '');
        const deliberationResponse = await apiService.getPublicDeliberation(id || '');
        
        if (deliberationResponse.data && deliberationResponse.data.config.modules) {
          const modules = deliberationResponse.data.config.modules;
          
          // Find comment voting modules that reference this text module
          const commentVotingModules = modules.filter((module: any) => 
            module.type === 'comment_voting' && module.sourceTextModule === moduleId
          );
          
          if (commentVotingModules.length > 0) {
            // For each comment voting module, get the responses and aggregate votes
            const votingModuleId = commentVotingModules[0].id; // Use first voting module
            
            try {
              const votingResponse = await apiService.getPublicModuleResponses(id || '', votingModuleId, accessCode);
              
              if (Array.isArray(votingResponse.data)) {
                // Debug the voting data structure
                console.log('Voting response data structure:', votingResponse.data);
                
                // Aggregate votes from all responses
                const voteAggregation = new Map<string, { approve: number, disapprove: number, pass: number, total: number }>();
                
                votingResponse.data.forEach((response: any, responseIndex: number) => {
                  console.log(`Processing voting response ${responseIndex}:`, response);
                  
                  if (response && typeof response === 'object') {
                    // Each response contains vote data for multiple comments
                    Object.entries(response).forEach(([commentId, voteData]: [string, any]) => {
                      if (commentId.startsWith('_')) return; // Skip metadata
                      
                      console.log(`Found vote for comment ${commentId}:`, voteData);
                      
                      if (voteData && typeof voteData === 'object' && voteData.type) {
                        const currentVotes = voteAggregation.get(commentId) || { approve: 0, disapprove: 0, pass: 0, total: 0 };
                        
                        if (voteData.type === 'approve') {
                          currentVotes.approve += 1;
                        } else if (voteData.type === 'disapprove') {
                          currentVotes.disapprove += 1;
                        } else if (voteData.type === 'pass') {
                          currentVotes.pass += 1;
                        }
                        currentVotes.total += 1;
                        
                        voteAggregation.set(commentId, currentVotes);
                      }
                    });
                  }
                });
                
                console.log('Vote aggregation map:', Array.from(voteAggregation.entries()));
                console.log('Available comment IDs:', processedComments.map(c => c.id));
                
                // Update comments with aggregated vote counts (using total votes for now)
                processedComments.forEach(comment => {
                  const voteData = voteAggregation.get(comment.id.toString());
                  if (voteData) {
                    comment.votes = voteData.total; // Use total votes
                    console.log(`Updated comment ${comment.id} with ${voteData.total} total votes (${voteData.approve} approve, ${voteData.disapprove} disapprove, ${voteData.pass} pass)`);
                  } else {
                    comment.votes = 0;
                    console.log(`No votes found for comment ${comment.id}`);
                  }
                });
                
                console.log(`Aggregated votes for ${processedComments.length} comments from ${votingResponse.data.length} voting responses`);
              }
            } catch (votingError) {
              console.warn(`Failed to fetch voting data for module ${votingModuleId}:`, votingError);
              // Keep comments with zero votes
            }
          }
        }
      } catch (statsError) {
        console.warn(`Failed to fetch deliberation data for vote aggregation:`, statsError);
        // Keep comments with zero votes
      }
      
      setRealComments(prev => ({ ...prev, [moduleId]: processedComments }));
      console.log(`Fetched ${processedComments.length} real comments with vote counts for module ${moduleId}`);
      
    } catch (err) {
      console.error(`Failed to fetch comments for module ${moduleId}:`, err);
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
    } catch (err) {
      console.error(`Failed to fetch responses for module ${moduleId}:`, err);
      // Keep empty array as fallback
      setModuleResponses(prev => ({ ...prev, [moduleId]: [] }));
    } finally {
      setLoadingModuleResponses(prev => ({ ...prev, [moduleId]: false }));
    }
  };
  
  const handleAccessCodeSubmit = async () => {
    if (!deliberation?.config.space?.accessControl) return;
    
    try {
      setAccessCodeError('');
      const accessControl = deliberation.config.space.accessControl;
      
      if (accessControl.type === 'group_code') {
        const validCodes = accessControl.groups.map(group => group.code);
        if (validCodes.includes(accessCodeEntry)) {
          setAccessGranted(true);
          setShowAccessDialog(false);
          fetchResponseData();
        } else {
          setAccessCodeError('Invalid access code');
        }
      } else if (accessControl.type === 'individual_participation_code') {
        // For individual codes, we'd need to validate against the backend
        // For now, we'll accept any non-empty code
        if (accessCodeEntry.trim()) {
          setAccessGranted(true);
          setShowAccessDialog(false);
          fetchResponseData();
        } else {
          setAccessCodeError('Please enter a valid participation code');
        }
      }
    } catch (err: any) {
      setAccessCodeError(err.message || 'Failed to validate access code');
    }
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
            fetchCommentsWithVotes(sourceTextModuleId, accessCodeEntry || undefined);
          }
        } else if (module.type === 'opinion_distribution') {
          const sourceModuleId = module.config?.sourceLikertModuleId || module.config?.sourceSelectModuleId;
          if (sourceModuleId && !moduleResponses[sourceModuleId] && !loadingModuleResponses[sourceModuleId]) {
            console.log(`Initial fetch of responses for opinion distribution module ${sourceModuleId}`);
            fetchModuleResponses(sourceModuleId, accessCodeEntry || undefined);
          }
        }
      });
    }
  }, [accessGranted, deliberation]);
  
  const renderResponseStatusModule = (module: SpaceModule) => {
    if (!responseData) return null;
    
    return (
      <Card elevation={2} sx={{ height: '100%' }}>
        <CardContent>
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
        <Card elevation={2} sx={{ height: '100%' }}>
          <CardContent>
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

    // Get module-specific data
    const moduleData = moduleResponses[sourceModuleId] || [];
    
    // Process the data based on module type
    let pieData: Array<{name: string, value: number, percentage: number}> = [];
    
    if (moduleData.length > 0) {
      // Count responses for each option
      const counts: Record<string, number> = {};
      
      moduleData.forEach((response: any) => {
        let value = response;
        if (typeof response === 'object' && response !== null) {
          value = response.value || response.text || response;
        }
        
        const key = String(value);
        counts[key] = (counts[key] || 0) + 1;
      });
      
      const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
      
      pieData = Object.entries(counts).map(([key, value]) => ({
        name: key,
        value,
        percentage: total > 0 ? (value / total) * 100 : 0
      }));
    } else {
      // Show loading or no data state
      return (
        <Card elevation={2} sx={{ height: '100%' }}>
          <CardContent>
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
    
    return (
      <Card elevation={2} sx={{ height: '100%' }}>
        <CardContent>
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
                <XAxis dataKey="name" />
                <YAxis />
                <RechartsTooltip />
                <Bar dataKey="value" fill="#8884d8" />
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
      <Card elevation={2} sx={{ height: '100%' }}>
        <CardContent>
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

  const renderCommentsModule = (module: SpaceModule) => {
    const sourceTextModuleId = module.config?.sourceTextModuleId;
    
    if (!sourceTextModuleId) {
      return (
        <Card elevation={2} sx={{ height: '100%' }}>
          <CardContent>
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
    if (sortBy === 'votes') {
      sortedComments.sort((a, b) => b.votes - a.votes);
    } else if (sortBy === 'time') {
      sortedComments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } else if (sortBy === 'random') {
      sortedComments.sort(() => Math.random() - 0.5);
    }

    const displayedComments = sortedComments.slice(0, maxComments);

    return (
      <Card elevation={2} sx={{ height: '100%' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <CommentIcon color="primary" sx={{ mr: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {module.title}
            </Typography>
          </Box>
          
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {sortBy === 'votes' && 'Sorted by most votes'}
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
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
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
  
  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
        <Button variant="outlined" onClick={() => navigate('/')}>
          Go to Home
        </Button>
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
        
        <Dialog open={showAccessDialog} onClose={() => setShowAccessDialog(false)}>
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
              onChange={(e) => setAccessCodeEntry(e.target.value)}
              error={!!accessCodeError}
              helperText={accessCodeError}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowAccessDialog(false)}>Cancel</Button>
            <Button onClick={handleAccessCodeSubmit} variant="contained">
              Submit
            </Button>
          </DialogActions>
        </Dialog>
      </>
    );
  }
  
  const spaceConfig = deliberation.config.space;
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
        {sortedModules.map((module) => (
          <Grid item xs={12} md={6} lg={6} key={module.id}>
            {renderModule(module)}
          </Grid>
        ))}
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
    </Container>
  );
};

export default Space; 