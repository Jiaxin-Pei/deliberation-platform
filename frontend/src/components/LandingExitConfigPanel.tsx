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
  Select,
  MenuItem,
  InputLabel,
  Radio,
  RadioGroup,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import TextFieldWithPopupEditor from './common/TextFieldWithPopupEditor';
import {
  ExpandMore as ExpandMoreIcon,
  Info as InfoIcon,
  Visibility as PreviewIcon,
  Home as LandingIcon,
  ExitToApp as ExitIcon,
  Security as SecurityIcon,
  Public as PublicIcon,
  Group as GroupIcon,
  Person as PersonIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as GenerateIcon,
} from '@mui/icons-material';
import { v4 as uuidv4 } from 'uuid';

interface UrlArgument {
  id: string;
  name: string;
  variable: string;
}

interface LandingExitPage {
  title: string;
  content: string;
  enabled: boolean;
  buttonText?: string;
  buttonUrl?: string;
  buttonEnabled?: boolean;
  buttonUrlArgs?: UrlArgument[];
}

interface AccessControlGroup {
  id: string;
  name: string;
  code: string;
}

interface AccessControl {
  type: 'public' | 'group_code' | 'individual_participation_code';
  groups: AccessControlGroup[];
}

interface LandingExitConfigPanelProps {
  landingPage: LandingExitPage;
  exitPage: LandingExitPage;
  accessControl: AccessControl;
  onUpdateLanding: (landingPage: LandingExitPage) => void;
  onUpdateExit: (exitPage: LandingExitPage) => void;
  onUpdateAccessControl: (accessControl: AccessControl) => void;
  selectedPageType?: 'landing' | 'exit';
  modules?: any[];
}

