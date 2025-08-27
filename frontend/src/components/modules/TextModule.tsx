import React, { useRef, useEffect } from 'react';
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
import { processModuleReferencesPlainText } from '../../utils/moduleReferences';

interface TextModuleProps {
  module: TextModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  isDisabled?: boolean;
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
  isDisabled = false,
  value = '',
  onChange,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  const textLength = value?.length || 0;
  const textFieldRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const lastFocusedRef = useRef<boolean>(false);
  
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

  // Process module references in placeholder (always resolve references)
  const processedPlaceholder = module.placeholder 
    ? processModuleReferencesPlainText(module.placeholder, moduleValues, module.id)
    : "Enter your response...";

  // Auto-populate with the placeholder text when:
  // 1. There is a placeholder that's not the default
  // 2. The current value is empty
  // 3. We're not in editing mode
  useEffect(() => {
    if (
      !isEditing && 
      module.placeholder && 
      processedPlaceholder !== "Enter your response..." && 
      !value && 
      onChange
    ) {
      onChange(processedPlaceholder);
    }
  }, [processedPlaceholder, isEditing, value, onChange, module.placeholder]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange?.(e.target.value);
    // Mark that this field was recently focused
    lastFocusedRef.current = true;
  };

  // Effect to scroll back to the text field after blur, primarily for mobile
  useEffect(() => {
    // Function to handle blur event
    const handleBlur = () => {
      // If this text field was the last one focused, scroll back to it
      if (lastFocusedRef.current && textFieldRef.current && !isEditing) {
        // Small delay to allow virtual keyboard to close on mobile
        setTimeout(() => {
          // Only do this on mobile devices
          if (window.innerWidth <= 768 && textFieldRef.current) {
            // Scroll back to the text field with a small offset for better visibility
            const yOffset = -100; 
            const y = textFieldRef.current.getBoundingClientRect().top + window.pageYOffset + yOffset;
            window.scrollTo({ top: y, behavior: 'smooth' });
          }
          lastFocusedRef.current = false;
        }, 100);
      }
    };

    // Add blur listener to the text field
    const textArea = textAreaRef.current;
    if (textArea) {
      textArea.addEventListener('blur', handleBlur);
      
      // Clean up
      return () => {
        textArea.removeEventListener('blur', handleBlur);
      };
    }
  }, [isEditing]);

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
      <Box ref={textFieldRef}>
        <TextField
          fullWidth
          multiline
          minRows={3}
          maxRows={10}
          value={value || ''}
          onChange={handleChange}
          placeholder={processedPlaceholder}
          disabled={isEditing || isDisabled}
          InputProps={{
            sx: {
              bgcolor: 'background.paper',
            },
            inputRef: textAreaRef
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
      </Box>
      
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
          <Typography variant="body2">Placeholder: {processedPlaceholder}</Typography>
        </Box>
      )}
    </BaseModule>
  );
};

export default TextModule; 