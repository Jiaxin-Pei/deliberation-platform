import React, { useMemo } from 'react';
import { 
  FormControl,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Radio,
  RadioGroup,
  FormHelperText,
  Box,
  Chip,
  Typography,
  useTheme,
  alpha,
  Paper,
  Grid
} from '@mui/material';
import BaseModule from './BaseModule';
import { SelectModule as SelectModuleType, ModuleBase } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';

interface SelectModuleProps {
  module: SelectModuleType;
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

const SelectModule: React.FC<SelectModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  isDisabled = false,
  value = module.multiple ? [] : '',
  onChange,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  
  // Generate a seed for randomization that changes each time the page loads
  const generateRandomSeed = (): number => {
    // Create a seed that will be different each time the participant opens the page
    // This ensures truly random ordering for each visit
    const timestamp = Date.now();
    const random = Math.random() * 10000;
    const moduleHash = module.id.split('').reduce((hash, char) => {
      return ((hash << 5) - hash) + char.charCodeAt(0);
    }, 0);
    
    return Math.abs(Math.floor(timestamp + random + moduleHash));
  };

  // Seeded random number generator (Linear Congruential Generator)
  const seededRandom = (seed: number) => {
    let currentSeed = seed;
    return () => {
      currentSeed = (currentSeed * 1664525 + 1013904223) % Math.pow(2, 32);
      return currentSeed / Math.pow(2, 32);
    };
  };

  // Fisher-Yates shuffle with seeded random
  const shuffleWithSeed = (array: string[], seed: number): string[] => {
    const shuffled = [...array];
    const random = seededRandom(seed);
    
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    return shuffled;
  };

  // Get options in the correct order (randomized or original)
  // Use useMemo to ensure the order is stable within a single page session
  // but different each time the component mounts (page reload)
  const orderedOptions = useMemo(() => {
    if (module.randomizeOptions && !isEditing) {
      // Generate a new random order each time the page loads
      const seed = generateRandomSeed();
      return shuffleWithSeed(module.options, seed);
    }
    return module.options;
  }, [module.options, module.randomizeOptions, module.id, isEditing]); // Re-run when these dependencies change
  
  // Process module references in options
  const processedOptions = orderedOptions.map(option => 
    processModuleReferences(option, moduleValues, module.id)
  );
  
  const handleSingleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(event.target.value);
  };
  
  const handleMultipleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const optionValue = event.target.value;
    
    // If option isn't selected yet, add it (up to maxSelections)
    if (!value.includes(optionValue)) {
      if (module.maxSelections && value.length >= module.maxSelections) {
        // Can't select more than maxSelections
        return;
      }
      onChange?.([...value, optionValue]);
    } else {
      // If option is already selected, remove it
      onChange?.(value.filter((v: string) => v !== optionValue));
    }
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
      <FormControl component="fieldset" fullWidth disabled={isEditing || isDisabled}>
        {module.multiple ? (
          <FormGroup>
            {processedOptions.map((option, index) => {
              const originalOption = orderedOptions[index];
              return (
                <FormControlLabel
                  key={`${module.id}-${originalOption}-${index}`}
                  control={
                    <Checkbox 
                      checked={Array.isArray(value) && value.includes(originalOption)}
                      onChange={handleMultipleChange}
                      value={originalOption}
                      disabled={
                        isEditing || isDisabled || Boolean(
                          module.maxSelections && 
                          Array.isArray(value) && 
                          value.length >= module.maxSelections && 
                          !value.includes(originalOption)
                        )
                      }
                    />
                  }
                  label={<span dangerouslySetInnerHTML={{ __html: option }} />}
                />
              );
            })}
            
            {module.maxSelections && (
              <FormHelperText>
                {Array.isArray(value) ? String(value.length) : '0'} of {module.maxSelections} selected
              </FormHelperText>
            )}
          </FormGroup>
        ) : (
          <RadioGroup
            value={value}
            onChange={handleSingleChange}
          >
            {processedOptions.map((option, index) => {
              const originalOption = orderedOptions[index];
              return (
                <FormControlLabel
                  key={`${module.id}-${originalOption}-${index}`}
                  value={originalOption}
                  control={<Radio />}
                  label={<span dangerouslySetInnerHTML={{ __html: option }} />}
                />
              );
            })}
          </RadioGroup>
        )}
      </FormControl>
      
      {!isEditing && value && (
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
            Selection Summary
          </Typography>
          
          {module.multiple ? (
            <Grid container spacing={1}>
              {Array.isArray(value) && value.length > 0 ? (
                value.map((selected, i) => (
                  <Grid item key={i}>
                    <Chip 
                      label={selected} 
                      size="small"
                      color="primary"
                      variant="outlined"
                    />
                  </Grid>
                ))
              ) : (
                <Grid item>
                  <Typography variant="body2" color="text.secondary" fontStyle="italic">
                    No options selected
                  </Typography>
                </Grid>
              )}
            </Grid>
          ) : (
            <Typography variant="body1">
              {value ? value : (
                <Typography variant="body2" color="text.secondary" fontStyle="italic">
                  No option selected
                </Typography>
              )}
            </Typography>
          )}
        </Paper>
      )}
      
      {showDebug && !isEditing && (
        <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
          <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
          <Typography variant="body2">Multiple: {module.multiple ? 'Yes' : 'No'}</Typography>
          {module.multiple && module.maxSelections && <Typography variant="body2">Max Selections: {module.maxSelections}</Typography>}
          {module.multiple && !module.maxSelections && <Typography variant="body2">Max Selections: Unlimited</Typography>}
          <Typography variant="body2">Options: {module.options.length}</Typography>
          <Typography variant="body2">Randomize Options: {module.randomizeOptions ? 'Yes (New order each page load)' : 'No'}</Typography>
          {module.randomizeOptions && (
            <Typography variant="body2" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Original order: [{module.options.join(', ')}]<br />
              Current order: [{orderedOptions.join(', ')}]<br />
              <em>Note: Order will be different on page reload</em>
            </Typography>
          )}
          <Typography variant="body2">
            Selected: {Array.isArray(value) ? String(value.length) : (value ? '1' : 'None')}
          </Typography>
          {value && Array.isArray(value) && value.length > 0 && (
            <Box sx={{ mt: 1 }}>
              <Typography variant="body2">Selected Values:</Typography>
              <Box component="ul" sx={{ mt: 0.5, pl: 2 }}>
                {value.map((val, idx) => (
                  <Typography component="li" key={idx} variant="body2">
                    {val}
                  </Typography>
                ))}
              </Box>
            </Box>
          )}
        </Box>
      )}
    </BaseModule>
  );
};

export default SelectModule; 