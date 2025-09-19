import React, { useState, useEffect } from 'react';
import { 
  Box,
  Typography,
  Paper,
  useTheme,
  alpha,
  Grid,
  CircularProgress,
  Alert,
  ToggleButtonGroup,
  ToggleButton
} from '@mui/material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
  Legend,
  Label,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area
} from 'recharts';
import BarChartIcon from '@mui/icons-material/BarChart';
import PieChartIcon from '@mui/icons-material/PieChart';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import AreaChartIcon from '@mui/icons-material/Layers';
import BaseModule from './BaseModule';
import { FaceOfCrowdModule as FaceOfCrowdModuleType, ModuleBase, LikertModule } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';
import { apiService } from '../../utils/api';

interface DistributionData {
  value: number;
  count: number;
  label: string;
  name?: string;
  color?: string;
}

interface FaceOfCrowdModuleProps {
  module: FaceOfCrowdModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  value?: Record<string, number>;
  onChange?: (value: Record<string, number>) => void;
  existingModuleIds?: string[];
  moduleValues?: Record<string, any>;
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

// Accessible color palette with consistent light-to-dark gradients
// Using blue spectrum as the primary palette with high contrast
const COLORS = [
  '#e3f2fd', '#bbdefb', '#90caf9', '#64b5f6', '#42a5f5', '#2196f3', '#1e88e5', '#1976d2', '#1565c0', '#0d47a1'
];

// Secondary palettes for multi-series data
const COLOR_PALETTES = {
  blue: ['#e3f2fd', '#bbdefb', '#90caf9', '#64b5f6', '#42a5f5', '#2196f3', '#1e88e5', '#1976d2', '#1565c0', '#0d47a1'],
  teal: ['#e0f2f1', '#b2dfdb', '#80cbc4', '#4db6ac', '#26a69a', '#009688', '#00897b', '#00796b', '#00695c', '#004d40'],
  purple: ['#f3e5f5', '#e1bee7', '#ce93d8', '#ba68c8', '#ab47bc', '#9c27b0', '#8e24aa', '#7b1fa2', '#6a1b9a', '#4a148c'],
  amber: ['#fff8e1', '#ffecb3', '#ffe082', '#ffd54f', '#ffca28', '#ffc107', '#ffb300', '#ffa000', '#ff8f00', '#ff6f00'],
};

// Generate a color based on position in the scale (0-1)
const getColorForPosition = (position: number, totalSteps: number, colorScheme: string[] = COLORS): string => {
  // Ensure position is within bounds
  const normalizedPosition = Math.max(0, Math.min(1, position / totalSteps));
  
  // Get color index based on position
  const index = Math.min(
    Math.floor(normalizedPosition * colorScheme.length),
    colorScheme.length - 1
  );
  
  return colorScheme[index];
};

// Helper function to strip HTML tags for SVG text elements
const stripHtmlTags = (html: string): string => {
  const tmp = document.createElement('DIV');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
};

// Helper function to render HTML content safely
const renderHtmlContent = (html: string): React.ReactNode => {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
};

const FaceOfCrowdModule: React.FC<FaceOfCrowdModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  value = {},
  onChange,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  
  // State for distribution data
  const [distributionData, setDistributionData] = useState<DistributionData[]>([]);
  const [likertModule, setLikertModule] = useState<LikertModule | null>(null);
  const [currentUserValue, setCurrentUserValue] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [chartType, setChartType] = useState<'bar' | 'pie' | 'line' | 'area'>(module.chartType || 'bar');
  const [apiResponseCount, setApiResponseCount] = useState<number>(0);
  const [apiResponseValues, setApiResponseValues] = useState<number[]>([]);
  const [forceRefresh, setForceRefresh] = useState<number>(Date.now()); // Add timestamp to force fresh data fetch
  
  // Safe module values for passing to child components
  const safeModuleValues = { ...moduleValues };
  
  // Custom tooltip formatter functions
  const formatTooltipValue = (value: number, name: string): [string, string] => {
    // Calculate total for percentage
    const total = distributionData.reduce((sum, item) => sum + item.count, 0);
    const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
    return [`${value} responses (${percentage}%)`, 'Count'];
  };
  
  const formatTooltipLabel = (value: string | number): string => {
    if (!likertModule) return `Level ${value}`;
    
    let numValue: number;
    if (typeof value === 'number') {
      numValue = value;
    } else {
      numValue = parseInt(value);
      if (isNaN(numValue)) return value.toString();
    }
    
    const index = numValue - 1;
    let label = `Opinion level ${numValue}`;
    
    if (index === 0) {
      label += ` (${stripHtmlTags(likertModule.minLabel)})`;
    } else if (index === likertModule.steps - 1) {
      label += ` (${stripHtmlTags(likertModule.maxLabel)})`;
    }
    
    return label;
  };
  
