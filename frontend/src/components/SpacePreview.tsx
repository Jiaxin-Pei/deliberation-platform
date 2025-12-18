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
  CircularProgress,
  Skeleton,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  PieChart as PieChartIcon,
  Timeline as TimelineIcon,
  Comment as CommentIcon,
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
  ErrorOutline as ErrorIcon,
  Message as MessageIcon,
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
import { processModuleReferences } from '../utils/moduleReferences';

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

interface RealDataState {
  deliberationStats: any;
  moduleAnalytics: Record<string, any>;
  moduleResponses: Record<string, any[]>;
  loading: boolean;
  error: string | null;
}

const COLORS = ['#4A90E2', '#50C878', '#F39C12', '#E74C3C', '#9B59B6', '#34495E', '#16A085', '#D35400'];

// Process module responses to create analytics data
const processModuleResponsesForAnalytics = (responses: any[], moduleType?: string) => {
  if (!responses || responses.length === 0) {
    return {
      vote_counts: {},
      vote_percentages: {},
      total_responses: 0,
    };
  }

  // Count responses by value
  const voteCounts: Record<string, number> = {};
  let totalSelections = 0; // For multi-select, this tracks total selections, not responses

  responses.forEach(response => {
    if (moduleType === 'select' && Array.isArray(response)) {
      // Handle multi-select responses - each selected option counts as a selection
      response.forEach((option: string) => {
        const key = String(option);
        voteCounts[key] = (voteCounts[key] || 0) + 1;
        totalSelections++;
      });
    } else {
      // Handle single-value responses (likert, single-select, etc.)
      let value = response;
      
      // Handle different response formats
      if (typeof response === 'object' && response !== null) {
        if ('value' in response) {
          value = response.value;
        } else if ('rating' in response) {
          value = response.rating;
        } else if ('selected' in response) {
          value = response.selected;
        }
      }
      
      if (value !== null && value !== undefined && value !== '') {
        const key = String(value);
        voteCounts[key] = (voteCounts[key] || 0) + 1;
        totalSelections++;
      }
    }
  });

  // Calculate percentages based on total selections (for multi-select) or responses (for single-select)
  const votePercentages: Record<string, number> = {};
  const denominator = totalSelections > 0 ? totalSelections : responses.length;
  Object.entries(voteCounts).forEach(([key, count]) => {
    votePercentages[key] = denominator > 0 ? (count / denominator) * 100 : 0;
  });

  return {
    vote_counts: voteCounts,
    vote_percentages: votePercentages,
    total_responses: responses.length,
    total_selections: totalSelections, // Additional info for multi-select modules
  };
};

