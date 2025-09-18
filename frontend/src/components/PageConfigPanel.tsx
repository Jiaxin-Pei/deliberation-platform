import React, { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
  Select,
  MenuItem,
  InputLabel,
  Stack,
  Chip,
  Divider,
  IconButton,
  Alert,
  Tooltip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Paper,
  useTheme,
  alpha,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Info as InfoIcon,
  ExpandMore as ExpandMoreIcon,
  Save as SaveIcon,
  Refresh as ResetIcon,
} from '@mui/icons-material';
import { Page, PageDisplayMode } from '../types/modules';

interface PageConfigPanelProps {
  page: Page;
  onUpdate: (updatedPage: Page) => void;
  existingPages: Page[];
  moduleCount: number;
}

const PageConfigPanel: React.FC<PageConfigPanelProps> = ({
  page,
  onUpdate,
  existingPages,
  moduleCount,
}) => {
  const theme = useTheme();
  const [expandedSections, setExpandedSections] = useState<string[]>(['basic', 'info']);

  const handleSectionToggle = (section: string) => {
    setExpandedSections(prev => 
      prev.includes(section) 
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  const handleFieldChange = (field: string, value: any) => {
    // Normalize string fields: convert empty strings to undefined if the original value was undefined
    let normalizedValue = value;
    if (typeof value === 'string' && value.trim() === '') {
      const originalValue = (page as any)[field];
      // If the original value was undefined, keep it as undefined when empty
      if (originalValue === undefined) {
        normalizedValue = undefined;
      }
    }
    
    const updatedPage = { ...page, [field]: normalizedValue } as Page;
    onUpdate(updatedPage);
  };

  // Check if the current page ID is unique
  const isPageIdDuplicate = (id: string) => {
    // Don't flag as duplicate if it's the same as the current page's original ID
    return existingPages.some(p => p.id === id && p !== page);
  };

  const renderBasicConfiguration = () => (
    <Accordion 
      expanded={expandedSections.includes('basic')}
      onChange={() => handleSectionToggle('basic')}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          Basic Settings
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          <TextField
            fullWidth
            label="Page Title"
            value={page.title}
            onChange={(e) => handleFieldChange('title', e.target.value)}
            size="small"
            helperText="The title displayed for this page in the navigation"
          />
          
          <TextField
            fullWidth
            label="Page ID"
            value={page.id}
            onChange={(e) => handleFieldChange('id', e.target.value.replace(/[^a-z0-9_-]/g, ''))}
            size="small"
            error={isPageIdDuplicate(page.id)}
            helperText={
              isPageIdDuplicate(page.id) 
                ? "This ID is already in use. Please choose a unique identifier."
                : "Unique identifier for this page. Used for system references and navigation."
            }
            InputProps={{
              endAdornment: (
                <Tooltip title="This ID is used to uniquely identify this page in the system">
                  <InfoIcon color={isPageIdDuplicate(page.id) ? "error" : "info"} sx={{ cursor: 'help', ml: 1 }} />
                </Tooltip>
              )
            }}
          />
          
          <TextField
            fullWidth
            label="Page Order"
            type="number"
            value={page.order}
            onChange={(e) => handleFieldChange('order', parseInt(e.target.value) || 0)}
            size="small"
            helperText="The order in which this page appears in the sequence"
            inputProps={{ min: 0, max: 100 }}
          />
          
          <FormControl fullWidth size="small" sx={{ mt: 1 }}>
            <InputLabel>Display Mode</InputLabel>
            <Select
              value={page.displayMode || 'all-at-once'}
              onChange={(e) => handleFieldChange('displayMode', e.target.value as PageDisplayMode)}
              label="Display Mode"
            >
              <MenuItem value="all-at-once">All at Once</MenuItem>
              <MenuItem value="one-by-one">One by One</MenuItem>
            </Select>
            <FormHelperText>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="caption">
                  {page.displayMode === 'one-by-one' 
                    ? 'Modules will be displayed one at a time with navigation controls'
                    : 'All modules will be displayed simultaneously on the page'
                  }
                </Typography>
                <Tooltip title="All at Once: Shows all modules on the page at the same time (default). One by One: Shows modules individually with back/next navigation controls to highlight each module.">
                  <InfoIcon color="info" sx={{ fontSize: '0.875rem', cursor: 'help' }} />
                </Tooltip>
              </Box>
            </FormHelperText>
          </FormControl>

          <FormControlLabel
            control={
              <Switch
                checked={page.randomizeModules || false}
                onChange={(e) => handleFieldChange('randomizeModules', e.target.checked)}
              />
            }
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="body2">Randomize Module Order</Typography>
                <Tooltip title="When enabled, the modules on this page will be displayed in a random order for each participant">
                  <InfoIcon color="info" sx={{ fontSize: '1rem', cursor: 'help' }} />
                </Tooltip>
              </Box>
            }
            sx={{ mt: 1 }}
          />
          
          <TextField
            fullWidth
            label="Minimum Time on Page (seconds)"
            type="number"
            value={page.minimumTimeSeconds || ''}
            onChange={(e) => handleFieldChange('minimumTimeSeconds', e.target.value ? parseInt(e.target.value) || 0 : undefined)}
            size="small"
            helperText="If set, participants must spend at least this many seconds on the page before they can continue. Leave blank for no minimum time requirement."
            inputProps={{ min: 0, max: 3600 }}
            InputProps={{
              endAdornment: (
                <Tooltip title="Minimum time participants must spend on this page before they can proceed to the next page">
                  <InfoIcon color="info" sx={{ cursor: 'help', ml: 1 }} />
                </Tooltip>
              )
            }}
          />
        </Stack>
      </AccordionDetails>
    </Accordion>
  );

  const renderPageInfo = () => (
    <Accordion 
      expanded={expandedSections.includes('info')}
      onChange={() => handleSectionToggle('info')}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          Page Information
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          <Box sx={{ 
            p: 2, 
            bgcolor: alpha(theme.palette.primary.main, 0.04), 
            borderRadius: 1,
            border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`
          }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Page Statistics
            </Typography>
            <Stack spacing={1}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Page Number:</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {page.order + 1}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Module Count:</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {moduleCount}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Page ID:</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace' }}>
                  {page.id}
                </Typography>
              </Box>
              {page.minimumTimeSeconds && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Minimum Time:</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {page.minimumTimeSeconds}s ({Math.floor(page.minimumTimeSeconds / 60)}m {page.minimumTimeSeconds % 60}s)
                  </Typography>
                </Box>
              )}
            </Stack>
          </Box>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );

  return (
    <Box sx={{ p: 2 }}>
      <Stack spacing={2}>
        {renderBasicConfiguration()}
        {renderPageInfo()}
      </Stack>
    </Box>
  );
};

export default PageConfigPanel; 