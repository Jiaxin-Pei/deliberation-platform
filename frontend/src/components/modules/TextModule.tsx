import React from 'react';
import { 
  TextField, 
  Box, 
  Typography, 
  LinearProgress, 
  useTheme,
  alpha,
  InputAdornment,
  Tooltip
} from '@mui/material';
import BaseModule from './BaseModule';
import { TextModule as TextModuleType, ModuleBase } from '../../types/modules';
import { Info as InfoIcon } from '@mui/icons-material';
import { processModuleReferences } from '../../utils/moduleReferences';

interface TextModuleProps {
  module: TextModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  value?: string;
  onChange?: (value: string) => void;
  existingModuleIds?: string[];
  moduleValues?: Record<string, any>;
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

const TextModule: React.FC<TextModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  value = '',
  onChange,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  const textLength = value?.length || 0;
  
  // Calculate progress if min/max length is set
  const hasLengthConstraints = module.minLength || module.maxLength;
  const progressValue = module.maxLength 
    ? (textLength / module.maxLength) * 100
    : module.minLength && textLength >= module.minLength
      ? 100
      : module.minLength
        ? (textLength / module.minLength) * 100
        : 0;
  
  // Determine if current length meets requirements  
  const isLengthValid = 
    (!module.minLength || textLength >= module.minLength) &&
    (!module.maxLength || textLength <= module.maxLength);

  // Process module references in placeholder
  const processedPlaceholder = module.placeholder 
    ? processModuleReferences(module.placeholder, moduleValues, module.id)
    : "Enter your response...";

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange?.(e.target.value);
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
      <TextField
        fullWidth
        multiline
        minRows={3}
        maxRows={10}
        value={value || ''}
        onChange={handleChange}
        placeholder={processedPlaceholder}
        disabled={isEditing}
        InputProps={{
          sx: {
            bgcolor: 'background.paper',
          }
        }}
        helperText={
          module.minLength || module.maxLength ? (
            <Typography variant="caption" component="span">
              {textLength} characters
              {module.minLength ? ` (min: ${module.minLength})` : ''}
              {module.maxLength ? ` (max: ${module.maxLength})` : ''}
            </Typography>
          ) : null
        }
      />
      
      {/* Character count and progress */}
      {hasLengthConstraints && !isEditing && (
        <Box sx={{ mt: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="caption" color="text.secondary">
              {textLength} character{textLength !== 1 ? 's' : ''}
            </Typography>
            {module.maxLength && (
              <Typography 
                variant="caption" 
                color={textLength > module.maxLength ? "error" : "text.secondary"}
              >
                Max: {module.maxLength}
              </Typography>
            )}
          </Box>
          
          <LinearProgress 
            variant="determinate" 
            value={Math.min(progressValue, 100)}
            sx={{
              height: 4,
              borderRadius: 2,
              backgroundColor: alpha(theme.palette.primary.main, 0.1),
              '& .MuiLinearProgress-bar': {
                backgroundColor: isLengthValid 
                  ? theme.palette.success.main 
                  : textLength > (module.maxLength || 0)
                    ? theme.palette.error.main
                    : theme.palette.primary.main
              }
            }}
          />
        </Box>
      )}

      {showDebug && !isEditing && (
        <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
          <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
          <Typography variant="body2">Value: {value || "<empty>"}</Typography>
          <Typography variant="body2">Min: {module.minLength || "none"} / Max: {module.maxLength || "none"}</Typography>
          <Typography variant="body2">Valid: {isLengthValid ? "Yes" : "No"}</Typography>
        </Box>
      )}
    </BaseModule>
  );
};

export default TextModule; 