  // Additional function to format Y-axis values as percentages
  const formatYAxisTick = (value: number) => {
    const total = distributionData.reduce((sum, item) => sum + item.count, 0);
    if (total === 0) return '0%';
    return `${Math.round((value / total) * 100)}%`;
  };
  
  // Handle chart type change
  const handleChartTypeChange = (
    event: React.MouseEvent<HTMLElement>,
    newChartType: 'bar' | 'pie' | 'line' | 'area' | null
  ) => {
    if (newChartType !== null) {
      setChartType(newChartType);
      
      // Update module configuration if onUpdateModule is available
      if (onUpdateModule) {
        onUpdateModule({
          ...module,
          chartType: newChartType
        } as ModuleBase);
      }
    }
  };
  
  // Find the source Likert module from existingModules
  useEffect(() => {
    setLoading(true);
    
    if (module.sourceLikertModule && existingModules.length > 0) {
      const sourceModule = existingModules.find(
        m => m.id === module.sourceLikertModule && m.type === 'likert'
      );
      
      if (sourceModule) {
        // Type assertion after verification
        const likertSourceModule: LikertModule = { 
          id: sourceModule.id,
          type: 'likert',
          title: sourceModule.title,
          description: sourceModule.description,
          required: sourceModule.required,
          pageIndex: sourceModule.pageIndex,
          minLabel: (sourceModule as any).minLabel || '',
          maxLabel: (sourceModule as any).maxLabel || '',
          steps: (sourceModule as any).steps || 5
        };
        
        setLikertModule(likertSourceModule);
      } else {
        setLikertModule(null);
      }
    } else {
      setLikertModule(null);
    }
    
    setLoading(false);
  }, [module.sourceLikertModule, existingModules]);
  
  // Generate distribution data from responses
  useEffect(() => {
    if (!likertModule) return;
    if (!likertModule.steps) return;

    setLoading(true);
    
    // First check if we have real data from the API or from moduleValues._responses 
    const hasApiResponses = apiResponseValues.length > 0;
    const hasModuleResponses = moduleValues._responses && 
                               moduleValues._responses[likertModule.id] && 
                               Array.isArray(moduleValues._responses[likertModule.id]) && 
                               moduleValues._responses[likertModule.id].length > 0;
    
    console.log(`[FaceOfCrowd] hasApiResponses: ${hasApiResponses}, hasModuleResponses: ${hasModuleResponses}`);
    
    // Use moduleValues._responses data directly in preview mode if available
    if (isEditing && hasModuleResponses) {
      console.log(`[Preview] Using _responses data with ${moduleValues._responses[likertModule.id].length} items`);
      const moduleResponsesData = moduleValues._responses[likertModule.id];
      
      // Count the frequency of each value and process the data
      const stepValues = Array.from({ length: likertModule.steps }, (_, i) => String(i + 1));
      const initialData = stepValues.map(step => {
        const stepNum = parseInt(step);
        const count = moduleResponsesData.filter((value: any) => String(value) === step).length;
        return {
          value: stepNum,
          name: step,
          count,
          color: getColorForPosition(stepNum - 1, likertModule.steps),
          label: getStepLabel(stepNum, likertModule.steps, likertModule.minLabel, likertModule.maxLabel)
        };
      });
      
      // Set the prepared data 
      setApiResponseValues(moduleResponsesData);
      setApiResponseCount(moduleResponsesData.length);
      setDistributionData(initialData);
      setLoading(false);
      return;
    }
    
    // Then use API responses data
    if (hasApiResponses) {
      console.log(`[FaceOfCrowd] Using API responses data with ${apiResponseValues.length} items:`, apiResponseValues);
      
      // Count the frequency of each value
      const stepValues = Array.from({ length: likertModule.steps }, (_, i) => String(i + 1));
      const initialData = stepValues.map(step => {
        const stepNum = parseInt(step);
        const count = apiResponseValues.filter(value => String(value) === step).length;
        return {
          value: stepNum,
          name: step,
          count,
          color: getColorForPosition(stepNum - 1, likertModule.steps),
          label: getStepLabel(stepNum, likertModule.steps, likertModule.minLabel, likertModule.maxLabel)
        };
      });
      
      setDistributionData(initialData);
      setLoading(false);
      return;
    }
    
    // Fallback to normal distribution when showingNormalDistribution is appropriate
    const responseThreshold = module.responseThreshold || 5;
    const fallbackBehavior = module.fallbackBehavior || 'hide';
    
    if ((fallbackBehavior === 'normal' && !hasApiResponses && !hasModuleResponses) || 
        (fallbackBehavior === 'normal' && (apiResponseValues.length < responseThreshold) && 
        (!hasModuleResponses || moduleValues._responses[likertModule.id].length < responseThreshold))) {
        
      // Generate normal distribution data if below threshold with normal fallback
      console.log(`[FaceOfCrowd] Generating normal distribution for ${likertModule.steps} steps`);
      const normalDistribution = generateNormalDistribution(likertModule.steps);
      
      const initialData = Object.entries(normalDistribution).map(([step, count]) => ({
        value: parseInt(step),
        name: step,
        count,
        color: getColorForPosition(parseInt(step) - 1, likertModule.steps),
        label: getStepLabel(parseInt(step), likertModule.steps, likertModule.minLabel, likertModule.maxLabel)
      }));

      setDistributionData(initialData);
      setLoading(false);
      return;
    }
    
    // If we get here, we'll just show empty data
    const stepValues = Array.from({ length: likertModule.steps }, (_, i) => String(i + 1));
    const emptyData = stepValues.map(step => ({
      value: parseInt(step),
      name: step,
      count: 0,
      color: getColorForPosition(parseInt(step) - 1, likertModule.steps),
      label: getStepLabel(parseInt(step), likertModule.steps, likertModule.minLabel, likertModule.maxLabel)
    }));
    
    setDistributionData(emptyData);
    setLoading(false);
  }, [likertModule, moduleValues, isEditing, showDebug, module.responseThreshold, module.fallbackBehavior, apiResponseCount, apiResponseValues, theme]);
  
