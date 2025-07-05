import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  FormControl,
  FormControlLabel,
  Switch,
  Stack,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Alert,
  Paper,
  useTheme,
  alpha,
  Chip,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Info as InfoIcon,
  Visibility as PreviewIcon,
  Home as LandingIcon,
  ExitToApp as ExitIcon,
} from '@mui/icons-material';

interface LandingExitPage {
  title: string;
  content: string;
  enabled: boolean;
  buttonText?: string;
  buttonUrl?: string;
  buttonEnabled?: boolean;
}

interface LandingExitConfigPanelProps {
  landingPage: LandingExitPage;
  exitPage: LandingExitPage;
  onUpdateLanding: (landingPage: LandingExitPage) => void;
  onUpdateExit: (exitPage: LandingExitPage) => void;
  selectedPageType?: 'landing' | 'exit';
}

const LandingExitConfigPanel: React.FC<LandingExitConfigPanelProps> = ({
  landingPage,
  exitPage,
  onUpdateLanding,
  onUpdateExit,
  selectedPageType,
}) => {
  const theme = useTheme();
  
  // Automatically expand the appropriate section based on selectedPageType
  const getInitialExpandedSections = () => {
    if (selectedPageType === 'landing') return ['landing'];
    if (selectedPageType === 'exit') return ['exit'];
    return ['landing']; // Default to landing if no specific type is selected
  };
  
  const [expandedSections, setExpandedSections] = useState<string[]>(getInitialExpandedSections());

  // Update expanded sections when selectedPageType changes
  useEffect(() => {
    if (selectedPageType === 'landing') {
      setExpandedSections(['landing']);
    } else if (selectedPageType === 'exit') {
      setExpandedSections(['exit']);
    }
  }, [selectedPageType]);

  const handleSectionToggle = (section: string) => {
    setExpandedSections(prev => 
      prev.includes(section) 
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  const handleLandingFieldChange = (field: string, value: any) => {
    const updatedLandingPage = { ...landingPage, [field]: value };
    onUpdateLanding(updatedLandingPage);
  };

  const handleExitFieldChange = (field: string, value: any) => {
    const updatedExitPage = { ...exitPage, [field]: value };
    onUpdateExit(updatedExitPage);
  };

  const renderLandingPageConfiguration = () => {
    // If specifically selected, show as a simple panel without accordion
    if (selectedPageType === 'landing') {
      return (
        <Box>
          <Stack spacing={3}>
            <FormControlLabel
              control={
                <Switch
                  checked={landingPage.enabled}
                  onChange={(e) => handleLandingFieldChange('enabled', e.target.checked)}
                />
              }
              label="Enable Landing Page"
            />
            
            {landingPage.enabled && (
              <>
                <TextField
                  fullWidth
                  label="Landing Page Title"
                  value={landingPage.title}
                  onChange={(e) => handleLandingFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the landing page"
                />
                
                <TextField
                  fullWidth
                  label="Landing Page Content"
                  value={landingPage.content}
                  onChange={(e) => handleLandingFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the landing page. HTML tags are supported."
                />
              </>
            )}
            
            {!landingPage.enabled && (
              <Alert severity="info" sx={{ mt: 2 }}>
                When disabled, participants will go directly to the first page of the deliberation.
              </Alert>
            )}
          </Stack>
        </Box>
      );
    }

    // Otherwise, show as accordion (for when both are shown in Landing & Exit tab)
    return (
      <Accordion 
        expanded={expandedSections.includes('landing')}
        onChange={() => handleSectionToggle('landing')}
        sx={{
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: 1,
          '&:before': { display: 'none' },
        }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LandingIcon color="primary" />
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Landing Page Settings
            </Typography>
            <Chip 
              label={landingPage.enabled ? 'Enabled' : 'Disabled'}
              size="small"
              color={landingPage.enabled ? 'success' : 'default'}
              variant="outlined"
            />
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={3}>
            <FormControlLabel
              control={
                <Switch
                  checked={landingPage.enabled}
                  onChange={(e) => handleLandingFieldChange('enabled', e.target.checked)}
                />
              }
              label="Enable Landing Page"
            />
            
            {landingPage.enabled && (
              <>
                <TextField
                  fullWidth
                  label="Landing Page Title"
                  value={landingPage.title}
                  onChange={(e) => handleLandingFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the landing page"
                />
                
                <TextField
                  fullWidth
                  label="Landing Page Content"
                  value={landingPage.content}
                  onChange={(e) => handleLandingFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the landing page. HTML tags are supported."
                />
              </>
            )}
            
            {!landingPage.enabled && (
              <Alert severity="info" sx={{ mt: 2 }}>
                When disabled, participants will go directly to the first page of the deliberation.
              </Alert>
            )}
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderExitPageConfiguration = () => {
    // If specifically selected, show as a simple panel without accordion
    if (selectedPageType === 'exit') {
      return (
        <Box>
          <Stack spacing={3}>
            <FormControlLabel
              control={
                <Switch
                  checked={exitPage.enabled}
                  onChange={(e) => handleExitFieldChange('enabled', e.target.checked)}
                />
              }
              label="Enable Exit Page"
            />
            
            {exitPage.enabled && (
              <>
                <TextField
                  fullWidth
                  label="Exit Page Title"
                  value={exitPage.title}
                  onChange={(e) => handleExitFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the exit page"
                />
                
                <TextField
                  fullWidth
                  label="Exit Page Content"
                  value={exitPage.content}
                  onChange={(e) => handleExitFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the exit page after submission. HTML tags are supported."
                />
                
                <Divider sx={{ my: 2 }} />
                
                <FormControlLabel
                  control={
                    <Switch
                      checked={exitPage.buttonEnabled || false}
                      onChange={(e) => handleExitFieldChange('buttonEnabled', e.target.checked)}
                    />
                  }
                  label="Enable Action Button"
                />
                
                {exitPage.buttonEnabled && (
                  <Stack spacing={2}>
                    <TextField
                      fullWidth
                      label="Button Text"
                      value={exitPage.buttonText || ''}
                      onChange={(e) => handleExitFieldChange('buttonText', e.target.value)}
                      size="small"
                      helperText="Text displayed on the button"
                      placeholder="e.g., Continue to Survey"
                    />
                    
                    <TextField
                      fullWidth
                      label="Button URL"
                      value={exitPage.buttonUrl || ''}
                      onChange={(e) => handleExitFieldChange('buttonUrl', e.target.value)}
                      size="small"
                      helperText="URL to redirect to when button is clicked"
                      placeholder="https://example.com/survey"
                    />
                  </Stack>
                )}
              </>
            )}
            
            {!exitPage.enabled && (
              <Alert severity="info" sx={{ mt: 2 }}>
                When disabled, participants will see a default thank you message after submission.
              </Alert>
            )}
          </Stack>
        </Box>
      );
    }

    // Otherwise, show as accordion (for when both are shown in Landing & Exit tab)
    return (
      <Accordion 
        expanded={expandedSections.includes('exit')}
        onChange={() => handleSectionToggle('exit')}
        sx={{
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: 1,
          '&:before': { display: 'none' },
        }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ExitIcon color="secondary" />
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Exit Page Settings
            </Typography>
            <Chip 
              label={exitPage.enabled ? 'Enabled' : 'Disabled'}
              size="small"
              color={exitPage.enabled ? 'success' : 'default'}
              variant="outlined"
            />
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={3}>
            <FormControlLabel
              control={
                <Switch
                  checked={exitPage.enabled}
                  onChange={(e) => handleExitFieldChange('enabled', e.target.checked)}
                />
              }
              label="Enable Exit Page"
            />
            
            {exitPage.enabled && (
              <>
                <TextField
                  fullWidth
                  label="Exit Page Title"
                  value={exitPage.title}
                  onChange={(e) => handleExitFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the exit page"
                />
                
                <TextField
                  fullWidth
                  label="Exit Page Content"
                  value={exitPage.content}
                  onChange={(e) => handleExitFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the exit page after submission. HTML tags are supported."
                />
                
                <Divider sx={{ my: 2 }} />
                
                <FormControlLabel
                  control={
                    <Switch
                      checked={exitPage.buttonEnabled || false}
                      onChange={(e) => handleExitFieldChange('buttonEnabled', e.target.checked)}
                    />
                  }
                  label="Enable Action Button"
                />
                
                {exitPage.buttonEnabled && (
                  <Stack spacing={2}>
                    <TextField
                      fullWidth
                      label="Button Text"
                      value={exitPage.buttonText || ''}
                      onChange={(e) => handleExitFieldChange('buttonText', e.target.value)}
                      size="small"
                      helperText="Text displayed on the button"
                      placeholder="e.g., Continue to Survey"
                    />
                    
                    <TextField
                      fullWidth
                      label="Button URL"
                      value={exitPage.buttonUrl || ''}
                      onChange={(e) => handleExitFieldChange('buttonUrl', e.target.value)}
                      size="small"
                      helperText="URL to redirect to when button is clicked"
                      placeholder="https://example.com/survey"
                    />
                  </Stack>
                )}
              </>
            )}
            
            {!exitPage.enabled && (
              <Alert severity="info" sx={{ mt: 2 }}>
                When disabled, participants will see a default thank you message after submission.
              </Alert>
            )}
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  return (
    <Box sx={{ p: 2 }}>
      <Stack spacing={2}>
        {selectedPageType && (
          <Box sx={{ 
            p: 2, 
            bgcolor: selectedPageType === 'landing' 
              ? alpha(theme.palette.primary.main, 0.04)
              : alpha(theme.palette.secondary.main, 0.04), 
            borderRadius: 1,
            border: selectedPageType === 'landing'
              ? `1px solid ${alpha(theme.palette.primary.main, 0.12)}`
              : `1px solid ${alpha(theme.palette.secondary.main, 0.12)}`
          }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              <InfoIcon fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
              {selectedPageType === 'landing' ? 'Landing Page Configuration' : 'Exit Page Configuration'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {selectedPageType === 'landing' 
                ? 'Configure the page that participants see before starting the deliberation.'
                : 'Configure the page that participants see after completing the deliberation.'
              }
            </Typography>
          </Box>
        )}
        
        {!selectedPageType && (
          <Box sx={{ 
            p: 2, 
            bgcolor: alpha(theme.palette.info.main, 0.04), 
            borderRadius: 1,
            border: `1px solid ${alpha(theme.palette.info.main, 0.12)}`
          }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              <InfoIcon fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
              Landing & Exit Page Configuration
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Configure the pages that participants see before starting and after completing the deliberation.
            </Typography>
          </Box>
        )}
        
        {/* Conditionally render only the selected page configuration */}
        {selectedPageType === 'landing' && renderLandingPageConfiguration()}
        {selectedPageType === 'exit' && renderExitPageConfiguration()}
        
        {/* Show both when no specific page is selected (from Landing & Exit tab) */}
        {!selectedPageType && (
          <>
            {renderLandingPageConfiguration()}
            {renderExitPageConfiguration()}
          </>
        )}
      </Stack>
    </Box>
  );
};

export default LandingExitConfigPanel; 