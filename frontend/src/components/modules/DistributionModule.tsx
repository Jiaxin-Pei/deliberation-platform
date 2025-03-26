import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Typography, 
  Paper, 
  useTheme, 
  alpha,
  Chip,
  Tooltip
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
  TooltipProps
} from 'recharts';
import BaseModule from './BaseModule';
import { DistributionModule as DistributionModuleType, ModuleBase, LikertModule } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';

interface DistributionModuleProps {
  module: DistributionModuleType;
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

interface DistributionData {
  value: number | string;
  count: number;
  label?: string;
}

const DistributionModule: React.FC<DistributionModuleProps> = ({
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
  
  // Custom tooltip formatter functions with proper typing
  const formatTooltipValue = (value: number, name: string): [string, string] => {
    return [`${value} responses`, 'Count'];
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
      label += ` (${likertModule.minLabel})`;
    } else if (index === likertModule.steps - 1) {
      label += ` (${likertModule.maxLabel})`;
    }
    
    return label;
  };
  
  // Find the source Likert module from existingModules
  useEffect(() => {
    if (module.sourceLikertModule && existingModules.length > 0) {
      const sourceModule = existingModules.find(
        m => m.id === module.sourceLikertModule && m.type === 'likert'
      );
      
      if (sourceModule) {
        // Type assertion after verification
        const likertSourceModule: LikertModule = { 
          id: sourceModule.id,
          type: 'likert',  // Explicitly set the type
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
  }, [module.sourceLikertModule, existingModules]);
  
  // Generate distribution data from module values or initial distribution
  useEffect(() => {
    if (!likertModule) return;
    
    // For debugging
    console.log("DistributionModule data:", {
      likertModule,
      moduleValues,
      initialDistribution: module.initialDistribution,
      isEditing
    });
    
    // Get current user's response if available
    if (moduleValues[likertModule.id] !== undefined) {
      const userValue = moduleValues[likertModule.id];
      console.log("User value found:", userValue);
      
      // Make sure we're dealing with a number, not an object
      if (typeof userValue === 'number') {
        setCurrentUserValue(userValue);
      } else if (typeof userValue === 'object' && userValue !== null && 'value' in userValue) {
        // Handle case where it's an object with a value property
        const numValue = Number(userValue.value);
        if (!isNaN(numValue)) {
          setCurrentUserValue(numValue);
        }
      }
    }
    
    // Step 1: Create an array with all possible values (1 to steps)
    const totalSteps = likertModule.steps;
    const initialData: DistributionData[] = Array.from({ length: totalSteps }, (_, i) => ({
      value: i + 1,
      count: 0,
      label: i === 0 ? likertModule.minLabel : 
             i === totalSteps - 1 ? likertModule.maxLabel : 
             ''
    }));
    
    // Step 2: Use initial distribution data if available and we're in preview/editing mode
    if (module.initialDistribution && (isEditing || !moduleValues._responses)) {
      console.log("Using initial distribution:", module.initialDistribution);
      Object.entries(module.initialDistribution).forEach(([key, count]) => {
        const index = parseInt(key) - 1;
        if (index >= 0 && index < initialData.length) {
          initialData[index].count = count;
        }
      });
    }
    
    // Step 3: Add real response data if available (from moduleValues._responses)
    if (moduleValues._responses && moduleValues._responses[likertModule.id]) {
      console.log("Found real responses:", moduleValues._responses[likertModule.id]);
      const responses = moduleValues._responses[likertModule.id];
      
      // Count responses for each value
      if (Array.isArray(responses)) {
        responses.forEach((response: any) => {
          // Extract the number value safely
          let numValue: number;
          if (typeof response === 'number') {
            numValue = response;
          } else if (typeof response === 'object' && response !== null && 'value' in response) {
            numValue = Number(response.value);
          } else if (typeof response === 'string') {
            numValue = Number(response);
          } else {
            console.log("Skipping invalid response:", response);
            return; // Skip this response if we can't get a number
          }
          
          const index = numValue - 1;
          if (!isNaN(index) && index >= 0 && index < initialData.length) {
            initialData[index].count += 1;
          } else {
            console.log("Invalid index for response:", { numValue, index });
          }
        });
      }
    } else {
      // Special case for preview mode - generate some sample data if no initial distribution
      if (isEditing && !module.initialDistribution) {
        console.log("Creating sample data for preview");
        // Create bell-curve-like sample data
        const middle = Math.floor(totalSteps / 2);
        for (let i = 0; i < totalSteps; i++) {
          // Create more values in the middle, fewer at the edges
          const distance = Math.abs(i - middle);
          const factor = 1 - (distance / totalSteps);
          initialData[i].count = Math.max(1, Math.floor(10 * factor * factor));
        }
      }
    }
    
    console.log("Final distribution data:", initialData);
    setDistributionData(initialData);
  }, [likertModule, moduleValues, module.initialDistribution, isEditing]);
  
  // Render the distribution plot
  const renderDistributionPlot = () => {
    if (!likertModule || module.showDistributionPlot === false) return null;
    
    // Make sure we have valid values for min/max labels
    const minLabel = likertModule.minLabel || 'Minimum';
    const maxLabel = likertModule.maxLabel || 'Maximum';
    
    // Check if we have any data to display
    const hasData = distributionData.some(item => item.count > 0);
    if (!hasData && !isEditing) {
      return (
        <Paper variant="outlined" sx={{ p: 3, mb: 3, textAlign: 'center' }}>
          <Typography variant="subtitle1" color="text.secondary">
            No opinion data available yet
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            As more people respond, the distribution of opinions will be shown here.
          </Typography>
        </Paper>
      );
    }
    
    return (
      <Paper
        variant="outlined"
        sx={{ p: 2, mb: 3 }}
      >
        <Typography variant="subtitle1" gutterBottom>
          Current Opinion Distribution
        </Typography>
        
        <Box sx={{ width: '100%', height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={distributionData}
              margin={{ top: 20, right: 30, left: 20, bottom: 30 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="value" type="number" domain={[1, likertModule.steps]}>
                <Label value="Opinion Scale" offset={-10} position="insideBottom" />
              </XAxis>
              <YAxis>
                <Label value="Number of Responses" angle={-90} position="insideLeft" />
              </YAxis>
              <Bar 
                dataKey="count"
                fill={theme.palette.primary.main}
                name="Responses"
              />
              {currentUserValue !== null && (
                <ReferenceLine
                  x={currentUserValue}
                  stroke={theme.palette.secondary.main}
                  strokeWidth={2}
                  strokeDasharray="3 3"
                  label={{ value: "Your response", position: "top", fill: theme.palette.secondary.main }}
                />
              )}
              <Legend verticalAlign="top" height={36} />
              <RechartsTooltip 
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div style={{ 
                        backgroundColor: 'white', 
                        padding: '10px', 
                        border: '1px solid #ccc',
                        borderRadius: '4px'
                      }}>
                        <p style={{ margin: 0 }}>{formatTooltipLabel(label)}</p>
                        <p style={{ margin: 0, color: theme.palette.primary.main }}>
                          Responses: {payload[0].value}
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </Box>
        
        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between' }}>
          <Typography variant="caption" color="text.secondary">
            {minLabel}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {maxLabel}
          </Typography>
        </Box>
        
        {currentUserValue !== null && (
          <Box sx={{ mt: 2, display: 'flex', alignItems: 'center' }}>
            <Box sx={{ 
              width: 12, 
              height: 12, 
              bgcolor: theme.palette.secondary.main,
              borderRadius: '50%',
              mr: 1
            }} />
            <Typography variant="body2">
              Your response: {currentUserValue}
            </Typography>
          </Box>
        )}
      </Paper>
    );
  };
  
  // Make sure we're not passing raw objects directly to React
  const safeModuleValues = Object.fromEntries(
    Object.entries(moduleValues).map(([key, value]) => {
      // Handle deeply nested objects including arrays containing objects
      const processValue = (val: any): any => {
        if (val === null || val === undefined) return '';
        if (typeof val !== 'object') return val;
        if (Array.isArray(val)) {
          return val.map(item => processValue(item));
        }
        return JSON.stringify(val);
      };
      
      return [key, processValue(value)];
    })
  );
  
  // Sanitize any potential objects that might be passed directly as children
  const sanitizeForReact = (element: React.ReactNode): React.ReactNode => {
    // If it's already a React element, return it as is
    if (React.isValidElement(element)) {
      return element;
    }
    
    // Handle null or undefined
    if (element === null || element === undefined) {
      return null;
    }
    
    // Handle primitive types
    if (typeof element !== 'object') {
      return element;
    }
    
    // For objects, stringify them
    try {
      return JSON.stringify(element);
    } catch (e) {
      return '[Object]';
    }
  };
  
  // Safe rendering of the debug info to prevent object rendering issues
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
      {renderDistributionPlot()}
      
      {!likertModule && (
        <Box sx={{ p: 2, bgcolor: alpha(theme.palette.warning.light, 0.1), borderRadius: 1, border: '1px solid', borderColor: alpha(theme.palette.warning.main, 0.3) }}>
          <Typography variant="body2" color="warning.dark">
            This module requires a Likert module to be linked. Please edit the module settings to select a Likert module.
          </Typography>
        </Box>
      )}
      
      {renderDebugInfo()}
    </BaseModule>
  );
};

export default DistributionModule; 