  // Add a useEffect to fetch response data directly from API
  useEffect(() => {
    const fetchResponseData = async () => {
      if (!likertModule || !likertModule.id) {
        console.log('Skipping API fetch - no likert module available');
        return;
      }
      
      console.log(`Attempting to fetch response data for module ${likertModule.id} in ${isEditing ? 'preview' : 'view'} mode`);
      
      try {
        // Get deliberation ID from URL
        const urlParts = window.location.pathname.split('/');
        // Check for regular deliberation or participate path
        let deliberationId = urlParts.find((part, idx) => 
          urlParts[idx - 1] === 'deliberation' || urlParts[idx - 1] === 'participate'
        );
        
        // Check for preview mode but with an existing deliberation ID 
        // (from CreateDeliberation edit flow)
        if (!deliberationId && isEditing) {
          // Check if we are in edit mode for an existing deliberation
          const editMatch = window.location.pathname.match(/\/edit\/([^\/]+)/);
          if (editMatch && editMatch[1]) {
            deliberationId = editMatch[1];
            console.log(`Found deliberation ID in edit URL: ${deliberationId}`);
          } else {
            console.log('In preview mode without existing deliberation ID - cannot fetch API data');
            return;
          }
        }
        
        if (!deliberationId) {
          console.log('Could not extract deliberation ID from URL - skipping API fetch');
          return;
        }
        
        console.log(`Making API request to fetch fresh responses for deliberation ${deliberationId}, module ${likertModule.id} (refresh: ${forceRefresh})`);
        
        // Use the apiService method for public access
        const response = await apiService.getPublicModuleResponses(deliberationId, likertModule.id);
        
        if (Array.isArray(response.data)) {
          const count = response.data.length;
          console.log(`[API] Fetched ${count} fresh responses directly for module ${likertModule.id}`);
          
          // Process the response values to ensure they're numbers
          const numericValues = response.data.map((item: any, index: number) => {
            let result = null;
            
            if (typeof item === 'number') {
              result = item;
              console.log(`[API] Response ${index+1}: number ${item}`);
            } else if (typeof item === 'string') {
              const num = Number(item);
              result = isNaN(num) ? null : num;
              console.log(`[API] Response ${index+1}: string -> ${isNaN(num) ? 'invalid' : num}`);
            } else if (typeof item === 'object' && item !== null && 'value' in item) {
              const num = Number(item.value);
              result = isNaN(num) ? null : num;
              console.log(`[API] Response ${index+1}: object -> ${isNaN(num) ? 'invalid' : num}`);
            } else {
              console.log(`[API] Response ${index+1}: unsupported format`, item);
            }
            
            return result;
          }).filter((num: number | null) => num !== null) as number[];
          
          console.log(`[API] Processed ${numericValues.length} valid numeric responses from ${count} total`);
          
          setApiResponseCount(count);
          setApiResponseValues(numericValues);
        } else {
          console.log(`[API] Unexpected response format:`, response.data);
        }
      } catch (err) {
        console.error(`Failed to fetch response data for module ${likertModule.id}:`, err);
      }
    };
    
    if (likertModule) {
      fetchResponseData();
    }
  }, [likertModule, isEditing, forceRefresh]);
  
