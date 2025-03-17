import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Typography, 
  Slider, 
  TextField, 
  Stack, 
  Paper, 
  useTheme, 
  alpha,
  Grid,
  Chip
} from '@mui/material';
import BaseModule from './BaseModule';
import { DistributionModule as DistributionModuleType, ModuleBase } from '../../types/modules';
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
  
  // Process module references in options
  const processedOptions = module.options.map(option => 
    processModuleReferences(option, moduleValues, module.id)
  );
  
  // Initialize state for point allocation
  const [points, setPoints] = useState<Record<string, number>>({});
  const [remainingPoints, setRemainingPoints] = useState(module.totalPoints);
  
  // Initialize points from value prop or empty object
  useEffect(() => {
    if (value && Object.keys(value).length > 0) {
      setPoints(value);
      
      // Calculate remaining points
      const usedPoints = Object.values(value).reduce((sum, val) => sum + (val || 0), 0);
      setRemainingPoints(Math.max(0, module.totalPoints - usedPoints));
    } else {
      // Initialize with zero points for each option
      const initialPoints: Record<string, number> = {};
      module.options.forEach(option => {
        initialPoints[option] = 0;
      });
      setPoints(initialPoints);
      setRemainingPoints(module.totalPoints);
    }
  }, [value, module.options, module.totalPoints]);
  
  // Handle point allocation changes
  const handlePointChange = (option: string, newValue: number) => {
    if (isEditing || !onChange) return;
    
    // Calculate the difference from current value
    const currentValue = points[option] || 0;
    const difference = newValue - currentValue;
    
    // Check if we have enough remaining points
    if (difference > remainingPoints) {
      // Not enough points left, adjust to max possible
      newValue = currentValue + remainingPoints;
    }
    
    // Update points for this option
    const newPoints = { ...points, [option]: newValue };
    setPoints(newPoints);
    
    // Update remaining points
    const newRemaining = remainingPoints - (newValue - currentValue);
    setRemainingPoints(newRemaining);
    
    // Call onChange with updated points
    onChange(newPoints);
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
      moduleValues={moduleValues}
      existingModules={existingModules}
    >
      <Box sx={{ mb: 2 }}>
        <Typography variant="body1" gutterBottom>
          Distribute {module.totalPoints} points among the following options:
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Remaining points: {remainingPoints}
        </Typography>
      </Box>
      
      <Stack spacing={3}>
        {module.options.map((option, index) => (
          <Paper
            key={option}
            variant="outlined"
            sx={{ 
              p: 2,
              borderColor: points[option] > 0 ? alpha(theme.palette.primary.main, 0.3) : undefined,
              bgcolor: points[option] > 0 ? alpha(theme.palette.primary.light, 0.05) : undefined
            }}
          >
            <Typography 
              variant="body1" 
              gutterBottom
              dangerouslySetInnerHTML={{ __html: processedOptions[index] }}
              sx={{ fontWeight: points[option] > 0 ? 500 : 400 }}
            />
            
            <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
              <Slider
                value={points[option] || 0}
                onChange={(_, newValue) => handlePointChange(option, newValue as number)}
                min={0}
                max={module.totalPoints}
                disabled={isEditing}
                sx={{ 
                  flexGrow: 1, 
                  mr: 2,
                  '& .MuiSlider-thumb': {
                    width: 16,
                    height: 16,
                  }
                }}
              />
              <TextField
                value={points[option] || 0}
                onChange={(e) => {
                  const newValue = parseInt(e.target.value) || 0;
                  handlePointChange(option, newValue);
                }}
                type="number"
                InputProps={{ 
                  inputProps: { min: 0, max: module.totalPoints } 
                }}
                disabled={isEditing}
                size="small"
                sx={{ width: 70 }}
              />
            </Box>
          </Paper>
        ))}
      </Stack>
      
      {!isEditing && Object.keys(points).some(key => points[key] > 0) && (
        <Paper 
          elevation={0}
          sx={{
            mt: 3,
            p: 2,
            borderRadius: theme.shape.borderRadius,
            backgroundColor: alpha(theme.palette.primary.light, 0.05),
            borderColor: alpha(theme.palette.primary.main, 0.1),
            border: '1px solid',
          }}
        >
          <Typography variant="subtitle2" color="primary.main" gutterBottom>
            Your Distribution
          </Typography>
          
          <Grid container spacing={1}>
            {module.options.filter(option => points[option] > 0).map((option, index) => (
              <Grid item key={index}>
                <Chip 
                  label={`${option}: ${points[option]} points`} 
                  color="primary"
                  variant="outlined"
                  size="small"
                />
              </Grid>
            ))}
          </Grid>
          
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Total allocated: {module.totalPoints - remainingPoints} of {module.totalPoints} points
          </Typography>
        </Paper>
      )}
      
      {showDebug && !isEditing && (
        <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
          <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
          <Typography variant="body2">Total Points: {module.totalPoints}</Typography>
          <Typography variant="body2">Options: {module.options.length}</Typography>
          <Typography variant="body2">Allocated: {module.totalPoints - remainingPoints} points</Typography>
          <Typography variant="body2">Remaining: {remainingPoints} points</Typography>
        </Box>
      )}
    </BaseModule>
  );
};

export default DistributionModule; 