const LandingExitConfigPanel: React.FC<LandingExitConfigPanelProps> = ({
  landingPage,
  exitPage,
  accessControl,
  onUpdateLanding,
  onUpdateExit,
  onUpdateAccessControl,
  selectedPageType,
  modules = [],
}) => {
  const theme = useTheme();
  
  // Automatically expand the appropriate section based on selectedPageType
  const getInitialExpandedSections = () => {
    if (selectedPageType === 'landing') return ['landing'];
    if (selectedPageType === 'exit') return ['exit'];
    return ['landing']; // Default to landing if no specific type is selected
  };
  
  const [expandedSections, setExpandedSections] = useState<string[]>(getInitialExpandedSections());
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<AccessControlGroup | null>(null);
  const [groupFormData, setGroupFormData] = useState({ name: '', code: '' });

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

  // URL Arguments management
  const handleAddUrlArgument = () => {
    const newArg: UrlArgument = {
      id: uuidv4(),
      name: '',
      variable: 'session_id'
    };
    const updatedArgs = [...(exitPage.buttonUrlArgs || []), newArg];
    handleExitFieldChange('buttonUrlArgs', updatedArgs);
  };

  const handleUpdateUrlArgument = (id: string, field: 'name' | 'variable', value: string) => {
    // Validate URL parameter name format
    if (field === 'name') {
      // Replace spaces with underscores
      value = value.replace(/\s+/g, '_');
      // Allow only alphanumeric characters, underscores, and hyphens
      // Remove any invalid characters
      value = value.replace(/[^a-zA-Z0-9_-]/g, '');
      // Ensure it doesn't start with a number
      if (value && /^[0-9]/.test(value)) {
        value = '_' + value;
      }
      // Limit length to prevent overly long parameter names
      if (value.length > 50) {
        value = value.substring(0, 50);
      }
    }
    
    const updatedArgs = (exitPage.buttonUrlArgs || []).map(arg =>
      arg.id === id ? { ...arg, [field]: value } : arg
    );
    handleExitFieldChange('buttonUrlArgs', updatedArgs);
  };

  // Check for duplicate parameter names
  const getDuplicateParameterNames = (): string[] => {
    const args = exitPage.buttonUrlArgs || [];
    const names = args.map(arg => arg.name).filter(name => name);
    const duplicates: string[] = [];
    const seen = new Set<string>();
    
    names.forEach(name => {
      if (seen.has(name) && !duplicates.includes(name)) {
        duplicates.push(name);
      }
      seen.add(name);
    });
    
    return duplicates;
  };

  const handleRemoveUrlArgument = (id: string) => {
    const updatedArgs = (exitPage.buttonUrlArgs || []).filter(arg => arg.id !== id);
    handleExitFieldChange('buttonUrlArgs', updatedArgs);
  };

  // Validate URL parameter name
  const isValidParameterName = (name: string): boolean => {
    return /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(name) && name.length <= 50;
  };

  // Available variables for URL arguments
  const getAvailableVariables = () => {
    const baseVariables = [
      { value: 'session_id', label: 'Session ID', description: 'Unique participant session identifier (e.g., sess_12345)' },
      { value: 'vote', label: 'Final Vote', description: 'Participant\'s final vote choice (e.g., agree, disagree)' },
      { value: 'opinion_text', label: 'Opinion Text', description: 'Open-text response from participant' },
      { value: 'created_at', label: 'Submission Time', description: 'ISO timestamp when response was submitted' },
      { value: 'participation_url', label: 'Participation URL', description: 'Full URL where participant accessed the deliberation' },
      { value: 'access_type', label: 'Access Type', description: 'Access method: public, group_code, or individual_participation_code' },
      { value: 'group_name', label: 'Group Code', description: 'Access code entered by participant (if using group access)' },
      { value: 'participation_code', label: 'Participation Code', description: 'Individual participation code (if applicable)' },
      { value: 'page_visits', label: 'Page Visits', description: 'JSON data of page visit timestamps' },
    ];

    // Add module-specific variables
    const moduleVariables = modules.map((module) => ({
      value: `module_${module.id}`,
      label: `${module.title || module.question || 'Module'} Response`,
      description: `Participant's response to: ${module.title || module.question || module.id} (${module.type} module)`,
    }));

    return [...baseVariables, ...moduleVariables];
  };

  const handleAccessControlFieldChange = (field: string, value: any) => {
    const updatedAccessControl = { ...accessControl, [field]: value };
    onUpdateAccessControl(updatedAccessControl);
  };

  // Group management functions
  const generateCode = () => {
    const adjectives = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliet'];
    const numbers = Math.floor(Math.random() * 9000) + 1000;
    const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    return `${adjective}${numbers}`;
  };

  const openGroupDialog = (group?: AccessControlGroup) => {
    if (group) {
      setEditingGroup(group);
      setGroupFormData({ name: group.name, code: group.code });
    } else {
      setEditingGroup(null);
      setGroupFormData({ name: '', code: generateCode() });
    }
    setGroupDialogOpen(true);
  };

  const closeGroupDialog = () => {
    setGroupDialogOpen(false);
    setEditingGroup(null);
    setGroupFormData({ name: '', code: '' });
  };

  const saveGroup = () => {
    if (!groupFormData.name.trim() || !groupFormData.code.trim()) return;

    let updatedGroups = [...accessControl.groups];
    
    if (editingGroup) {
      // Update existing group
      const index = updatedGroups.findIndex(g => g.id === editingGroup.id);
      if (index !== -1) {
        updatedGroups[index] = {
          ...editingGroup,
          name: groupFormData.name.trim(),
          code: groupFormData.code.trim(),
        };
      }
    } else {
      // Add new group
      const newGroup: AccessControlGroup = {
        id: uuidv4(),
        name: groupFormData.name.trim(),
        code: groupFormData.code.trim(),
      };
      updatedGroups.push(newGroup);
    }

    handleAccessControlFieldChange('groups', updatedGroups);
    closeGroupDialog();
  };

  const deleteGroup = (groupId: string) => {
    const updatedGroups = accessControl.groups.filter(g => g.id !== groupId);
    handleAccessControlFieldChange('groups', updatedGroups);
  };

  const renderAccessControlSection = () => (
    <Box>
      <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600 }}>
        <SecurityIcon fontSize="small" sx={{ verticalAlign: 'middle', mr: 1 }} />
        Access Control
      </Typography>
      
      <FormControl sx={{ mb: 3 }}>
        <RadioGroup
          value={accessControl.type}
          onChange={(e) => handleAccessControlFieldChange('type', e.target.value)}
        >
          <FormControlLabel
            value="public"
            control={<Radio />}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PublicIcon fontSize="small" />
                <Box>
                  <Typography variant="body2">Public Access</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Anyone with the link can participate
                  </Typography>
                </Box>
              </Box>
            }
          />
          <FormControlLabel
            value="group_code"
            control={<Radio />}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <GroupIcon fontSize="small" />
                <Box>
                  <Typography variant="body2">Group Participation Codes</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Participants need to enter a group code to access
                  </Typography>
                </Box>
              </Box>
            }
          />
          <FormControlLabel
            value="individual_participation_code"
            control={<Radio />}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PersonIcon fontSize="small" />
                <Box>
                  <Typography variant="body2">Individual Participation Codes</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Each participant has a unique code managed through participant management
                  </Typography>
                </Box>
              </Box>
            }
          />
        </RadioGroup>
      </FormControl>
      
      {accessControl.type === 'group_code' && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Participation Groups
            </Typography>
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={() => openGroupDialog()}
              variant="outlined"
            >
              Add Group
            </Button>
          </Box>
          
          {accessControl.groups.length === 0 ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              No groups configured. Add a group to enable code-based access control.
            </Alert>
          ) : (
            <List sx={{ bgcolor: 'background.paper', borderRadius: 1, border: `1px solid ${theme.palette.divider}` }}>
              {accessControl.groups.map((group, index) => (
                <ListItem key={group.id} divider={index < accessControl.groups.length - 1}>
                  <ListItemText
                    primary={group.name}
                    secondary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace', bgcolor: 'grey.100', px: 1, py: 0.5, borderRadius: 0.5 }}>
                          {group.code}
                        </Typography>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <IconButton 
                      size="small" 
                      onClick={() => openGroupDialog(group)}
                      sx={{ mr: 0.5 }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton 
                      size="small" 
                      onClick={() => deleteGroup(group.id)}
                      color="error"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
        </Box>
      )}
      
      {accessControl.type === 'individual_participation_code' && (
        <Box>
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
              Individual Participation Codes
            </Typography>
            <Typography variant="body2">
              Each participant will have a unique participation code. You can manage participants and their codes through the 
              <strong> Participant Management</strong> section after creating this deliberation.
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Participants will need to enter their individual code to access the deliberation.
            </Typography>
          </Alert>
        </Box>
      )}
    </Box>
  );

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
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Landing Page Title"
                  value={landingPage.title}
                  onChange={(e) => handleLandingFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the landing page"
                />
                
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Landing Page Content"
                  value={landingPage.content}
                  onChange={(e) => handleLandingFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the landing page. HTML tags are supported."
                  supportHtml={true}
                />
                
                <Divider sx={{ my: 2 }} />
                
                {renderAccessControlSection()}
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
            {landingPage.enabled && accessControl.type === 'group_code' && (
              <Chip 
                label={`${accessControl.groups.length} Group${accessControl.groups.length !== 1 ? 's' : ''}`}
                size="small"
                color="warning"
                variant="outlined"
              />
            )}
            {landingPage.enabled && accessControl.type === 'individual_participation_code' && (
              <Chip 
                label="Individual Codes"
                size="small"
                color="info"
                variant="outlined"
              />
            )}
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
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Landing Page Title"
                  value={landingPage.title}
                  onChange={(e) => handleLandingFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the landing page"
                />
                
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Landing Page Content"
                  value={landingPage.content}
                  onChange={(e) => handleLandingFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the landing page. HTML tags are supported."
                  supportHtml={true}
                />
                
                <Divider sx={{ my: 2 }} />
                
                {renderAccessControlSection()}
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
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Exit Page Title"
                  value={exitPage.title}
                  onChange={(e) => handleExitFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the exit page"
                />
                
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Exit Page Content"
                  value={exitPage.content}
                  onChange={(e) => handleExitFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the exit page after submission. HTML tags are supported."
                  supportHtml={true}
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
                    <TextFieldWithPopupEditor
                      fullWidth
                      label="Button Text"
                      value={exitPage.buttonText || ''}
                      onChange={(e) => handleExitFieldChange('buttonText', e.target.value)}
                      size="small"
                      helperText="Text displayed on the button"
                      placeholder="e.g., Continue to Survey"
                    />
                    
                    <TextFieldWithPopupEditor
                      fullWidth
                      label="Button URL"
                      value={exitPage.buttonUrl || ''}
                      onChange={(e) => handleExitFieldChange('buttonUrl', e.target.value)}
                      size="small"
                      helperText="URL to redirect to when button is clicked"
                      placeholder="https://example.com/survey"
                    />

                    {/* URL Arguments Configuration */}
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          URL Arguments
                        </Typography>
                        <Button
                          size="small"
                          startIcon={<AddIcon />}
                          onClick={handleAddUrlArgument}
                          variant="outlined"
                        >
                          Add Argument
                        </Button>
                      </Box>
                      
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Add URL parameters that will be populated with participant data when redirecting. 
                        Empty values will be replaced with "unknown".
                      </Typography>

                      {(exitPage.buttonUrlArgs || []).length === 0 ? (
                        <Alert severity="info" sx={{ mb: 2 }}>
                          No URL arguments configured. Click "Add Argument" to add parameters to your redirect URL.
                        </Alert>
                      ) : (
                        <>
                          {(exitPage.buttonUrlArgs || []).some(arg => !arg.name || !arg.name.trim()) && (
                            <Alert severity="error" sx={{ mb: 2 }}>
                              <Typography variant="body2">
                                <strong>Required:</strong> All URL arguments must have a parameter name before you can save.
                              </Typography>
                            </Alert>
                          )}
                          <Stack spacing={2}>
                          {(exitPage.buttonUrlArgs || []).map((arg) => (
                            <Paper key={arg.id} sx={{ p: 2, border: `1px solid ${theme.palette.divider}` }}>
                              <Stack spacing={2}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <Typography variant="subtitle2">URL Argument</Typography>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleRemoveUrlArgument(arg.id)}
                                    color="error"
                                  >
                                    <DeleteIcon />
                                  </IconButton>
                                </Box>
                                
                                <TextField
                                  fullWidth
                                  label="Parameter Name"
                                  value={arg.name}
                                  onChange={(e) => handleUpdateUrlArgument(arg.id, 'name', e.target.value)}
                                  size="small"
                                  helperText="Letters, numbers, underscores, and hyphens only (e.g., 'userId', 'response_data')"
                                  placeholder="e.g., user_id"
                                  error={arg.name ? !isValidParameterName(arg.name) || getDuplicateParameterNames().includes(arg.name) : false}
                                />
                                
                                <FormControl fullWidth size="small">
                                  <InputLabel>Variable</InputLabel>
                                  <Select
                                    value={arg.variable}
                                    onChange={(e) => handleUpdateUrlArgument(arg.id, 'variable', e.target.value)}
                                    label="Variable"
                                  >
                                    {getAvailableVariables().map((variable) => (
                                      <MenuItem key={variable.value} value={variable.value}>
                                        <Box>
                                          <Typography variant="body2">{variable.label}</Typography>
                                          <Typography variant="caption" color="text.secondary">
                                            {variable.description}
                                          </Typography>
                                        </Box>
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                        </>
                      )}

                      {(exitPage.buttonUrlArgs || []).length > 0 && (
                        <>
                          <Alert severity="info" sx={{ mt: 2 }}>
                            <Typography variant="body2" sx={{ mb: 1 }}>
                              <strong>Example URL:</strong>
                            </Typography>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                              {exitPage.buttonUrl || 'https://example.com/survey'}
                              {(exitPage.buttonUrlArgs || []).some(arg => arg.name && isValidParameterName(arg.name)) && '?'}
                              {(exitPage.buttonUrlArgs || [])
                                .filter(arg => arg.name && isValidParameterName(arg.name))
                                .reduce((acc: string[], arg, index, array) => {
                                  // Only include the first occurrence of each parameter name
                                  const isFirstOccurrence = array.findIndex(a => a.name === arg.name) === index;
                                  if (isFirstOccurrence) {
                                    acc.push(`${acc.length > 0 ? '&' : ''}${arg.name}={${arg.variable || 'unknown'}}`);
                                  }
                                  return acc;
                                }, [])
                                .join('')}
                            </Typography>
                          </Alert>
                          
                          {(exitPage.buttonUrlArgs || []).some(arg => arg.name && !isValidParameterName(arg.name)) && (
                            <Alert severity="warning" sx={{ mt: 1 }}>
                              <Typography variant="body2">
                                <strong>Warning:</strong> Some parameter names contain invalid characters and will be excluded from the URL.
                              </Typography>
                            </Alert>
                          )}
                          
                          {getDuplicateParameterNames().length > 0 && (
                            <Alert severity="error" sx={{ mt: 1 }}>
                              <Typography variant="body2">
                                <strong>Error:</strong> Duplicate parameter names detected: {getDuplicateParameterNames().join(', ')}. 
                                Only the first occurrence of each name will be used.
                              </Typography>
                            </Alert>
                          )}
                        </>
                      )}
                    </Box>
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

    // Otherwise, show as accordion (for when multiple sections are shown)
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
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Exit Page Title"
                  value={exitPage.title}
                  onChange={(e) => handleExitFieldChange('title', e.target.value)}
                  size="small"
                  helperText="The title displayed on the exit page"
                />
                
                <TextFieldWithPopupEditor
                  fullWidth
                  label="Exit Page Content"
                  value={exitPage.content}
                  onChange={(e) => handleExitFieldChange('content', e.target.value)}
                  multiline
                  rows={6}
                  size="small"
                  helperText="The content displayed on the exit page after submission. HTML tags are supported."
                  supportHtml={true}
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
                    <TextFieldWithPopupEditor
                      fullWidth
                      label="Button Text"
                      value={exitPage.buttonText || ''}
                      onChange={(e) => handleExitFieldChange('buttonText', e.target.value)}
                      size="small"
                      helperText="Text displayed on the button"
                      placeholder="e.g., Continue to Survey"
                    />
                    
                    <TextFieldWithPopupEditor
                      fullWidth
                      label="Button URL"
                      value={exitPage.buttonUrl || ''}
                      onChange={(e) => handleExitFieldChange('buttonUrl', e.target.value)}
                      size="small"
                      helperText="URL to redirect to when button is clicked"
                      placeholder="https://example.com/survey"
                    />

                    {/* URL Arguments Configuration */}
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          URL Arguments
                        </Typography>
                        <Button
                          size="small"
                          startIcon={<AddIcon />}
                          onClick={handleAddUrlArgument}
                          variant="outlined"
                        >
                          Add Argument
                        </Button>
                      </Box>
                      
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Add URL parameters that will be populated with participant data when redirecting. 
                        Empty values will be replaced with "unknown".
                      </Typography>

                      {(exitPage.buttonUrlArgs || []).length === 0 ? (
                        <Alert severity="info" sx={{ mb: 2 }}>
                          No URL arguments configured. Click "Add Argument" to add parameters to your redirect URL.
                        </Alert>
                      ) : (
                        <>
                          {(exitPage.buttonUrlArgs || []).some(arg => !arg.name || !arg.name.trim()) && (
                            <Alert severity="error" sx={{ mb: 2 }}>
                              <Typography variant="body2">
                                <strong>Required:</strong> All URL arguments must have a parameter name before you can save.
                              </Typography>
                            </Alert>
                          )}
                          <Stack spacing={2}>
                          {(exitPage.buttonUrlArgs || []).map((arg) => (
                            <Paper key={arg.id} sx={{ p: 2, border: `1px solid ${theme.palette.divider}` }}>
                              <Stack spacing={2}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <Typography variant="subtitle2">URL Argument</Typography>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleRemoveUrlArgument(arg.id)}
                                    color="error"
                                  >
                                    <DeleteIcon />
                                  </IconButton>
                                </Box>
                                
                                <TextField
                                  fullWidth
                                  label="Parameter Name"
                                  value={arg.name}
                                  onChange={(e) => handleUpdateUrlArgument(arg.id, 'name', e.target.value)}
                                  size="small"
                                  helperText="Letters, numbers, underscores, and hyphens only (e.g., 'userId', 'response_data')"
                                  placeholder="e.g., user_id"
                                  error={arg.name ? !isValidParameterName(arg.name) || getDuplicateParameterNames().includes(arg.name) : false}
                                />
                                
                                <FormControl fullWidth size="small">
                                  <InputLabel>Variable</InputLabel>
                                  <Select
                                    value={arg.variable}
                                    onChange={(e) => handleUpdateUrlArgument(arg.id, 'variable', e.target.value)}
                                    label="Variable"
                                  >
                                    {getAvailableVariables().map((variable) => (
                                      <MenuItem key={variable.value} value={variable.value}>
                                        <Box>
                                          <Typography variant="body2">{variable.label}</Typography>
                                          <Typography variant="caption" color="text.secondary">
                                            {variable.description}
                                          </Typography>
                                        </Box>
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                        </>
                      )}

                      {(exitPage.buttonUrlArgs || []).length > 0 && (
                        <>
                          <Alert severity="info" sx={{ mt: 2 }}>
                            <Typography variant="body2" sx={{ mb: 1 }}>
                              <strong>Example URL:</strong>
                            </Typography>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                              {exitPage.buttonUrl || 'https://example.com/survey'}
                              {(exitPage.buttonUrlArgs || []).some(arg => arg.name && isValidParameterName(arg.name)) && '?'}
                              {(exitPage.buttonUrlArgs || [])
                                .filter(arg => arg.name && isValidParameterName(arg.name))
                                .reduce((acc: string[], arg, index, array) => {
                                  // Only include the first occurrence of each parameter name
                                  const isFirstOccurrence = array.findIndex(a => a.name === arg.name) === index;
                                  if (isFirstOccurrence) {
                                    acc.push(`${acc.length > 0 ? '&' : ''}${arg.name}={${arg.variable || 'unknown'}}`);
                                  }
                                  return acc;
                                }, [])
                                .join('')}
                            </Typography>
                          </Alert>
                          
                          {(exitPage.buttonUrlArgs || []).some(arg => arg.name && !isValidParameterName(arg.name)) && (
                            <Alert severity="warning" sx={{ mt: 1 }}>
                              <Typography variant="body2">
                                <strong>Warning:</strong> Some parameter names contain invalid characters and will be excluded from the URL.
                              </Typography>
                            </Alert>
                          )}
                          
                          {getDuplicateParameterNames().length > 0 && (
                            <Alert severity="error" sx={{ mt: 1 }}>
                              <Typography variant="body2">
                                <strong>Error:</strong> Duplicate parameter names detected: {getDuplicateParameterNames().join(', ')}. 
                                Only the first occurrence of each name will be used.
                              </Typography>
                            </Alert>
                          )}
                        </>
                      )}
                    </Box>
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
                ? 'Configure the page that participants see before starting the deliberation, including access control.'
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
              Configure the pages that participants see, as well as access control for this deliberation.
            </Typography>
          </Box>
        )}
        
        {/* Conditionally render only the selected page configuration */}
        {selectedPageType === 'landing' && renderLandingPageConfiguration()}
        {selectedPageType === 'exit' && renderExitPageConfiguration()}
        
        {/* Show all when no specific page is selected */}
        {!selectedPageType && (
          <>
            {renderLandingPageConfiguration()}
            {renderExitPageConfiguration()}
          </>
        )}
      </Stack>

      {/* Group Management Dialog */}
      <Dialog open={groupDialogOpen} onClose={closeGroupDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingGroup ? 'Edit Group' : 'Add New Group'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              label="Group Name"
              value={groupFormData.name}
              onChange={(e) => setGroupFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Survey Panel A"
              helperText="A descriptive name for this group"
            />
            
            <Box>
              <TextField
                fullWidth
                label="Participation Code"
                value={groupFormData.code}
                onChange={(e) => setGroupFormData(prev => ({ ...prev, code: e.target.value }))}
                placeholder="ALPHA1234"
                helperText="The code participants will enter to access this group"
                InputProps={{
                  style: { fontFamily: 'monospace' },
                  endAdornment: (
                    <IconButton 
                      onClick={() => setGroupFormData(prev => ({ ...prev, code: generateCode() }))}
                      title="Generate new code"
                    >
                      <GenerateIcon />
                    </IconButton>
                  ),
                }}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeGroupDialog}>Cancel</Button>
          <Button 
            onClick={saveGroup} 
            variant="contained"
            disabled={!groupFormData.name.trim() || !groupFormData.code.trim()}
          >
            {editingGroup ? 'Save Changes' : 'Add Group'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default LandingExitConfigPanel; 