import React from 'react';
import {
  Box,
  TextField,
  FormControlLabel,
  Checkbox,
  Typography,
  Grid,
  Alert,
  Card,
  CardContent,
  Divider
} from '@mui/material';

interface CodeGenerationConfig {
  length: number;
  use_letters: boolean;
  use_numbers: boolean;
  use_lowercase: boolean;
  use_uppercase: boolean;
  custom_chars?: string;
  exclude_chars?: string;
}

interface ParticipationCodeConfigProps {
  config: CodeGenerationConfig;
  onChange: (config: CodeGenerationConfig) => void;
  showPreview?: boolean;
}

const ParticipationCodeConfig: React.FC<ParticipationCodeConfigProps> = ({
  config,
  onChange,
  showPreview = true
}) => {
  
  const updateConfig = (updates: Partial<CodeGenerationConfig>) => {
    onChange({ ...config, ...updates });
  };
  
  const generateSampleCode = (cfg: CodeGenerationConfig): string => {
    try {
      let chars = '';
      
      if (cfg.custom_chars) {
        chars = cfg.custom_chars;
      } else {
        if (cfg.use_numbers) chars += '0123456789';
        if (cfg.use_letters) {
          if (cfg.use_uppercase) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
          if (cfg.use_lowercase) chars += 'abcdefghijklmnopqrstuvwxyz';
        }
      }
      
      if (cfg.exclude_chars) {
        chars = chars.split('').filter(c => !cfg.exclude_chars!.includes(c)).join('');
      }
      
      if (!chars) return 'No characters available';
      
      return Array.from({ length: cfg.length }, () => 
        chars[Math.floor(Math.random() * chars.length)]
      ).join('');
    } catch (error) {
      return 'Invalid configuration';
    }
  };
  
  return (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Code Length"
            type="number"
            inputProps={{ min: 4, max: 32 }}
            value={config.length}
            onChange={(e) => updateConfig({
              length: Math.max(4, Math.min(32, parseInt(e.target.value) || 6))
            })}
            helperText="Code length must be between 4 and 32 characters"
          />
        </Grid>
        
        <Grid item xs={12}>
          <Typography variant="h6" gutterBottom>
            Character Types
          </Typography>
          
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={config.use_numbers}
                  onChange={(e) => updateConfig({
                    use_numbers: e.target.checked
                  })}
                />
              }
              label="Numbers (0-9)"
            />
            
            <FormControlLabel
              control={
                <Checkbox
                  checked={config.use_letters}
                  onChange={(e) => updateConfig({
                    use_letters: e.target.checked
                  })}
                />
              }
              label="Letters"
            />
            
            {config.use_letters && (
              <Box sx={{ ml: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={config.use_uppercase}
                      onChange={(e) => updateConfig({
                        use_uppercase: e.target.checked
                      })}
                    />
                  }
                  label="Uppercase (A-Z)"
                />
                
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={config.use_lowercase}
                      onChange={(e) => updateConfig({
                        use_lowercase: e.target.checked
                      })}
                    />
                  }
                  label="Lowercase (a-z)"
                />
              </Box>
            )}
          </Box>
        </Grid>
        
        <Grid item xs={12}>
          <Divider sx={{ my: 2 }} />
          <Typography variant="h6" gutterBottom>
            Advanced Options
          </Typography>
        </Grid>
        
        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Custom Characters (Optional)"
            value={config.custom_chars || ''}
            onChange={(e) => updateConfig({
              custom_chars: e.target.value
            })}
            helperText="If specified, only these characters will be used (overrides character type settings)"
            placeholder="ABC123"
          />
        </Grid>
        
        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Exclude Characters (Optional)"
            value={config.exclude_chars || ''}
            onChange={(e) => updateConfig({
              exclude_chars: e.target.value
            })}
            helperText="Characters to exclude from generation (useful to avoid confusion)"
            placeholder="0O1lI"
          />
        </Grid>
        
        {showPreview && (
          <Grid item xs={12}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Preview
                </Typography>
                <Typography variant="body1" sx={{ 
                  fontFamily: 'monospace', 
                  fontSize: '1.2rem',
                  backgroundColor: 'grey.100',
                  padding: 1,
                  borderRadius: 1,
                  textAlign: 'center'
                }}>
                  {generateSampleCode(config)}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                  This is a sample code based on your configuration. Click regenerate to see different examples.
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        )}
        
        {/* Validation warnings */}
        {!config.use_numbers && !config.use_letters && !config.custom_chars && (
          <Grid item xs={12}>
            <Alert severity="error">
              You must select at least one character type or provide custom characters.
            </Alert>
          </Grid>
        )}
        
        {config.use_letters && !config.use_uppercase && !config.use_lowercase && !config.custom_chars && (
          <Grid item xs={12}>
            <Alert severity="warning">
              You have enabled letters but haven't selected uppercase or lowercase. Please select at least one.
            </Alert>
          </Grid>
        )}
        
        {config.custom_chars && config.custom_chars.length < 2 && (
          <Grid item xs={12}>
            <Alert severity="warning">
              Custom character set should contain at least 2 characters for proper code generation.
            </Alert>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default ParticipationCodeConfig; 