  // Force refresh when component mounts in viewing mode to ensure fresh data
  useEffect(() => {
    if (!isEditing) {
      console.log('FaceOfCrowd component mounted in viewing mode - forcing fresh data fetch');
      setForceRefresh(Date.now());
    }
  }, []); // Only run on mount
  
  // Find the current user's value
  useEffect(() => {
    if (likertModule && moduleValues[likertModule.id]?.value) {
      const userValue = moduleValues[likertModule.id].value;
      if (typeof userValue === 'number' || (typeof userValue === 'string' && !isNaN(Number(userValue)))) {
        setCurrentUserValue(Number(userValue));
      }
    } else {
      setCurrentUserValue(null);
    }
  }, [likertModule, moduleValues]);
  
  // Render the distribution visualization
  const renderDistributionVisualization = () => {
    if (!likertModule) return (
      <Box sx={{ textAlign: 'center', mb: 3 }}>
        <Typography variant="subtitle1" color="text.secondary">
          Source module not found
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Please select a valid Likert module as the source for this visualization.
        </Typography>
      </Box>
    );
    
    if (loading) return <CircularProgress />;
    
    // Make sure we have valid values for min/max labels
    const minLabel = likertModule.minLabel || 'Minimum';
    const maxLabel = likertModule.maxLabel || 'Maximum';
    
    // Check if we have any data to display
    const hasData = distributionData.some(item => item.count > 0);
    
    // Check for threshold conditions
    const responseThreshold = module.responseThreshold || 5;
    const fallbackBehavior = module.fallbackBehavior || 'hide';
    
    // Calculate total response count
    const totalResponses = distributionData.reduce((sum, item) => sum + item.count, 0);
    const hasRealResponses = moduleValues._responses && 
                             moduleValues._responses[likertModule.id] && 
                             Array.isArray(moduleValues._responses[likertModule.id]) && 
                             moduleValues._responses[likertModule.id].length > 0;
                            
    const realResponseCount = apiResponseCount > 0 ? 
      apiResponseCount : 
      (hasRealResponses ? moduleValues._responses[likertModule.id].length : 0);
                          
    const showThresholdMessage = (fallbackBehavior === 'hide') && 
                               (apiResponseValues.length < responseThreshold);
    
    // Show "no data" message or threshold message
    if ((!hasData && !isEditing) || showThresholdMessage) {
      const messageTitle = showThresholdMessage 
        ? `Not enough responses yet (${apiResponseValues.length}/${responseThreshold})`
        : "No opinion data available yet";
      
      const messageContent = showThresholdMessage
        ? `At least ${responseThreshold} responses are needed to display the distribution.`
        : "As more people respond, the distribution of opinions will be shown here.";
      
      return (
        <>
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <Typography variant="subtitle1" color="text.secondary">
              {messageTitle}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {messageContent}
            </Typography>
            {moduleValues._responses && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
                {apiResponseValues.length > 0 ? 
                  `Currently ${apiResponseValues.length} response(s) collected` : 
                  "No responses collected yet"
                }
              </Typography>
            )}
            
            {/* In preview mode with 'hide' settings, show a note about configuration */}
            {isEditing && fallbackBehavior === 'hide' && (
              <Box sx={{ mt: 2, p: 1, bgcolor: alpha(theme.palette.info.main, 0.1), borderRadius: 1 }}>
                <Typography variant="caption" color="info.main">
                  <strong>Preview Note:</strong> In the live view, data will be hidden until {responseThreshold} responses are collected.
                </Typography>
              </Box>
            )}
          </Box>
        </>
      );
    }
    
    // Add a preview mode indicator if showing normal distribution
    const isShowingNormalDistribution = fallbackBehavior === 'normal' && 
                                       (apiResponseValues.length < responseThreshold);
    
