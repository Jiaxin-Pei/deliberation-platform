import React, { useState, useEffect } from 'react';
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
import { Module, ModuleBase, TextModule, LikertModule, SelectModule, PlainTextModule, DistributionModule, AIChatbotModule, FaceOfCrowdModule, CommentVotingModule, SeedComment } from '../types/modules';
import ModuleReferenceInput, { ModuleOption } from './common/ModuleReferenceInput';
import ActionConditionConfig from './ActionConditionConfig';

interface ModuleConfigPanelProps {
  module: Module;
  onUpdate: (updatedModule: Module) => void;
  existingModules: Module[];
  pageIndex: number;
  apiKeys?: Record<string, string>;
}

const ModuleConfigPanel: React.FC<ModuleConfigPanelProps> = ({
  module,
  onUpdate,
  existingModules,
  pageIndex,
  apiKeys = {},
}) => {
  const theme = useTheme();
  const [expandedSections, setExpandedSections] = useState<string[]>([
    'basic', 
    'text', 
    'likert', 
    'select', 
    'plaintext', 
    'distribution', 
    'ai_chatbot', 
    'face_of_crowd', 
    'comment_voting',
    'action_conditions'
  ]);
  const [newOption, setNewOption] = useState('');
  const [newSeedComment, setNewSeedComment] = useState('');
  const [duplicateAttemptMessage, setDuplicateAttemptMessage] = useState<string>('');

  // Auto-clear duplicate attempt message after 3 seconds
  useEffect(() => {
    if (duplicateAttemptMessage) {
      const timer = setTimeout(() => {
        setDuplicateAttemptMessage('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [duplicateAttemptMessage]);

  const moduleOptions: ModuleOption[] = existingModules.map(m => ({
    id: m.id,
    title: m.title,
    type: m.type
  }));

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
      const originalValue = (module as any)[field];
      // If the original value was undefined, keep it as undefined when empty
      if (originalValue === undefined) {
        normalizedValue = undefined;
      }
    }
    
    // Special handling for module ID to prevent duplicate ID issues
    if (field === 'id') {
      // Don't update if the new ID would create a duplicate
      if (isModuleIdDuplicate(normalizedValue)) {
        // Still create the module object for validation display, but don't call onUpdate
        return;
      }
    }
    
    // Debug logging for seed comments
    if (field === 'seedComments') {
      console.log('🔄 Updating seed comments field:', normalizedValue);
    }
    
    const updatedModule = { ...module, [field]: normalizedValue } as Module;
    
    // Debug logging for the updated module
    if (field === 'seedComments') {
      console.log('🔄 Updated module with seed comments:', updatedModule);
    }
    
    onUpdate(updatedModule);
  };

  // Check if the current module ID is unique
  const isModuleIdDuplicate = (id: string) => {
    // Don't flag as duplicate if it's the same as the current module's original ID
    return existingModules.some(m => m.id === id && m !== module);
  };

  const handleNestedFieldChange = (field: string, nestedField: string, value: any) => {
    const updatedModule = {
      ...module,
      [field]: {
        ...((module as any)[field] || {}),
        [nestedField]: value
      }
    } as Module;
    onUpdate(updatedModule);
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
            label="Title"
            value={module.title}
            onChange={(e) => handleFieldChange('title', e.target.value)}
            size="small"
          />
          
          <TextField
            fullWidth
            label="Module ID"
            value={module.id}
            onChange={(e) => {
              const newId = e.target.value.replace(/[^a-z0-9_]/g, '');
              // Only update if it's not a duplicate or if it's empty (to allow clearing)
              if (!isModuleIdDuplicate(newId) || newId.trim() === '') {
                handleFieldChange('id', newId);
                setDuplicateAttemptMessage(''); // Clear any previous duplicate message
              } else if (newId.trim() !== '' && isModuleIdDuplicate(newId)) {
                // Show user-friendly message when they try to type a duplicate ID
                const existingModule = existingModules.find(m => m.id === newId && m !== module);
                if (existingModule) {
                  setDuplicateAttemptMessage(`Cannot use "${newId}" - it's already used by "${existingModule.title}"`);
                }
              }
            }}
            size="small"
            error={isModuleIdDuplicate(module.id)}
            helperText={
              isModuleIdDuplicate(module.id) 
                ? "This ID is already in use. Please choose a unique identifier."
                : "Unique identifier for referencing this module. Used in system prompts and other text fields with {moduleId} syntax."
            }
            InputProps={{
              endAdornment: (
                <Tooltip title="This ID can be used in system prompts and other text fields with {moduleId} syntax to include participant responses">
                  <InfoIcon color={isModuleIdDuplicate(module.id) ? "error" : "info"} sx={{ cursor: 'help', ml: 1 }} />
                </Tooltip>
              )
            }}
          />
          
          {/* Show duplicate attempt message */}
          {duplicateAttemptMessage && (
            <Alert severity="warning" sx={{ mt: 1, mb: 1 }}>
              {duplicateAttemptMessage}
            </Alert>
          )}
          
          <ModuleReferenceInput
            fullWidth
            label="Description"
            value={module.description || ''}
            onChange={(value) => handleFieldChange('description', value)}
            multiline
            rows={2}
            size="small"
            moduleOptions={moduleOptions}
            helperText="You can reference other modules using {module_id} syntax"
          />
          
          <FormControlLabel
            control={
              <Switch
                checked={module.required}
                onChange={(e) => handleFieldChange('required', e.target.checked)}
              />
            }
            label="Required"
            sx={{ display: module.type === 'ai_chatbot' ? 'none' : 'flex' }}
          />
        </Stack>
      </AccordionDetails>
    </Accordion>
  );

  const renderTextModuleConfig = () => {
    if (module.type !== 'text') return null;
    const textModule = module as TextModule;

    return (
      <Accordion 
        expanded={expandedSections.includes('text')}
        onChange={() => handleSectionToggle('text')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Text Input Settings
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <ModuleReferenceInput
              fullWidth
              label="Placeholder Text"
              value={textModule.placeholder || ''}
              onChange={(value) => handleFieldChange('placeholder', value)}
              size="small"
              moduleOptions={moduleOptions}
            />
            
            <TextField
              fullWidth
              label="Minimum Length"
              type="number"
              value={textModule.minLength || ''}
              onChange={(e) => handleFieldChange('minLength', e.target.value ? parseInt(e.target.value) : undefined)}
              size="small"
              InputProps={{ inputProps: { min: 0 } }}
            />
            
            <TextField
              fullWidth
              label="Maximum Length"
              type="number"
              value={textModule.maxLength || ''}
              onChange={(e) => handleFieldChange('maxLength', e.target.value ? parseInt(e.target.value) : undefined)}
              size="small"
              InputProps={{ inputProps: { min: 0 } }}
            />
            
            <FormControlLabel
              control={
                <Switch
                  checked={textModule.banCopyPaste || false}
                  onChange={(e) => handleFieldChange('banCopyPaste', e.target.checked)}
                />
              }
              label="Ban Copy & Paste"
            />
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderLikertModuleConfig = () => {
    if (module.type !== 'likert') return null;
    const likertModule = module as LikertModule;

    return (
      <Accordion 
        expanded={expandedSections.includes('likert')}
        onChange={() => handleSectionToggle('likert')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Likert Scale Settings
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <TextField
              fullWidth
              label="Number of Steps"
              type="number"
              value={likertModule.steps}
              onChange={(e) => handleFieldChange('steps', Math.max(2, parseInt(e.target.value) || 5))}
              size="small"
              inputProps={{ min: 2, max: 10 }}
            />
            
            <ModuleReferenceInput
              fullWidth
              label="Minimum Label"
              value={likertModule.minLabel}
              onChange={(value) => handleFieldChange('minLabel', value)}
              size="small"
              moduleOptions={moduleOptions}
            />
            
            <ModuleReferenceInput
              fullWidth
              label="Maximum Label"
              value={likertModule.maxLabel}
              onChange={(value) => handleFieldChange('maxLabel', value)}
              size="small"
              moduleOptions={moduleOptions}
            />
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderSelectModuleConfig = () => {
    if (module.type !== 'select') return null;
    const selectModule = module as SelectModule;

    const addOption = () => {
      if (newOption.trim()) {
        handleFieldChange('options', [...selectModule.options, newOption.trim()]);
        setNewOption('');
      }
    };

    const removeOption = (index: number) => {
      handleFieldChange('options', selectModule.options.filter((_, i) => i !== index));
    };

    return (
      <Accordion 
        expanded={expandedSections.includes('select')}
        onChange={() => handleSectionToggle('select')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Select Options
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <FormControlLabel
              control={
                <Switch
                  checked={selectModule.multiple}
                  onChange={(e) => handleFieldChange('multiple', e.target.checked)}
                />
              }
              label="Allow Multiple Selections"
            />
            
            {selectModule.multiple && (
              <TextField
                fullWidth
                label="Maximum Selections"
                type="number"
                value={selectModule.maxSelections || ''}
                onChange={(e) => handleFieldChange('maxSelections', e.target.value ? parseInt(e.target.value) : undefined)}
                size="small"
              />
            )}
            
            <FormControlLabel
              control={
                <Switch
                  checked={selectModule.randomizeOptions || false}
                  onChange={(e) => handleFieldChange('randomizeOptions', e.target.checked)}
                />
              }
              label="Randomize Option Order"
            />
            
            <Divider />
            
            <Typography variant="subtitle2">Options</Typography>
            
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                fullWidth
                label="Add Option"
                value={newOption}
                onChange={(e) => setNewOption(e.target.value)}
                size="small"
                onKeyPress={(e) => e.key === 'Enter' && addOption()}
              />
              <Button onClick={addOption} disabled={!newOption.trim()}>
                <AddIcon />
              </Button>
            </Box>
            
            <List dense>
              {selectModule.options.map((option, index) => (
                <ListItem key={index}>
                  <ListItemText primary={option} />
                  <ListItemSecondaryAction>
                    <IconButton size="small" onClick={() => removeOption(index)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderPlainTextModuleConfig = () => {
    if (module.type !== 'plaintext') return null;
    const plainTextModule = module as PlainTextModule;

    return (
      <Accordion 
        expanded={expandedSections.includes('plaintext')}
        onChange={() => handleSectionToggle('plaintext')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Plain Text Settings
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <ModuleReferenceInput
              fullWidth
              label="Content"
              value={plainTextModule.content}
              onChange={(value) => handleFieldChange('content', value)}
              multiline
              rows={4}
              moduleOptions={moduleOptions}
              helperText="You can include HTML tags and reference other modules using {module_id} syntax"
            />
            
            <FormControl fullWidth size="small">
              <InputLabel>Display Style</InputLabel>
              <Select
                value={plainTextModule.variant || 'default'}
                onChange={(e) => handleFieldChange('variant', e.target.value)}
                label="Display Style"
              >
                <MenuItem value="default">Normal Text</MenuItem>
                <MenuItem value="info">Info Box</MenuItem>
                <MenuItem value="warning">Warning Box</MenuItem>
                <MenuItem value="success">Success Box</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderDistributionModuleConfig = () => {
    if (module.type !== 'distribution') return null;
    const distributionModule = module as DistributionModule;

    const availableLikertModules = existingModules
      .filter(m => m.type === 'likert')
      .map(m => ({ id: m.id, title: m.title || m.id }));

    return (
      <Accordion 
        expanded={expandedSections.includes('distribution')}
        onChange={() => handleSectionToggle('distribution')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Opinion Distribution Settings
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Source Likert Module</InputLabel>
              <Select
                value={distributionModule.sourceLikertModule || ''}
                onChange={(e) => handleFieldChange('sourceLikertModule', e.target.value)}
                label="Source Likert Module"
              >
                <MenuItem value="">Select a Likert module</MenuItem>
                {availableLikertModules.map((likertModule) => (
                  <MenuItem key={likertModule.id} value={likertModule.id}>
                    {likertModule.title}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <FormControl fullWidth size="small">
              <InputLabel>Chart Type</InputLabel>
              <Select
                value={distributionModule.chartType || 'bar'}
                onChange={(e) => handleFieldChange('chartType', e.target.value)}
                label="Chart Type"
              >
                <MenuItem value="bar">Bar Chart</MenuItem>
                <MenuItem value="pie">Pie Chart</MenuItem>
                <MenuItem value="line">Line Chart</MenuItem>
                <MenuItem value="area">Area Chart</MenuItem>
              </Select>
            </FormControl>
            
            <TextField
              fullWidth
              label="Response Threshold"
              type="number"
              value={distributionModule.responseThreshold || 5}
              onChange={(e) => handleFieldChange('responseThreshold', parseInt(e.target.value) || 5)}
              size="small"
              helperText="Minimum responses needed before showing real data"
            />
            
            <FormControl fullWidth size="small">
              <InputLabel>Fallback Behavior</InputLabel>
              <Select
                value={distributionModule.fallbackBehavior || 'hide'}
                onChange={(e) => handleFieldChange('fallbackBehavior', e.target.value)}
                label="Fallback Behavior"
              >
                <MenuItem value="hide">Hide Distribution (Show Message)</MenuItem>
                <MenuItem value="normal">Show Normal Distribution</MenuItem>
              </Select>
            </FormControl>
            
            <FormControlLabel
              control={
                <Switch
                  checked={distributionModule.showDistributionPlot !== false}
                  onChange={(e) => handleFieldChange('showDistributionPlot', e.target.checked)}
                />
              }
              label="Show Distribution Plot"
            />
            
            <FormControlLabel
              control={
                <Switch
                  checked={distributionModule.showLegend !== false}
                  onChange={(e) => handleFieldChange('showLegend', e.target.checked)}
                />
              }
              label="Show Legend"
            />
            
            <TextField
              fullWidth
              label="Initial Distribution Data"
              value={distributionModule.initialDistribution ? JSON.stringify(distributionModule.initialDistribution, null, 2) : ''}
              onChange={(e) => {
                try {
                  const parsed = e.target.value ? JSON.parse(e.target.value) : undefined;
                  handleFieldChange('initialDistribution', parsed);
                } catch (error) {
                  // Invalid JSON, just update the display value
                  handleFieldChange('initialDistribution', e.target.value);
                }
              }}
              multiline
              rows={3}
              size="small"
              helperText="JSON format: {'1': 5, '2': 10, '3': 7, '4': 3, '5': 2} - Used as fallback data"
            />
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderAIChatbotModuleConfig = () => {
    if (module.type !== 'ai_chatbot') return null;
    const chatbotModule = module as AIChatbotModule;

    return (
      <Accordion 
        expanded={expandedSections.includes('ai_chatbot')}
        onChange={() => handleSectionToggle('ai_chatbot')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            AI Chatbot Settings
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <TextField
              fullWidth
              label="Minimum Rounds"
              type="number"
              value={chatbotModule.minRounds || 0}
              onChange={(e) => handleFieldChange('minRounds', parseInt(e.target.value) || 0)}
              size="small"
            />
            
            <TextField
              fullWidth
              label="Maximum Rounds"
              type="number"
              value={chatbotModule.maxRounds || 5}
              onChange={(e) => handleFieldChange('maxRounds', parseInt(e.target.value) || 5)}
              size="small"
            />
            
            <FormControl fullWidth size="small">
              <InputLabel>Model Type</InputLabel>
              <Select
                value={chatbotModule.modelType || 'gpt-3.5-turbo'}
                onChange={(e) => handleFieldChange('modelType', e.target.value)}
                label="Model Type"
              >
                <MenuItem value="gpt-3.5-turbo">GPT-3.5 Turbo</MenuItem>
                <MenuItem value="gpt-4">GPT-4</MenuItem>
                <MenuItem value="gpt-4-turbo">GPT-4 Turbo</MenuItem>
                <MenuItem value="gpt-4o">GPT-4o</MenuItem>
                <MenuItem value="gpt-4o-mini">GPT-4o Mini</MenuItem>
                <MenuItem value="gpt-5">GPT-5</MenuItem>
                <MenuItem value="gpt-5-mini">GPT-5 Mini</MenuItem>
                <MenuItem value="gpt-5-nano">GPT-5 Nano</MenuItem>
              </Select>
            </FormControl>
            
            {/* API Key Selection */}
            {Object.keys(apiKeys).length > 0 && (
              <FormControl fullWidth size="small">
                <InputLabel>API Key</InputLabel>
                <Select
                  value={chatbotModule.useGlobalApiKey || 'custom'}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === 'custom') {
                      handleFieldChange('useGlobalApiKey', undefined);
                    } else {
                      handleFieldChange('useGlobalApiKey', value);
                      handleFieldChange('apiKeyField', undefined);
                    }
                  }}
                  label="API Key"
                >
                  <MenuItem value="custom">Enter custom API key</MenuItem>
                  {Object.keys(apiKeys).map((keyName) => (
                    <MenuItem key={keyName} value={keyName}>
                      {keyName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            
            {/* Custom API Key Input */}
            {(!chatbotModule.useGlobalApiKey || Object.keys(apiKeys).length === 0) && (
              <TextField
                fullWidth
                label="Custom API Key"
                type="text"
                value={chatbotModule.apiKeyField || ''}
                onChange={(e) => handleFieldChange('apiKeyField', e.target.value)}
                size="small"
                helperText="OpenAI API key for this chatbot module"
                autoComplete="off"
                inputProps={{
                  autoComplete: 'off',
                  'data-form-type': 'other'
                }}
              />
            )}
            
            {/* Show selected API key info */}
            {chatbotModule.useGlobalApiKey && apiKeys[chatbotModule.useGlobalApiKey] && (
              <Box sx={{ 
                p: 1, 
                bgcolor: 'primary.light', 
                color: 'primary.contrastText',
                borderRadius: 1,
                fontSize: '0.875rem'
              }}>
                Using API key: {chatbotModule.useGlobalApiKey}
              </Box>
            )}
            
            <ModuleReferenceInput
              fullWidth
              label="System Prompt"
              value={chatbotModule.systemPrompt || 'You are a helpful assistant.'}
              onChange={(value) => handleFieldChange('systemPrompt', value)}
              multiline
              rows={4}
              moduleOptions={moduleOptions}
              helperText="Define the AI's role and behavior. You can reference other modules using {module_id} syntax."
            />
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderFaceOfCrowdModuleConfig = () => {
    if (module.type !== 'face_of_crowd') return null;
    const faceOfCrowdModule = module as FaceOfCrowdModule;

    const availableLikertModules = existingModules
      .filter(m => m.type === 'likert')
      .map(m => ({ id: m.id, title: m.title || m.id }));

    return (
      <Accordion 
        expanded={expandedSections.includes('face_of_crowd')}
        onChange={() => handleSectionToggle('face_of_crowd')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Face of the Crowd Settings
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Source Likert Module</InputLabel>
              <Select
                value={faceOfCrowdModule.sourceLikertModule || ''}
                onChange={(e) => handleFieldChange('sourceLikertModule', e.target.value)}
                label="Source Likert Module"
              >
                <MenuItem value="">Select a Likert module</MenuItem>
                {availableLikertModules.map((likertModule) => (
                  <MenuItem key={likertModule.id} value={likertModule.id}>
                    {likertModule.title}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <FormControl fullWidth size="small">
              <InputLabel>Chart Type</InputLabel>
              <Select
                value={faceOfCrowdModule.chartType || 'bar'}
                onChange={(e) => handleFieldChange('chartType', e.target.value)}
                label="Chart Type"
              >
                <MenuItem value="bar">Bar Chart</MenuItem>
                <MenuItem value="pie">Pie Chart</MenuItem>
                <MenuItem value="histogram">Histogram</MenuItem>
              </Select>
            </FormControl>
            
            <FormControlLabel
              control={
                <Switch
                  checked={faceOfCrowdModule.showLegend !== false}
                  onChange={(e) => handleFieldChange('showLegend', e.target.checked)}
                />
              }
              label="Show Legend"
            />
            
            <TextField
              fullWidth
              label="Response Threshold"
              type="number"
              value={faceOfCrowdModule.responseThreshold || 5}
              onChange={(e) => handleFieldChange('responseThreshold', parseInt(e.target.value) || 5)}
              size="small"
              InputProps={{ inputProps: { min: 1 } }}
              helperText="Minimum number of responses before showing results"
            />
            
            <FormControl fullWidth size="small">
              <InputLabel>Fallback Behavior</InputLabel>
              <Select
                value={faceOfCrowdModule.fallbackBehavior || 'hide'}
                onChange={(e) => handleFieldChange('fallbackBehavior', e.target.value)}
                label="Fallback Behavior"
              >
                <MenuItem value="hide">Hide Module</MenuItem>
                <MenuItem value="normal">Show Normal Text</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderCommentVotingModuleConfig = () => {
    if (module.type !== 'comment_voting') return null;
    const commentVotingModule = module as CommentVotingModule;

    const availableTextModules = existingModules
      .filter(m => m.type === 'text')
      .map(m => ({ id: m.id, title: m.title || m.id }));

    const availableLikertModules = existingModules
      .filter(m => m.type === 'likert' && (m.pageIndex || 0) <= pageIndex)
      .map(m => ({ id: m.id, title: m.title || m.id }));

    // Function to generate a unique seed comment ID
    const generateSeedCommentId = (): string => {
      const timestamp = Date.now().toString(36);
      const randomStr = Math.random().toString(36).substring(2, 8);
      return `seed_${timestamp}_${randomStr}`;
    };

    // Function to add a new seed comment
    const addSeedComment = () => {
      if (!newSeedComment.trim()) return;
      
      const seedComment: SeedComment = {
        id: generateSeedCommentId(),
        text: newSeedComment.trim(),
        userId: 'administrator',
        createdAt: new Date().toISOString(),
        metadata: { isSeedComment: true }
      };
      
      const updatedSeedComments = [...(commentVotingModule.seedComments || []), seedComment];
      handleFieldChange('seedComments', updatedSeedComments);
      setNewSeedComment('');
    };

    // Function to remove a seed comment
    const removeSeedComment = (commentId: string) => {
      const updatedSeedComments = (commentVotingModule.seedComments || []).filter(
        comment => comment.id !== commentId
      );
      handleFieldChange('seedComments', updatedSeedComments);
    };

    return (
      <Accordion 
        expanded={expandedSections.includes('comment_voting')}
        onChange={() => handleSectionToggle('comment_voting')}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Comment Voting Settings
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Source Text Module</InputLabel>
              <Select
                value={commentVotingModule.sourceTextModule || ''}
                onChange={(e) => handleFieldChange('sourceTextModule', e.target.value)}
                label="Source Text Module"
              >
                <MenuItem value="">Select a text module</MenuItem>
                {availableTextModules.map((textModule) => (
                  <MenuItem key={textModule.id} value={textModule.id}>
                    {textModule.title}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <FormControl fullWidth size="small">
              <InputLabel>Source Likert Module (Optional)</InputLabel>
              <Select
                value={commentVotingModule.sourceLikertModule || ''}
                onChange={(e) => handleFieldChange('sourceLikertModule', e.target.value)}
                label="Source Likert Module (Optional)"
              >
                <MenuItem value="">None</MenuItem>
                {availableLikertModules.map((likertModule) => (
                  <MenuItem key={likertModule.id} value={likertModule.id}>
                    {likertModule.title}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <FormControl fullWidth size="small">
              <InputLabel>Sort Order</InputLabel>
              <Select
                value={commentVotingModule.sortOrder || 'random'}
                onChange={(e) => handleFieldChange('sortOrder', e.target.value)}
                label="Sort Order"
              >
                <MenuItem value="time">Time (Newest First)</MenuItem>
                <MenuItem value="opinion">Opinion Based</MenuItem>
                <MenuItem value="random">Random (Shuffled for each user)</MenuItem>
                <MenuItem value="votes_asc">Total Votes (Lowest to Highest)</MenuItem>
                <MenuItem value="votes_desc">Total Votes (Highest to Lowest)</MenuItem>
                <MenuItem value="score_asc">Score (Lowest to Highest)</MenuItem>
                <MenuItem value="score_desc">Score (Highest to Lowest)</MenuItem>
              </Select>
            </FormControl>
            
            <TextField
              fullWidth
              label="Minimum Comments to Vote On"
              type="number"
              value={commentVotingModule.minCommentsToVote || 3}
              onChange={(e) => handleFieldChange('minCommentsToVote', parseInt(e.target.value) || 3)}
              size="small"
              InputProps={{ inputProps: { min: 1 } }}
              helperText="Minimum number of comments participants must vote on"
            />
            
            <Divider sx={{ my: 2 }} />
            
            {/* Seed Comments Section */}
            <Typography variant="subtitle2" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center' }}>
              Seed Comments
              <Tooltip title="Add predefined comments that participants can vote on. These comments will appear alongside user-generated comments.">
                <InfoIcon sx={{ ml: 1, fontSize: 16, color: 'text.secondary', cursor: 'help' }} />
              </Tooltip>
            </Typography>
            
            <Box sx={{ display: 'flex', gap: 1 }}>
              <ModuleReferenceInput
                fullWidth
                label="Add Seed Comment"
                value={newSeedComment}
                onChange={setNewSeedComment}
                size="small"
                multiline
                rows={2}
                placeholder="Enter a comment that participants can vote on..."
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && e.ctrlKey) {
                    addSeedComment();
                  }
                }}
                moduleOptions={moduleOptions}
              />
              <Button
                variant="contained"
                onClick={addSeedComment}
                disabled={!newSeedComment.trim()}
                startIcon={<AddIcon />}
                sx={{ minWidth: 100, height: 'fit-content', alignSelf: 'flex-start' }}
              >
                Add
              </Button>
            </Box>
            
            {commentVotingModule.seedComments && commentVotingModule.seedComments.length > 0 && (
              <Paper variant="outlined" sx={{ p: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                  {commentVotingModule.seedComments.length} seed comment{commentVotingModule.seedComments.length !== 1 ? 's' : ''}
                </Typography>
                <List dense>
                  {commentVotingModule.seedComments.map((comment) => (
                    <ListItem
                      key={comment.id}
                      sx={{
                        border: `1px solid ${theme.palette.divider}`,
                        borderRadius: 1,
                        mb: 1,
                        bgcolor: alpha(theme.palette.primary.main, 0.02)
                      }}
                    >
                      <ListItemText
                        primary={comment.text}
                        secondary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                            <Chip 
                              label={comment.id} 
                              size="small" 
                              variant="outlined" 
                              sx={{ fontSize: '0.7rem', height: 20 }}
                            />
                            <Typography variant="caption" color="text.secondary">
                              Added {new Date(comment.createdAt).toLocaleDateString()}
                            </Typography>
                          </Box>
                        }
                        primaryTypographyProps={{
                          sx: { fontSize: '0.9rem', lineHeight: 1.4 }
                        }}
                      />
                      <ListItemSecondaryAction>
                        <IconButton
                          edge="end"
                          onClick={() => removeSeedComment(comment.id)}
                          size="small"
                          color="error"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                  ))}
                </List>
              </Paper>
            )}
            
            <Divider sx={{ my: 2 }} />
            
            <Typography variant="subtitle2" sx={{ mt: 1 }}>Customize Vote Labels</Typography>
            
            <TextField
              fullWidth
              label="Approve Label"
              value={commentVotingModule.approveLabel || 'Approve'}
              onChange={(e) => handleFieldChange('approveLabel', e.target.value)}
              size="small"
              helperText="Label for the approve button (default: 'Approve')"
            />
            
            <TextField
              fullWidth
              label="Disapprove Label"
              value={commentVotingModule.disapproveLabel || 'Disapprove'}
              onChange={(e) => handleFieldChange('disapproveLabel', e.target.value)}
              size="small"
              helperText="Label for the disapprove button (default: 'Disapprove')"
            />
            
            <TextField
              fullWidth
              label="Pass Label"
              value={commentVotingModule.passLabel || 'Pass'}
              onChange={(e) => handleFieldChange('passLabel', e.target.value)}
              size="small"
              helperText="Label for the pass button (default: 'Pass')"
            />
            
            <TextField
              fullWidth
              label="Comments Per Page"
              type="number"
              value={commentVotingModule.commentsPerPage || 10}
              onChange={(e) => handleFieldChange('commentsPerPage', parseInt(e.target.value) || 10)}
              size="small"
              InputProps={{ inputProps: { min: 1 } }}
              helperText="Number of comments to show per page"
            />
            
            <FormControl fullWidth size="small">
              <InputLabel>Display Vote Statistics</InputLabel>
              <Select
                multiple
                value={commentVotingModule.displayVoteStats || []}
                onChange={(e) => handleFieldChange('displayVoteStats', e.target.value)}
                label="Display Vote Statistics"
                renderValue={(selected) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {(selected as string[]).map((value) => (
                      <Chip key={value} label={value} size="small" />
                    ))}
                  </Box>
                )}
              >
                <MenuItem value="approve">Approve Count</MenuItem>
                <MenuItem value="disapprove">Disapprove Count</MenuItem>
                <MenuItem value="pass">Pass Count</MenuItem>
                <MenuItem value="total">Total Votes</MenuItem>
                <MenuItem value="approval_rate">Approval Rate</MenuItem>
                <MenuItem value="score">Score (Approve - Disapprove)</MenuItem>
              </Select>
              <FormHelperText>Select which vote statistics to display on comments</FormHelperText>
            </FormControl>
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderActionConditions = () => (
    <ActionConditionConfig
      conditions={module.actionConditions || []}
      onChange={(conditions) => handleFieldChange('actionConditions', conditions)}
      availableModules={existingModules.filter(m => m.id !== module.id)} // Exclude current module
      expanded={expandedSections.includes('action_conditions')}
      onToggle={() => handleSectionToggle('action_conditions')}
    />
  );

  return (
    <Box sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          Configure Module
        </Typography>
        <Chip 
          label={module.type} 
          size="small" 
          color="secondary" 
          variant="outlined"
        />
      </Box>



      <Stack spacing={1}>
        {renderBasicConfiguration()}
        {renderTextModuleConfig()}
        {renderLikertModuleConfig()}
        {renderSelectModuleConfig()}
        {renderPlainTextModuleConfig()}
        {renderDistributionModuleConfig()}
        {renderAIChatbotModuleConfig()}
        {renderFaceOfCrowdModuleConfig()}
        {renderCommentVotingModuleConfig()}
        {renderActionConditions()}
      </Stack>
    </Box>
  );
};

export default ModuleConfigPanel; 