const SpacePreview: React.FC<SpacePreviewProps> = ({
  spaceConfig,
  deliberationModules,
  deliberationTitle,
  deliberationStatus = 'active',
}) => {
  const theme = useTheme();
  const [realData, setRealData] = useState<RealDataState>({
    deliberationStats: null,
    moduleAnalytics: {},
    moduleResponses: {},
    loading: true,
    error: null,
  });
      
  // Extract deliberation ID from URL
  const getDeliberationId = () => {
      const pathParts = window.location.pathname.split('/');
      const deliberationId = pathParts.find((part, idx) => 
        pathParts[idx - 1] === 'edit' || pathParts[idx - 1] === 'deliberation'
      );
    return deliberationId;
  };

  // Fetch real data from API
  useEffect(() => {
    const fetchRealData = async () => {
      const deliberationId = getDeliberationId();
      
      if (!deliberationId) {
        console.warn('No deliberation ID found in URL for fetching real data');
        setRealData(prev => ({ ...prev, loading: false, error: 'No deliberation ID found' }));
        return;
      }

      try {
        setRealData(prev => ({ ...prev, loading: true, error: null }));

        // Fetch deliberation statistics
        const statsResponse = await apiService.getDeliberationStats(deliberationId);
        const deliberationStats = statsResponse.data;

        // Fetch module analytics and responses for space modules
        const moduleAnalytics: Record<string, any> = {};
        const moduleResponses: Record<string, any[]> = {};

        for (const spaceModule of spaceConfig.modules) {
          if (spaceModule.type === 'response_status') {
            // For response status, we already have the stats
            continue;
          }

                     if (spaceModule.type === 'comments') {
             // Fetch responses for comment modules
             const sourceModuleId = spaceModule.config?.sourceTextModuleId;
            if (sourceModuleId) {
              try {
                const responsesResponse = await apiService.getModuleResponses(deliberationId, sourceModuleId);
                if (Array.isArray(responsesResponse.data)) {
                  const processedComments = responsesResponse.data
                    .map((item: any, index: number) => {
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
                        votes: item.votes || 0,
            timestamp: item.created_at || new Date().toISOString(),
          };
                    })
                    .filter(comment => comment.text.trim() !== '')
                    .sort((a, b) => {
                                             if (spaceModule.config?.sortBy === 'votes') {
                         return b.votes - a.votes; // Sort by votes for top comments
                       }
                       return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(); // Sort by date for recent comments
                     });
                   
                   moduleResponses[spaceModule.id] = processedComments;
      }
              } catch (error) {
                console.error(`Error fetching responses for module ${sourceModuleId}:`, error);
              }
            }
          }

           if (spaceModule.type === 'opinion_distribution') {
             // Fetch analytics for analysis modules
             const sourceModuleId = spaceModule.config?.sourceLikertModuleId || spaceModule.config?.sourceSelectModuleId;
             if (sourceModuleId) {
               try {
                 const responsesResponse = await apiService.getModuleResponses(deliberationId, sourceModuleId);
                 
                 // Find the source module to get its type
                 const sourceModule = deliberationModules?.find((m: any) => m.id === sourceModuleId);
                 const sourceModuleType = sourceModule?.type;
                 
                 // Process responses to create analytics data
                 const processedAnalytics = processModuleResponsesForAnalytics(responsesResponse.data, sourceModuleType);
                 
                 moduleAnalytics[spaceModule.id] = processedAnalytics;
               } catch (error) {
                 console.error(`Error fetching responses for module ${sourceModuleId}:`, error);
               }
             }
           }
        }

        setRealData({
          deliberationStats,
          moduleAnalytics,
          moduleResponses,
          loading: false,
          error: null,
        });

      } catch (error) {
        console.error('Error fetching real data:', error);
        setRealData(prev => ({ 
          ...prev, 
          loading: false, 
          error: error instanceof Error ? error.message : 'Failed to fetch data' 
        }));
      }
    };

    if (spaceConfig.enabled) {
      fetchRealData();
    }
  }, [spaceConfig.enabled, spaceConfig.modules, deliberationStatus]);

  // Get enabled modules
  const enabledModules = spaceConfig.modules.filter(module => module.enabled !== false);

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

    // Show loading skeleton if data is still loading
    if (realData.loading) {
      return (
        <Grid item xs={12} md={getGridSize()} key={module.id}>
          <Card elevation={2} sx={{ height: getHeight() }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Skeleton variant="circular" width={24} height={24} sx={{ mr: 1 }} />
                <Skeleton variant="text" width={120} height={24} />
              </Box>
              <Skeleton variant="rectangular" width="100%" height={getHeight() - 100} />
            </CardContent>
          </Card>
        </Grid>
      );
    }

    // Show error state if there's an error
    if (realData.error) {
      return (
        <Grid item xs={12} md={getGridSize()} key={module.id}>
          <Card elevation={2} sx={{ height: getHeight() }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <ErrorIcon color="error" sx={{ mr: 1 }} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  {module.title}
                </Typography>
              </Box>
              <Alert severity="error" sx={{ mt: 2 }}>
                Unable to load data: {realData.error}
              </Alert>
            </CardContent>
          </Card>
        </Grid>
      );
    }

    switch (module.type) {
      case 'pure_display':
        const content = module.config?.content || '';
        const variant = module.config?.variant || 'default';
        
        // Process module references in the content
        const processedContent = processModuleReferences(content, {}, module.id);
        
        return (
          <Grid item xs={12} md={getGridSize()} key={module.id}>
            <Card elevation={2} sx={{ height: getHeight(), display: 'flex', flexDirection: 'column' }}>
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
          </Grid>
        );
      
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
                        {realData.deliberationStats?.total_responses || 0}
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

                {realData.deliberationStats?.participant_count && (
                  <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      {realData.deliberationStats.participant_count} participants
                    </Typography>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Grid>
        );

      case 'comments':
        const comments = realData.moduleResponses[module.id] || [];
        const sortBy = module.config?.sortBy || 'time';
        
        // Sort comments based on configuration
        const sortedComments = [...comments].sort((a, b) => {
          if (sortBy === 'votes') {
            return b.votes - a.votes;
          }
          return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
        });
        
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
                
                <Box sx={{ maxHeight: getHeight() - 80, overflowY: 'auto' }}>
                  {sortedComments.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                      No comments yet
                    </Typography>
                  ) : (
                    sortedComments.slice(0, module.config?.maxComments || 5).map((comment: any, index: number) => (
                      <Box key={comment.id || index} sx={{ mb: 2, pb: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                        <Typography variant="body2" sx={{ mb: 1 }}>
                          {comment.text}
                        </Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(comment.timestamp).toLocaleDateString()}
                          </Typography>
                          {comment.votes > 0 && (
                            <Chip 
                              label={`${comment.votes} votes`} 
                              size="small" 
                              color="primary" 
                              variant={sortBy === 'votes' ? 'filled' : 'outlined'}
                            />
                          )}
                        </Box>
                      </Box>
                    ))
                  )}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        );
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
                
                <Box sx={{ maxHeight: getHeight() - 80, overflowY: 'auto' }}>
                  {comments.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                      No comments yet
                    </Typography>
                  ) : (
                    comments.slice(0, module.config?.maxComments || 5).map((comment: any, index: number) => (
                      <Box key={comment.id || index} sx={{ mb: 2, pb: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                        <Typography variant="body2" sx={{ mb: 1 }}>
                          {comment.text}
                        </Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(comment.timestamp).toLocaleDateString()}
                          </Typography>
                          <Chip 
                            label={`${comment.votes} votes`} 
                            size="small" 
                            color="primary" 
                            variant="filled"
                          />
                        </Box>
                      </Box>
                    ))
                  )}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        );

      case 'opinion_distribution':
        const analyticsData = realData.moduleAnalytics[module.id];
        
        if (!analyticsData) {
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
                  <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                    No data available yet
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          );
        }

        // Process analytics data for charts
        const chartData = analyticsData.vote_counts ? 
          Object.entries(analyticsData.vote_counts).map(([key, value]) => ({
          name: key,
            value: value as number,
            percentage: analyticsData.vote_percentages?.[key] || 0
          })) : [];

        const chartType = module.config?.chartType || 'pie';
        const showPercentages = module.config?.showPercentages !== false;

        // Function to format Y-axis values as percentages
        const formatYAxisTick = (value: number) => {
          if (!showPercentages) return value.toString();
          
          const total = chartData.reduce((sum, item) => sum + item.value, 0);
          if (total === 0) return '0%';
          return `${Math.round((value / total) * 100)}%`;
        };

        // Function to format tooltip values
        const formatTooltipValue = (value: number, name: string): [string, string] => {
          const total = chartData.reduce((sum, item) => sum + item.value, 0);
          if (showPercentages && total > 0) {
            const percentage = Math.round((value / total) * 100);
            return [`${value} responses (${percentage}%)`, 'Count'];
          }
          return [`${value} responses`, 'Count'];
        };

        const renderChart = () => {
          if (chartType === 'bar') {
            return (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="name" 
                    fontSize={12}
                    tick={{ fill: theme.palette.text.secondary }}
                  />
                  <YAxis 
                    fontSize={12}
                    tick={{ fill: theme.palette.text.secondary }}
                    tickFormatter={formatYAxisTick}
                  />
                  <RechartsTooltip 
                    formatter={formatTooltipValue}
                  />
                  <Bar dataKey="value" fill={theme.palette.primary.main}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            );
          } else if (chartType === 'doughnut') {
            return (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percentage }) => `${name} (${percentage.toFixed(1)}%)`}
                    outerRadius={80}
                    innerRadius={40}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
            );
          } else {
            // Default to pie chart
            return (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percentage }) => `${name} (${percentage.toFixed(1)}%)`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
            );
          }
        };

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
                
                {chartData.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ height: 200 }}>
                      {renderChart()}
                    </Box>
                    
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {chartData.map((item, index) => (
                        <Chip
                          key={item.name}
                          label={`${item.name}: ${item.value}`}
                          size="small"
                          sx={{ 
                            backgroundColor: alpha(COLORS[index % COLORS.length], 0.1),
                            color: COLORS[index % COLORS.length],
                            border: `1px solid ${COLORS[index % COLORS.length]}`,
                          }}
                        />
                        ))}
                    </Box>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                    No analysis data available yet
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        );

      case 'response_timeline':
        const timelineData = realData.deliberationStats?.response_timeline || [];
        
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
                
                {timelineData.length > 0 ? (
                  <Box sx={{ height: getHeight() - 80 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="date" 
                          fontSize={12}
                          tick={{ fill: theme.palette.text.secondary }}
                        />
                        <YAxis 
                          fontSize={12}
                          tick={{ fill: theme.palette.text.secondary }}
                        />
                    <RechartsTooltip />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke={theme.palette.primary.main}
                          fill={theme.palette.primary.main}
                          fillOpacity={0.6}
                    />
                  </AreaChart>
                </ResponsiveContainer>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                    No timeline data available yet
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        );

      default:
        return (
          <Grid item xs={12} md={getGridSize()} key={module.id}>
            <Card elevation={2} sx={{ height: getHeight() }}>
              <CardContent>
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {module.title}
                  </Typography>
                <Typography variant="body2" color="text.secondary">
                  Module type: {module.type}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        );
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
            {realData.loading ? 'Loading...' : 'Preview Mode'}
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