    // Header information about the source module
    const sourceInfo = (
      <Box sx={{ mb: 2 }}>
        <Typography variant="h6" gutterBottom>
          Opinion Distribution: {processModuleReferences(likertModule.title, moduleValues)}
        </Typography>
        {/* Commented out min/max labels at the top
        <Grid container spacing={2}>
          <Grid item xs={6}>
            <Typography variant="body1" color="text.secondary" fontWeight="medium" fontSize={15}>
              Minimum ({renderHtmlContent(minLabel)}): 1
            </Typography>
          </Grid>
          <Grid item xs={6} sx={{ textAlign: 'right' }}>
            <Typography variant="body1" color="text.secondary" fontWeight="medium" fontSize={15}>
              Maximum ({renderHtmlContent(maxLabel)}): {likertModule.steps}
            </Typography>
          </Grid>
        </Grid>
        */}
        
        {/* Show configuration info in editing mode */}
        {isEditing && (
          <Box sx={{ mt: 1, bgcolor: alpha(theme.palette.info.main, 0.1), p: 1, borderRadius: 1 }}>
            <Typography variant="caption" color="info.main" sx={{ display: 'block' }}>
              <strong>Preview Mode:</strong> {apiResponseValues.length < responseThreshold ? 
                `Only ${apiResponseValues.length}/${responseThreshold} responses - ${fallbackBehavior === 'normal' ? 'Using normal distribution' : 'Hiding data'} as configured` : 
                `${apiResponseValues.length}/${responseThreshold} responses - Showing real data`
              }
            </Typography>
            <Typography variant="caption" color="info.main" sx={{ display: 'block', mt: 0.5 }}>
              <strong>Configuration:</strong> {responseThreshold} responses required, {fallbackBehavior === 'normal' ? 'show normal distribution' : 'hide distribution'} if below threshold
            </Typography>
          </Box>
        )}
        
        {/* Show real response count only in edit mode */}
        {isEditing && apiResponseValues.length > 0 && (
          <Box sx={{ mt: 1, bgcolor: alpha(theme.palette.success.light, 0.1), p: 1, borderRadius: 1 }}>
            <Typography variant="caption" color="success.main">
              <strong>API Response Count:</strong> {apiResponseValues.length} responses collected for this question
            </Typography>
          </Box>
        )}
        
        {/* Show normal distribution indicator in live mode */}
        {!isEditing && isShowingNormalDistribution && (
          <Box sx={{ mt: 1, bgcolor: alpha(theme.palette.warning.light, 0.1), p: 1, borderRadius: 1 }}>
            <Typography variant="caption" color="warning.main">
              <strong>Note:</strong> Showing simulated normal distribution until {responseThreshold} real responses are collected (currently {apiResponseValues.length}).
            </Typography>
          </Box>
        )}
      </Box>
    );
    
    // Chart type toggle (only show in editing mode)
    const chartToggle = isEditing ? (
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <ToggleButtonGroup
          value={chartType}
          exclusive
          onChange={handleChartTypeChange}
          aria-label="chart type"
          size="small"
        >
          <ToggleButton value="bar" aria-label="bar chart">
            <BarChartIcon fontSize="small" />
          </ToggleButton>
          <ToggleButton value="pie" aria-label="pie chart">
            <PieChartIcon fontSize="small" />
          </ToggleButton>
          <ToggleButton value="line" aria-label="line chart">
            <ShowChartIcon fontSize="small" />
          </ToggleButton>
          <ToggleButton value="area" aria-label="area chart">
            <AreaChartIcon fontSize="small" />
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>
    ) : null;
    
