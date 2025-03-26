import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  FormControlLabel,
  Switch,
  Select,
  MenuItem,
  InputLabel,
  Stack,
  Typography,
  IconButton,
  Chip,
  Tooltip
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon, Info as InfoIcon } from '@mui/icons-material';
import { v4 as uuidv4 } from 'uuid';
import { Module, ModuleType } from '../../types/modules';
import ModuleReferenceInput, { ModuleOption } from '../common/ModuleReferenceInput';

interface ModuleEditorProps {
  open: boolean;
  onClose: () => void;
  onAdd: (module: Module) => void;
  pageIndex: number;
  existingModuleIds?: string[]; // Add this prop to check for duplicate IDs
  existingModules?: Module[]; // Add this prop to get module information for references
}

const ModuleEditor: React.FC<ModuleEditorProps> = ({
  open,
  onClose,
  onAdd,
  pageIndex,
  existingModuleIds = [],
  existingModules = []
}) => {
  const [type, setType] = useState<ModuleType>('text');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [required, setRequired] = useState(false);
  const [moduleId, setModuleId] = useState('');
  
  // Text module settings
  const [minLength, setMinLength] = useState<number | undefined>();
  const [maxLength, setMaxLength] = useState<number | undefined>();
  const [placeholder, setPlaceholder] = useState('');
  
  // Likert module settings
  const [minLabel, setMinLabel] = useState('');
  const [maxLabel, setMaxLabel] = useState('');
  const [steps, setSteps] = useState(5);
  
  // Select module settings
  const [options, setOptions] = useState<string[]>([]);
  const [newOption, setNewOption] = useState('');
  const [multiple, setMultiple] = useState(false);
  const [maxSelections, setMaxSelections] = useState<number | undefined>();
  
  // Vote module settings
  const [upvoteEnabled, setUpvoteEnabled] = useState(true);
  const [downvoteEnabled, setDownvoteEnabled] = useState(true);
  const [neutralEnabled, setNeutralEnabled] = useState(true);

  // Add content state for plaintext module
  const [content, setContent] = useState('');
  const [textVariant, setTextVariant] = useState<'default' | 'info' | 'warning' | 'success'>('default');

  // Add new state for AI Chatbot module
  const [maxRounds, setMaxRounds] = useState(5);
  const [modelType, setModelType] = useState('gpt-3.5-turbo');
  const [systemPrompt, setSystemPrompt] = useState('You are a helpful assistant.');
  const [apiKeyField, setApiKeyField] = useState('');

  // Add new state for distribution module source and initial data
  const [sourceLikertModule, setSourceLikertModule] = useState<string>('');
  const [showDistributionPlot, setShowDistributionPlot] = useState(true);
  const [initialDistributionString, setInitialDistributionString] = useState('');

  // Convert existing modules to ModuleOption format for the reference input
  const moduleOptions: ModuleOption[] = existingModules.map(module => ({
    id: module.id,
    title: module.title,
    type: module.type
  }));

  // Calculate available Likert modules for distribution module
  const availableLikertModules = existingModules
    .filter(m => 
      m.type === 'likert' && 
      m.pageIndex <= pageIndex && // Only modules that appear before this module can be used
      m.id !== moduleId
    );

  // Handle JSON validation for initial distribution data
  let initialDistribution: Record<string, number> | undefined;
  let initialDistributionError = false;
  
  if (type === 'distribution' && initialDistributionString.trim()) {
    try {
      initialDistribution = JSON.parse(initialDistributionString);
      
      // Validate that all keys are strings and values are numbers
      const isValid = Object.entries(initialDistribution || {}).every(
        ([key, value]) => !isNaN(parseInt(key)) && typeof value === 'number'
      );
      
      if (!isValid) {
        initialDistribution = undefined;
        initialDistributionError = true;
      }
    } catch (e) {
      initialDistribution = undefined;
      initialDistributionError = true;
    }
  }

  // Generate module ID from title
  useEffect(() => {
    if (title && type) {
      // Create a slug from the title
      const titleSlug = title
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_') // Replace non-alphanumeric with underscore
        .replace(/_+/g, '_')        // Replace multiple underscores with single
        .replace(/^_|_$/g, '')      // Remove leading/trailing underscores
        .substring(0, 20);          // Limit title portion length to avoid overly long IDs
      
      // Generate base ID in format title_type
      const baseSlug = `${titleSlug}_${type}`;
      
      // Check if ID exists and generate a unique one
      let newId = baseSlug;
      let counter = 1;
      
      while (existingModuleIds.includes(newId)) {
        newId = `${baseSlug}_${counter}`;
        counter++;
      }
      
      setModuleId(newId);
    } else {
      setModuleId('');
    }
  }, [title, type, existingModuleIds]);

  const handleAddOption = () => {
    if (newOption.trim() && !options.includes(newOption.trim())) {
      setOptions([...options, newOption.trim()]);
      setNewOption('');
    }
  };

  const handleRemoveOption = (optionToRemove: string) => {
    setOptions(options.filter(option => option !== optionToRemove));
  };

  const handleSubmit = () => {
    // Ensure we have a valid module ID
    if (!moduleId.trim()) {
      return;
    }
    
    // Add validation for AI chatbot module API key
    if (type === 'ai_chatbot' && !apiKeyField.trim()) {
      alert('API Key is required for AI chatbot modules');
      return;
    }
    
    const baseModule = {
      id: moduleId, // Use our custom ID instead of UUID
      type,
      title,
      description: description || undefined,
      required,
      pageIndex
    };

    let moduleConfig: Module;

    switch (type) {
      case 'text':
        moduleConfig = {
          ...baseModule,
          type: 'text',
          minLength,
          maxLength,
          placeholder: placeholder || undefined
        };
        break;

      case 'plaintext':
        moduleConfig = {
          ...baseModule,
          type: 'plaintext',
          content,
          variant: textVariant
        };
        break;

      case 'likert':
        moduleConfig = {
          ...baseModule,
          type: 'likert',
          minLabel,
          maxLabel,
          steps
        };
        break;

      case 'select':
        moduleConfig = {
          ...baseModule,
          type: 'select',
          options,
          multiple,
          maxSelections: multiple ? maxSelections : undefined
        };
        break;

      case 'distribution':
        moduleConfig = {
          ...baseModule,
          type: 'distribution',
          sourceLikertModule: sourceLikertModule || undefined,
          showDistributionPlot: showDistributionPlot === false ? false : undefined,
          initialDistribution
        };
        break;

      case 'vote':
        moduleConfig = {
          ...baseModule,
          type: 'vote',
          upvoteEnabled,
          downvoteEnabled,
          neutralEnabled
        };
        break;

      case 'ai_chatbot':
        moduleConfig = {
          ...baseModule,
          type: 'ai_chatbot',
          maxRounds,
          modelType,
          systemPrompt,
          apiKeyField: apiKeyField || undefined
        };
        break;

      default:
        return;
    }

    onAdd(moduleConfig);
    onClose();
    resetForm();
  };

  const resetForm = () => {
    setType('text');
    setTitle('');
    setDescription('');
    setModuleId(''); // Reset module ID
    setRequired(false);
    setMinLength(undefined);
    setMaxLength(undefined);
    setPlaceholder('');
    setMinLabel('');
    setMaxLabel('');
    setSteps(5);
    setOptions([]);
    setNewOption('');
    setMultiple(false);
    setMaxSelections(undefined);
    setUpvoteEnabled(true);
    setDownvoteEnabled(true);
    setNeutralEnabled(true);
    setContent('');
    setTextVariant('default');
    setMaxRounds(5);
    setModelType('gpt-3.5-turbo');
    setSystemPrompt('You are a helpful assistant.');
    setApiKeyField('');
    setSourceLikertModule('');
    setShowDistributionPlot(true);
    setInitialDistributionString('');
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add Module</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          <FormControl fullWidth>
            <InputLabel>Module Type</InputLabel>
            <Select
              value={type}
              onChange={(e) => setType(e.target.value as ModuleType)}
              label="Module Type"
            >
              <MenuItem value="text">Open Text Input</MenuItem>
              <MenuItem value="likert">Likert Scale</MenuItem>
              <MenuItem value="select">Select Box</MenuItem>
              <MenuItem value="distribution">Opinion Distribution</MenuItem>
              <MenuItem value="vote">Vote on Comments</MenuItem>
              <MenuItem value="plaintext">Plain Text</MenuItem>
              <MenuItem value="ai_chatbot">AI Chatbot</MenuItem>
            </Select>
          </FormControl>

          <TextField
            fullWidth
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <TextField
            fullWidth
            label="Module ID"
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value.replace(/[^a-z0-9_]/g, ''))}
            required
            helperText="Unique identifier for referencing this module. Auto-generated from title but can be customized."
            InputProps={{
              endAdornment: (
                <Tooltip title="This ID can be used in system prompts and other text fields with {moduleId} syntax to include participant responses">
                  <InfoIcon color="info" sx={{ cursor: 'help', ml: 1 }} />
                </Tooltip>
              )
            }}
          />

          <ModuleReferenceInput
            fullWidth
            label="Description"
            value={description}
            onChange={setDescription}
            multiline
            rows={2}
            moduleOptions={moduleOptions}
            helperText="You can reference other modules using {module_id} syntax"
          />

          <FormControlLabel
            control={
              <Switch
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
              />
            }
            label="Required"
          />

          {/* Type-specific settings */}
          {type === 'text' && (
            <Stack spacing={2}>
              <TextField
                type="number"
                label="Minimum Length"
                value={minLength || ''}
                onChange={(e) => setMinLength(parseInt(e.target.value) || undefined)}
              />
              <TextField
                type="number"
                label="Maximum Length"
                value={maxLength || ''}
                onChange={(e) => setMaxLength(parseInt(e.target.value) || undefined)}
              />
              <ModuleReferenceInput
                label="Placeholder"
                value={placeholder}
                onChange={setPlaceholder}
                moduleOptions={moduleOptions}
              />
            </Stack>
          )}

          {type === 'plaintext' && (
            <>
              <ModuleReferenceInput
                fullWidth
                label="Content"
                value={content}
                onChange={setContent}
                multiline
                rows={4}
                required
                moduleOptions={moduleOptions}
                helperText="You can include simple HTML tags and reference other modules using {module_id} syntax"
              />
              <FormControl fullWidth>
                <InputLabel>Display Style</InputLabel>
                <Select
                  value={textVariant}
                  onChange={(e) => setTextVariant(e.target.value as 'default' | 'info' | 'warning' | 'success')}
                  label="Display Style"
                >
                  <MenuItem value="default">Normal Text</MenuItem>
                  <MenuItem value="info">Info Box</MenuItem>
                  <MenuItem value="warning">Warning Box</MenuItem>
                  <MenuItem value="success">Success Box</MenuItem>
                </Select>
              </FormControl>
            </>
          )}

          {type === 'likert' && (
            <Stack spacing={2}>
              <ModuleReferenceInput
                label="Minimum Label"
                value={minLabel}
                onChange={setMinLabel}
                required
                moduleOptions={moduleOptions}
              />
              <ModuleReferenceInput
                label="Maximum Label"
                value={maxLabel}
                onChange={setMaxLabel}
                required
                moduleOptions={moduleOptions}
              />
              <TextField
                type="number"
                label="Number of Steps"
                value={steps}
                onChange={(e) => setSteps(parseInt(e.target.value) || 5)}
                required
              />
            </Stack>
          )}

          {type === 'select' && (
            <Stack spacing={2}>
              <Box>
                <Stack direction="row" spacing={1}>
                  <TextField
                    fullWidth
                    label="Add Option"
                    value={newOption}
                    onChange={(e) => setNewOption(e.target.value)}
                  />
                  <Button
                    variant="contained"
                    onClick={handleAddOption}
                    disabled={!newOption.trim()}
                  >
                    <AddIcon />
                  </Button>
                </Stack>
                <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {options.map((option) => (
                    <Chip
                      key={option}
                      label={option}
                      onDelete={() => handleRemoveOption(option)}
                    />
                  ))}
                </Box>
              </Box>

              <FormControlLabel
                control={
                  <Switch
                    checked={multiple}
                    onChange={(e) => setMultiple(e.target.checked)}
                  />
                }
                label="Allow Multiple Selections"
              />
              {multiple && (
                <TextField
                  type="number"
                  label="Maximum Selections"
                  value={maxSelections || ''}
                  onChange={(e) => setMaxSelections(parseInt(e.target.value) || undefined)}
                />
              )}
            </Stack>
          )}

          {type === 'distribution' && (
            <Stack spacing={2}>
              {/* Source Likert Module Selection */}
              <FormControl fullWidth required>
                <InputLabel>Source Likert Module</InputLabel>
                <Select
                  value={sourceLikertModule}
                  onChange={(e) => setSourceLikertModule(e.target.value)}
                  label="Source Likert Module"
                  error={!sourceLikertModule}
                >
                  <MenuItem value="">Select a Likert module</MenuItem>
                  {availableLikertModules.map((module) => (
                    <MenuItem key={module.id} value={module.id}>
                      {module.title || ''} ({module.id || ''})
                    </MenuItem>
                  ))}
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  Required: Select a Likert module to display the opinion distribution
                </Typography>
              </FormControl>
              
              {/* Initial Distribution Data */}
              <TextField
                label="Initial Distribution Data"
                value={initialDistributionString}
                onChange={(e) => setInitialDistributionString(e.target.value)}
                multiline
                rows={3}
                error={initialDistributionError}
                helperText={
                  initialDistributionError 
                    ? "Invalid JSON format. Expected format: {'1': 5, '2': 10, '3': 7}" 
                    : "JSON format with step numbers as keys and counts as values. Example: {'1': 5, '2': 10, '3': 7, '4': 3, '5': 2}"
                }
              />
              <Typography variant="caption" sx={{ mt: -1 }}>
                This will be shown when not enough real responses are available
              </Typography>
              
              <FormControlLabel
                control={
                  <Switch
                    checked={showDistributionPlot}
                    onChange={(e) => setShowDistributionPlot(e.target.checked)}
                  />
                }
                label="Show Distribution Plot"
              />
            </Stack>
          )}

          {type === 'vote' && (
            <Stack spacing={2}>
              <FormControlLabel
                control={
                  <Switch
                    checked={upvoteEnabled}
                    onChange={(e) => setUpvoteEnabled(e.target.checked)}
                  />
                }
                label="Enable Upvotes"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={downvoteEnabled}
                    onChange={(e) => setDownvoteEnabled(e.target.checked)}
                  />
                }
                label="Enable Downvotes"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={neutralEnabled}
                    onChange={(e) => setNeutralEnabled(e.target.checked)}
                  />
                }
                label="Enable Neutral Votes"
              />
            </Stack>
          )}

          {type === 'ai_chatbot' && (
            <Stack spacing={2}>
              <TextField
                type="number"
                label="Maximum Chat Rounds"
                value={maxRounds}
                onChange={(e) => setMaxRounds(parseInt(e.target.value) || 5)}
                required
                helperText="How many conversation turns the user can have with the AI"
              />
              <FormControl fullWidth required>
                <InputLabel>Model Type</InputLabel>
                <Select
                  value={modelType}
                  onChange={(e) => setModelType(e.target.value)}
                  label="Model Type"
                >
                  <MenuItem value="gpt-3.5-turbo">GPT-3.5 Turbo</MenuItem>
                  <MenuItem value="gpt-4">GPT-4</MenuItem>
                  <MenuItem value="gpt-4-turbo">GPT-4 Turbo</MenuItem>
                  <MenuItem value="gpt-4o">GPT-4o</MenuItem>
                </Select>
              </FormControl>
              <ModuleReferenceInput
                fullWidth
                label="System Prompt"
                value={systemPrompt}
                onChange={setSystemPrompt}
                multiline
                rows={3}
                required
                moduleOptions={moduleOptions}
                helperText="Instructions for how the AI should behave and respond. You can use {module_id} placeholders to include user's answers from other modules."
              />
              <Typography 
                variant="caption" 
                color="text.secondary" 
                sx={{ mt: 0, display: 'block', mx: 1.5 }}
              >
                Example: "Respond to the user's questions about the topic they described in {'{some_text_module_id}'}."
              </Typography>
              <TextField
                fullWidth
                label="API Key Field"
                value={apiKeyField}
                onChange={(e) => setApiKeyField(e.target.value)}
                required
                helperText="The API key for the AI model"
              />
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button 
          onClick={handleSubmit}
          variant="contained"
          disabled={!title || !moduleId || 
            (type === 'likert' && (!minLabel || !maxLabel)) ||
            (type === 'ai_chatbot' && !apiKeyField)}
        >
          Add Module
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ModuleEditor; 