import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Paper,
  Chip,
  Alert,
  alpha,
  useTheme,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  PieChart as PieChartIcon,
  Timeline as TimelineIcon,
  Comment as CommentIcon,
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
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
  AreaChart,
  Area,
} from 'recharts';
import { SpaceModule, Module } from '../types/modules';
import { apiService } from '../utils/api';

interface SpacePreviewProps {
  spaceConfig: {
    enabled: boolean;
    title: string;
    description: string;
    modules: SpaceModule[];
    accessControl: {
      type: string;
      groups: any[];
    };
  };
  deliberationModules: Module[];
  deliberationTitle: string;
  deliberationStatus?: string;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#9370DB', '#FF6B6B'];

// Mock data for preview
const mockResponseData = {
  total_responses: 47,
  vote_counts: { 'Strongly Agree': 15, 'Agree': 18, 'Neutral': 8, 'Disagree': 4, 'Strongly Disagree': 2 },
  vote_percentages: { 'Strongly Agree': 31.9, 'Agree': 38.3, 'Neutral': 17.0, 'Disagree': 8.5, 'Strongly Disagree': 4.3 },
  response_timeline: [
    { date: 'Day 1', count: 8 },
    { date: 'Day 2', count: 15 },
    { date: 'Day 3', count: 12 },
    { date: 'Day 4', count: 7 },
    { date: 'Day 5', count: 5 },
  ]
};

const mockComments = [
  { text: "This policy would have significant positive impacts on our community.", votes: 12, timestamp: "2023-12-01T10:00:00Z" },
  { text: "I have concerns about the implementation timeline.", votes: 8, timestamp: "2023-12-01T11:30:00Z" },
  { text: "We need more public consultation before proceeding.", votes: 6, timestamp: "2023-12-01T09:45:00Z" },
  { text: "This initiative aligns with our long-term goals.", votes: 9, timestamp: "2023-12-01T12:15:00Z" },
  { text: "What about the budget implications?", votes: 5, timestamp: "2023-12-01T13:00:00Z" },
  { text: "I support this proposal wholeheartedly.", votes: 11, timestamp: "2023-12-01T14:30:00Z" },
  { text: "We should consider alternative approaches.", votes: 7, timestamp: "2023-12-01T15:00:00Z" },
];

const SpacePreview: React.FC<SpacePreviewProps> = ({
  spaceConfig,
  deliberationModules,
  deliberationTitle,
  deliberationStatus = 'active',
}) => {
  const theme = useTheme();
  const [realComments, setRealComments] = useState<Record<string, any[]>>({});
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});

  // Fetch real comments for text modules
  const fetchRealComments = async (moduleId: string) => {
    try {
      setLoadingComments(prev => ({ ...prev, [moduleId]: true }));
      
      // Try to get deliberation ID from URL context
      const pathParts = window.location.pathname.split('/');
      const deliberationId = pathParts.find((part, idx) => 
        pathParts[idx - 1] === 'edit' || pathParts[idx - 1] === 'deliberation'
      );
      
      if (!deliberationId) {
        console.warn('No deliberation ID found in URL for fetching comments');
        return;
      }

      const response = await apiService.getModuleResponses(deliberationId, moduleId);
      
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
            votes: Math.floor(Math.random() * 15) + 1, // Random votes for preview
            timestamp: item.created_at || new Date().toISOString(),
          };
        }).filter(comment => comment.text.trim() !== '');
        
        setRealComments(prev => ({ ...prev, [moduleId]: processedComments }));
      }
    } catch (err) {
      console.error(`Failed to fetch comments for module ${moduleId}:`, err);
      // Keep empty array as fallback
      setRealComments(prev => ({ ...prev, [moduleId]: [] }));
    } finally {
      setLoadingComments(prev => ({ ...prev, [moduleId]: false }));
    }
  };

  // Fetch real comments for all comments modules at the top level
  // This hook must be called before any conditional returns to avoid hook violations
  useEffect(() => {
    // Only fetch if space is enabled
    if (!spaceConfig.enabled) {
      return;
    }
    
    const enabledModules = spaceConfig.modules.filter(m => m.enabled).sort((a, b) => a.order - b.order);
    const commentsModules = enabledModules.filter(m => m.type === 'comments');
    
    commentsModules.forEach(module => {
      const sourceTextModuleId = module.config?.sourceTextModuleId;
      if (sourceTextModuleId && !realComments[sourceTextModuleId] && !loadingComments[sourceTextModuleId]) {
        fetchRealComments(sourceTextModuleId);
      }
    });
  }, [spaceConfig.enabled, spaceConfig.modules, realComments, loadingComments]);

  if (!spaceConfig.enabled) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center', bgcolor: 'grey.50' }}>
        <Typography variant="h6" color="text.secondary">
          Space Preview
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Enable space to see preview
        </Typography>
      </Paper>
    );
  }

  const enabledModules = spaceConfig.modules.filter(m => m.enabled).sort((a, b) => a.order - b.order);

  const renderSpaceModule = (module: SpaceModule) => {
    const getGridSize = () => {
      if (module.config?.width === 'full') return 12;
      return 6; // half width
    };

    const getHeight = () => {
      switch (module.config?.height) {
        case 'small': return 200;
        case 'large': return 400;
        default: return 300;
      }
    };

    switch (module.type) {
      case 'response_status':
        return (
          <Grid item xs={12} md={getGridSize()} key={module.id}>
            <Card elevation={2} sx={{ height: getHeight() }}>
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
                        {mockResponseData.total_responses}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Total Responses
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h3" color="secondary" sx={{ fontWeight: 700 }}>
                        {deliberationStatus === 'active' ? 'Live' : 'Completed'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Status
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>

                {module.config?.showResponseRate && (
                  <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      Response Rate: 78%
                    </Typography>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Grid>
        );

      case 'opinion_distribution':
        const sourceModuleId = module.config?.sourceLikertModuleId || module.config?.sourceSelectModuleId;
        const sourceModule = deliberationModules.find(m => m.id === sourceModuleId);
        
        if (!sourceModule) {
          return (
            <Grid item xs={12} md={getGridSize()} key={module.id}>
              <Card elevation={2} sx={{ height: getHeight() }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <PieChartIcon color="primary" sx={{ mr: 1 }} />
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      {module.title}
                    </Typography>
                  </Box>
                  <Alert severity="warning">
                    No source module selected for this chart
                  </Alert>
                </CardContent>
              </Card>
            </Grid>
          );
        }

        const pieData = Object.entries(mockResponseData.vote_counts).map(([key, value]) => ({
          name: key,
          value,
          percentage: (mockResponseData.vote_percentages as any)[key] || 0
        }));

        return (
          <Grid item xs={12} md={getGridSize()} key={module.id}>
            <Card elevation={2} sx={{ height: getHeight() }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <PieChartIcon color="primary" sx={{ mr: 1 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {module.title}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Source: {sourceModule.title}
                </Typography>
                
                <ResponsiveContainer width="100%" height={getHeight() - 120}>
                  {module.config?.chartType === 'bar' ? (
                    <BarChart data={pieData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <RechartsTooltip />
                      <Bar dataKey="value" fill={theme.palette.primary.main} />
                    </BarChart>
                  ) : (
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={module.config?.showPercentages !== false ? 
                          ({ name, percentage }) => `${name}: ${percentage.toFixed(1)}%` :
                          ({ name }) => name
                        }
                        outerRadius={Math.min((getHeight() - 120) / 3, 80)}
                        innerRadius={module.config?.chartType === 'doughnut' ? Math.min((getHeight() - 120) / 6, 40) : 0}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip />
                    </PieChart>
                  )}
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>
        );

      case 'response_timeline':
        return (
          <Grid item xs={12} md={getGridSize()} key={module.id}>
            <Card elevation={2} sx={{ height: getHeight() }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <TimelineIcon color="primary" sx={{ mr: 1 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {module.title}
                  </Typography>
                </Box>
                
                <ResponsiveContainer width="100%" height={getHeight() - 100}>
                  <AreaChart data={mockResponseData.response_timeline}>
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
          </Grid>
        );

      case 'comments':
        const sourceTextModuleId = module.config?.sourceTextModuleId;
        const sourceTextModule = deliberationModules.find(m => m.id === sourceTextModuleId);
        const maxComments = module.config?.maxComments || 10;
        const sortBy = module.config?.sortBy || 'votes';
        
        if (!sourceTextModule) {
          return (
            <Grid item xs={12} md={getGridSize()} key={module.id}>
              <Card elevation={2} sx={{ height: getHeight() }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <CommentIcon color="primary" sx={{ mr: 1 }} />
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      {module.title}
                    </Typography>
                  </Box>
                  <Alert severity="warning">
                    No source text module selected for comments
                  </Alert>
                </CardContent>
              </Card>
            </Grid>
          );
        }

        // Use real comments if available, otherwise fallback to mock
        const commentsToUse = sourceTextModuleId ? (realComments[sourceTextModuleId] || mockComments) : mockComments;
        
        // Apply sorting to comments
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
          <Grid item xs={12} md={getGridSize()} key={module.id}>
            <Card elevation={2} sx={{ height: getHeight() }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <CommentIcon color="primary" sx={{ mr: 1 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {module.title}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Source: {sourceTextModule.title} • {sortBy === 'votes' ? 'Most voted' : sortBy === 'time' ? 'Most recent' : 'Random order'} • Showing {displayedComments.length} of {commentsToUse.length}
                  {sourceTextModuleId && loadingComments[sourceTextModuleId] && ' • Loading real comments...'}
                  {sourceTextModuleId && realComments[sourceTextModuleId] && ' • Real comments'}
                  {sourceTextModuleId && !realComments[sourceTextModuleId] && !loadingComments[sourceTextModuleId] && ' • Preview mode'}
                </Typography>
                
                <Box sx={{ maxHeight: getHeight() - 120, overflow: 'auto' }}>
                  {displayedComments.map((comment, index) => (
                    <Paper key={comment.id || index} variant="outlined" sx={{ p: 2, mb: 1 }}>
                      <Typography variant="body2" sx={{ mb: 1 }}>
                        {comment.text}
                      </Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Chip 
                          label={`${comment.votes} votes`} 
                          size="small" 
                          color="primary" 
                          variant="outlined" 
                        />
                        <Typography variant="caption" color="text.secondary">
                          {new Date(comment.timestamp).toLocaleDateString()}
                        </Typography>
                      </Box>
                    </Paper>
                  ))}
                  {displayedComments.length === 0 && (
                    <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                      {sourceTextModuleId && loadingComments[sourceTextModuleId] ? 'Loading comments...' : 'No comments available yet'}
                    </Typography>
                  )}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        );

      default:
        return null;
    }
  };

  return (
    <Box>
      {/* Space Header Preview */}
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
              {deliberationTitle}
            </Typography>
          </Box>
        </Box>
        
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Chip
            icon={deliberationStatus === 'active' ? <CheckCircleIcon /> : <ScheduleIcon />}
            label={deliberationStatus.charAt(0).toUpperCase() + deliberationStatus.slice(1)}
            color={deliberationStatus === 'active' ? 'success' : 'default'}
            variant="outlined"
          />
          <Chip
            label={`${spaceConfig.accessControl.type === 'public' ? 'Public' : 'Restricted'} Access`}
            variant="outlined"
          />
          <Typography variant="caption" color="text.secondary">
            Preview Mode
          </Typography>
        </Box>
      </Paper>
      
      {/* Space Modules Preview */}
      {enabledModules.length === 0 ? (
        <Paper elevation={1} sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" color="text.secondary">
            No modules configured
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Add modules to see them previewed here.
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={3}>
          {enabledModules.map(renderSpaceModule)}
        </Grid>
      )}
    </Box>
  );
};

export default SpacePreview; 