    // Render bar chart
    if (chartType === 'bar') {
      return (
        <>
          {sourceInfo}
          {chartToggle}
          
          <Box 
            sx={{ 
              width: '100%', 
              height: 300,
              '.recharts-text': {
                fontSize: '14px',
                fontWeight: 500,
              }
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={distributionData}
                margin={{ top: 20, right: 10, left: 0, bottom: 20 }}
                barCategoryGap={15}
                barGap={5}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="value" 
                  type="number" 
                  domain={[1, likertModule.steps]}
                  padding={{ left: 20, right: 20 }}
                  tickMargin={15}
                  tick={{ fontSize: 16 }}
                  tickFormatter={(value) => {
                    // Show meaningful labels for min/max values
                    if (value === 1) return `1 (${stripHtmlTags(likertModule.minLabel)})`;
                    if (value === likertModule.steps) return `${likertModule.steps} (${stripHtmlTags(likertModule.maxLabel)})`;
                    return value.toString();
                  }}
                >
                </XAxis>
                <YAxis 
                  padding={{ top: 20 }}
                  tickMargin={5}
                  tick={{ fontSize: 16 }}
                  tickFormatter={formatYAxisTick}
                  width={30}
                  dx={8}
                />
                <Bar 
                  dataKey="count"
                  fill={theme.palette.primary.main}
                  name="Responses"
                  radius={[3, 3, 0, 0]}
                  barSize={likertModule.steps > 5 ? 20 : 30}
                >
                  {distributionData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.color || getColorForPosition(entry.value - 1, likertModule.steps)}
                      stroke={alpha(theme.palette.primary.dark, 0.3)}
                      strokeWidth={1}
                    />
                  ))}
                </Bar>
                {currentUserValue !== null && (
                  <ReferenceLine
                    x={currentUserValue}
                    stroke={theme.palette.secondary.main}
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    label={{ value: "Your response", position: "top", fill: theme.palette.secondary.main }}
                  />
                )}
                <RechartsTooltip 
                  formatter={formatTooltipValue} 
                  labelFormatter={formatTooltipLabel}
                  cursor={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </Box>
          
          {/* Labels for min and max values below the chart */}
          <Box sx={{ mt: 0.5, display: 'flex', justifyContent: 'space-between', px: 2 }}>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary">
                Minimum (1)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {renderHtmlContent(likertModule.minLabel)}
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary" align="right">
                Maximum ({likertModule.steps})
              </Typography>
              <Typography variant="body2" color="text.secondary" align="right">
                {renderHtmlContent(likertModule.maxLabel)}
              </Typography>
            </Box>
          </Box>
          
          {/* Display current user's opinion */}
          {currentUserValue !== null && (
            <Box sx={{ mt: 2, p: 1.5, bgcolor: alpha(theme.palette.secondary.light, 0.1), borderRadius: 1, border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}` }}>
              <Typography variant="body1" color="secondary.main" fontWeight="medium" fontSize={16}>
                Your opinion: {currentUserValue} {currentUserValue === 1 ? `(${renderHtmlContent(likertModule.minLabel)})` : 
                              currentUserValue === likertModule.steps ? `(${renderHtmlContent(likertModule.maxLabel)})` : ''}
              </Typography>
            </Box>
          )}
        </>
      );
    }
    
    // Render line chart
    if (chartType === 'line') {
      return (
        <>
          {sourceInfo}
          {chartToggle}
          
          <Box 
            sx={{ 
              width: '100%', 
              height: 300,
              '.recharts-text': {
                fontSize: '14px',
                fontWeight: 500,
              }
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={distributionData}
                margin={{ top: 20, right: 10, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="value" 
                  type="number" 
                  domain={[1, likertModule.steps]}
                  padding={{ left: 20, right: 20 }}
                  tickMargin={15}
                  tick={{ fontSize: 16 }}
                  tickFormatter={(value) => {
                    // Show meaningful labels for min/max values
                    if (value === 1) return `1 (${stripHtmlTags(likertModule.minLabel)})`;
                    if (value === likertModule.steps) return `${likertModule.steps} (${stripHtmlTags(likertModule.maxLabel)})`;
                    return value.toString();
                  }}
                >
                  {/* Commented out Opinion Scale label
                  <Label 
                    value="Opinion Scale" 
                    position="bottom" 
                    offset={10} 
                    style={{
                      textAnchor: 'middle',
                      fontSize: 16,
                      fontWeight: 500,
                      fill: theme.palette.text.secondary
                    }}
                  />
                  */}
                </XAxis>
                <YAxis 
                  padding={{ top: 20 }}
                  tickMargin={5}
                  tick={{ fontSize: 16 }}
                  tickFormatter={formatYAxisTick}
                />
                <Line 
                  type="monotone"
                  dataKey="count"
                  stroke={theme.palette.primary.main}
                  strokeWidth={2}
                  name="Responses"
                  dot={{ fill: theme.palette.primary.main, strokeWidth: 1, r: 4 }}
                  activeDot={{ r: 6, fill: theme.palette.primary.dark }}
                  isAnimationActive={true}
                  animationDuration={800}
                >
                  {distributionData.map((entry, index) => (
                    <Cell 
                      key={`point-${index}`} 
                      fill={entry.color || getColorForPosition(entry.value - 1, likertModule.steps)}
                    />
                  ))}
                </Line>
                {currentUserValue !== null && (
                  <ReferenceLine
                    x={currentUserValue}
                    stroke={theme.palette.secondary.main}
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    label={{ value: "Your response", position: "top", fill: theme.palette.secondary.main }}
                  />
                )}
                <RechartsTooltip 
                  formatter={formatTooltipValue} 
                  labelFormatter={formatTooltipLabel}
                  cursor={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </Box>
          
          {/* Labels for min and max values below the chart */}
          <Box sx={{ mt: 0.5, display: 'flex', justifyContent: 'space-between', px: 2 }}>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary">
                Minimum (1)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {renderHtmlContent(likertModule.minLabel)}
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary" align="right">
                Maximum ({likertModule.steps})
              </Typography>
              <Typography variant="body2" color="text.secondary" align="right">
                {renderHtmlContent(likertModule.maxLabel)}
              </Typography>
            </Box>
          </Box>
          
          {/* Display current user's opinion */}
          {currentUserValue !== null && (
            <Box sx={{ mt: 2, p: 1.5, bgcolor: alpha(theme.palette.secondary.light, 0.1), borderRadius: 1, border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}` }}>
              <Typography variant="body1" color="secondary.main" fontWeight="medium" fontSize={16}>
                Your opinion: {currentUserValue} {currentUserValue === 1 ? `(${renderHtmlContent(likertModule.minLabel)})` : 
                              currentUserValue === likertModule.steps ? `(${renderHtmlContent(likertModule.maxLabel)})` : ''}
              </Typography>
            </Box>
          )}
        </>
      );
    }
    
    // Render pie chart
    if (chartType === 'pie') {
      return (
        <>
          {sourceInfo}
          {chartToggle}
          
          <Box 
            sx={{ 
              width: '100%', 
              height: 300,
              '.recharts-text': {
                fontSize: '14px',
                fontWeight: 500,
              }
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart
                margin={{ top: 20, right: 10, left: 0, bottom: 20 }}
              >
                <Pie
                  data={distributionData}
                  cx="50%"
                  cy="50%"
                  labelLine={true}
                  label={({ name, value, percent }) => {
                    const val = distributionData[name - 1]?.value;
                    const label = val === 1 ? stripHtmlTags(likertModule.minLabel) : 
                                 val === likertModule.steps ? stripHtmlTags(likertModule.maxLabel) : 
                                 `${val}`;
                    return `${label} (${(percent * 100).toFixed(0)}%)`;
                  }}
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="count"
                  nameKey="value"
                  isAnimationActive={true}
                  animationDuration={800}
                >
                  {distributionData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.color || getColorForPosition(entry.value - 1, likertModule.steps)}
                      // Highlight the current user's segment with a stroke
                      stroke={currentUserValue === entry.value ? theme.palette.secondary.main : alpha(theme.palette.primary.dark, 0.3)}
                      strokeWidth={currentUserValue === entry.value ? 3 : 1}
                    />
                  ))}
                </Pie>
                <RechartsTooltip 
                  formatter={formatTooltipValue} 
                  labelFormatter={formatTooltipLabel}
                  cursor={false}
                />
              </PieChart>
            </ResponsiveContainer>
          </Box>
          
          {/* Labels for min and max values below the chart */}
          <Box sx={{ mt: 0.5, display: 'flex', justifyContent: 'space-between', px: 2 }}>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary">
                Minimum (1)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {renderHtmlContent(likertModule.minLabel)}
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary" align="right">
                Maximum ({likertModule.steps})
              </Typography>
              <Typography variant="body2" color="text.secondary" align="right">
                {renderHtmlContent(likertModule.maxLabel)}
              </Typography>
            </Box>
          </Box>
          
          {/* Display current user's opinion */}
          {currentUserValue !== null && (
            <Box sx={{ mt: 2, p: 1.5, bgcolor: alpha(theme.palette.secondary.light, 0.1), borderRadius: 1, border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}` }}>
              <Typography variant="body1" color="secondary.main" fontWeight="medium" fontSize={16}>
                Your opinion: {currentUserValue} {currentUserValue === 1 ? `(${renderHtmlContent(likertModule.minLabel)})` : 
                              currentUserValue === likertModule.steps ? `(${renderHtmlContent(likertModule.maxLabel)})` : ''}
              </Typography>
            </Box>
          )}
        </>
      );
    }
    
    // Render area chart
    if (chartType === 'area') {
      return (
        <>
          {sourceInfo}
          {chartToggle}
          
          <Box 
            sx={{ 
              width: '100%', 
              height: 300,
              '.recharts-text': {
                fontSize: '14px',
                fontWeight: 500,
              }
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={distributionData}
                margin={{ top: 20, right: 10, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="value" 
                  type="number" 
                  domain={[1, likertModule.steps]}
                  padding={{ left: 20, right: 20 }}
                  tickMargin={15}
                  tick={{ fontSize: 16 }}
                  tickFormatter={(value) => {
                    // Show meaningful labels for min/max values
                    if (value === 1) return `1 (${stripHtmlTags(likertModule.minLabel)})`;
                    if (value === likertModule.steps) return `${likertModule.steps} (${stripHtmlTags(likertModule.maxLabel)})`;
                    return value.toString();
                  }}
                >
                  {/* Commented out Opinion Scale label
                  <Label 
                    value="Opinion Scale" 
                    position="bottom" 
                    offset={10} 
                    style={{
                      textAnchor: 'middle',
                      fontSize: 16,
                      fontWeight: 500,
                      fill: theme.palette.text.secondary
                    }}
                  />
                  */}
                </XAxis>
                <YAxis 
                  padding={{ top: 20 }}
                  tickMargin={5}
                  tick={{ fontSize: 16 }}
                  tickFormatter={formatYAxisTick}
                />
                <Area 
                  type="monotone"
                  dataKey="count"
                  stroke={theme.palette.primary.main}
                  fill={alpha(theme.palette.primary.main, 0.6)}
                  strokeWidth={2}
                  name="Responses"
                  isAnimationActive={true}
                  animationDuration={800}
                >
                  {distributionData.map((entry, index) => (
                    <Cell 
                      key={`area-${index}`} 
                      fill={alpha(entry.color || getColorForPosition(entry.value - 1, likertModule.steps), 0.7)}
                      stroke={entry.color || getColorForPosition(entry.value - 1, likertModule.steps)}
                    />
                  ))}
                </Area>
                {currentUserValue !== null && (
                  <ReferenceLine
                    x={currentUserValue}
                    stroke={theme.palette.secondary.main}
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    label={{ value: "Your response", position: "top", fill: theme.palette.secondary.main }}
                  />
                )}
                <RechartsTooltip 
                  formatter={formatTooltipValue} 
                  labelFormatter={formatTooltipLabel}
                  cursor={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
          
          {/* Labels for min and max values below the chart */}
          <Box sx={{ mt: 0.5, display: 'flex', justifyContent: 'space-between', px: 2 }}>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary">
                Minimum (1)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {renderHtmlContent(likertModule.minLabel)}
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" fontWeight="bold" color="text.secondary" align="right">
                Maximum ({likertModule.steps})
              </Typography>
              <Typography variant="body2" color="text.secondary" align="right">
                {renderHtmlContent(likertModule.maxLabel)}
              </Typography>
            </Box>
          </Box>
          
          {/* Display current user's opinion */}
          {currentUserValue !== null && (
            <Box sx={{ mt: 2, p: 1.5, bgcolor: alpha(theme.palette.secondary.light, 0.1), borderRadius: 1, border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}` }}>
              <Typography variant="body1" color="secondary.main" fontWeight="medium" fontSize={16}>
                Your opinion: {currentUserValue} {currentUserValue === 1 ? `(${renderHtmlContent(likertModule.minLabel)})` : 
                              currentUserValue === likertModule.steps ? `(${renderHtmlContent(likertModule.maxLabel)})` : ''}
              </Typography>
            </Box>
          )}
        </>
      );
    }
  };
  
  // Safe rendering of the debug info
  const renderDebugInfo = () => {
    if (!showDebug || isEditing || !likertModule) return null;
    
    return (
      <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
        <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
        <Typography variant="body2">
          Linked to: {likertModule.title || ''} ({likertModule.id || ''})
        </Typography>
        <Typography variant="body2">
          Distribution data: {distributionData.length > 0 
            ? JSON.stringify(
                distributionData.map(d => ({ value: d.value, count: d.count }))
              ) 
            : 'None'}
        </Typography>
        <Typography variant="body2">
          Your value: {currentUserValue !== null ? currentUserValue.toString() : 'None'}
        </Typography>
        <Typography variant="body2">
          Chart type: {chartType}
        </Typography>
      </Box>
    );
  };
  
  return (
    <BaseModule 
      module={module} 
      onDelete={onDelete}
      onUpdateId={onUpdateId}
      onUpdateModule={onUpdateModule}
      isEditing={isEditing}
      isDragging={isDragging}
      existingModuleIds={existingModuleIds}
      moduleValues={safeModuleValues}
      existingModules={existingModules}
      showDebug={showDebug}
    >
      {renderDistributionVisualization()}
      
      {!likertModule && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This module requires a Likert module to be linked. Please edit the module settings to select a Likert module.
        </Alert>
      )}
      
      {renderDebugInfo()}
    </BaseModule>
  );
};

// Helper functions
const getStepColor = (value: number, totalSteps: number, theme: any): string => {
  // Use the new gradient color function
  return getColorForPosition(value - 1, totalSteps);
};

const getStepLabel = (value: number, totalSteps: number, minLabel: string, maxLabel: string): string => {
  if (value === 1) return minLabel;
  if (value === totalSteps) return maxLabel;
  return '';
};

const generateNormalDistribution = (steps: number): Record<string, number> => {
  const distribution: Record<string, number> = {};
  const mean = (steps + 1) / 2;
  const stdDev = steps / 6;
  
  // Generate a normal bell curve
  for (let i = 1; i <= steps; i++) {
    // Calculate normal distribution value
    const factor = Math.exp(-0.5 * Math.pow((i - mean) / stdDev, 2));
    // Scale to get reasonable counts (5-15 responses)
    distribution[i.toString()] = Math.max(1, Math.floor(15 * factor));
  }
  
  return distribution;
};

export default FaceOfCrowdModule; 