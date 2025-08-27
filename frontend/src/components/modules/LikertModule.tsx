import React from 'react';
import { 
  Box,
  FormControl,
  FormControlLabel,
  Radio,
  RadioGroup,
  Typography,
  useTheme,
  alpha,
  Paper,
  Grid
} from '@mui/material';
import BaseModule from './BaseModule';
import { LikertModule as LikertModuleType, ModuleBase } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';

interface LikertModuleProps {
  module: LikertModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  isDisabled?: boolean;
  value?: any;
  onChange?: (value: any) => void;
  existingModuleIds?: string[];
  moduleValues?: Record<string, any>;
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

const LikertModule: React.FC<LikertModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  isDisabled = false,
  value = '',
  onChange,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  
  // Process min and max labels for module references
  const processedMinLabel = processModuleReferences(module.minLabel, moduleValues, module.id);
  const processedMaxLabel = processModuleReferences(module.maxLabel, moduleValues, module.id);
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isEditing) return;
    onChange?.(e.target.value);
  };
  
  // Determine if value should be displayed (not null/undefined/empty string)
  const shouldDisplayValue = value !== null && value !== undefined && value !== '' && value !== 0;
  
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
      <FormControl component="fieldset" fullWidth>
        <RadioGroup
          value={value}
          onChange={handleChange}
          name={`likert-${module.id}`}
          sx={{ 
            display: 'flex', 
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 2,
            overflowX: { xs: 'auto', sm: 'visible' },
            pb: { xs: 1, sm: 0 },
            '&::-webkit-scrollbar': {
              height: '4px'
            },
            '&::-webkit-scrollbar-thumb': {
              backgroundColor: theme.palette.divider,
              borderRadius: '4px'
            }
          }}
        >
          {Array.from({ length: module.steps }).map((_, index) => {
            const scaleValue = String(index + 1);
            
            return (
              <FormControlLabel
                key={index}
                value={scaleValue}
                control={
                  <Radio 
                    disabled={isEditing || isDisabled}
                    sx={{
                      color: theme.palette.text.secondary,
                      '&.Mui-checked': {
                        color: theme.palette.primary.main,
                      },
                      padding: { xs: '4px', sm: '8px' },
                    }}
                  />
                }
                label={
                  <Typography 
                    variant="body2" 
                    align="center"
                    sx={{ 
                      fontWeight: value === scaleValue ? 500 : 400,
                      fontSize: { xs: '0.75rem', sm: '0.875rem' }
                    }}
                  >
                    {scaleValue}
                  </Typography>
                }
                labelPlacement="bottom"
                disabled={isEditing || isDisabled}
                sx={{
                  margin: 0,
                  flexDirection: 'column',
                  alignItems: 'center',
                  minWidth: { xs: '32px', sm: '40px' },
                  flexShrink: 0
                }}
              />
            );
          })}
        </RadioGroup>
        
        <Box 
          sx={{ 
            display: 'flex', 
            justifyContent: 'space-between',
            mt: 1,
          }}
        >
          <Typography
            variant="body2"
            sx={{
              color: theme.palette.text.secondary,
              textAlign: 'left',
              maxWidth: '45%',
            }}
            dangerouslySetInnerHTML={{ __html: processedMinLabel }}
          />
          <Typography 
            variant="body2" 
            sx={{
              color: theme.palette.text.secondary,
              textAlign: 'right',
              maxWidth: '45%',
            }}
            dangerouslySetInnerHTML={{ __html: processedMaxLabel }}
          />
        </Box>
      </FormControl>
      
      {/* Display selected rating only when a real selection has been made */}
      {!isEditing && shouldDisplayValue && (
        <Paper 
          elevation={0}
          sx={{
            mt: 2,
            p: 2,
            borderRadius: theme.shape.borderRadius,
            backgroundColor: alpha(theme.palette.primary.light, 0.05),
            borderColor: alpha(theme.palette.primary.main, 0.1),
            border: '1px solid',
          }}
        >
          <Typography variant="subtitle2" color="primary.main" gutterBottom>
            Your Response
          </Typography>
          <Grid container spacing={1} alignItems="center">
            <Grid item>
              <Typography variant="body1">
                Rating: {value} of {module.steps}
              </Typography>
            </Grid>
          </Grid>
        </Paper>
      )}
      
      {showDebug && !isEditing && (
        <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
          <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
          <Typography variant="body2">Steps: {module.steps} points</Typography>
          <Typography variant="body2">Selected Value: {value || 'None'}</Typography>
          <Typography variant="body2">Min Label: {module.minLabel}</Typography>
          <Typography variant="body2">Max Label: {module.maxLabel}</Typography>
        </Box>
      )}
    </BaseModule>
  );
};

export default LikertModule; 