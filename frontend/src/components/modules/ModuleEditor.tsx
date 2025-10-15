import React, { useState, useEffect, useMemo } from 'react';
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
  Tooltip,
  Alert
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
  apiKeys?: Record<string, string>; // Add this prop for API key selection
}

const ModuleEditor: React.FC<ModuleEditorProps> = ({
  open,
  onClose,
  onAdd,
  pageIndex,
  existingModuleIds = [],
  existingModules = [],
  apiKeys = {}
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
  const [banCopyPaste, setBanCopyPaste] = useState(false);
  
  // Likert module settings
  const [minLabel, setMinLabel] = useState('');
  const [maxLabel, setMaxLabel] = useState('');
  const [steps, setSteps] = useState(5);
  
  // Select module settings
  const [options, setOptions] = useState<string[]>([]);
  const [newOption, setNewOption] = useState('');
  const [multiple, setMultiple] = useState(false);
  const [maxSelections, setMaxSelections] = useState<number | undefined>();
  const [randomizeOptions, setRandomizeOptions] = useState(false);
  
  // Vote module settings
  const [upvoteEnabled, setUpvoteEnabled] = useState(true);
  const [downvoteEnabled, setDownvoteEnabled] = useState(true);
  const [neutralEnabled, setNeutralEnabled] = useState(true);

  // Add content state for plaintext module
  const [content, setContent] = useState('');
  const [textVariant, setTextVariant] = useState<'default' | 'info' | 'warning' | 'success'>('default');

  // Add new state for AI Chatbot module
  const [maxRounds, setMaxRounds] = useState(5);
  const [minRounds, setMinRounds] = useState(0);
  const [modelType, setModelType] = useState('gpt-3.5-turbo');
  const [systemPrompt, setSystemPrompt] = useState('You are a helpful assistant.');
  const [apiKeyField, setApiKeyField] = useState('');
  const [useGlobalApiKey, setUseGlobalApiKey] = useState<string | undefined>(undefined);

  // Add new state for distribution module source and initial data
  const [sourceLikertModule, setSourceLikertModule] = useState<string>('');
  const [showDistributionPlot, setShowDistributionPlot] = useState(true);
  const [initialDistributionString, setInitialDistributionString] = useState('');
  const [distributionResponseThreshold, setDistributionResponseThreshold] = useState<number>(5);
  const [distributionFallbackBehavior, setDistributionFallbackBehavior] = useState<'hide' | 'normal'>('hide');

  // Add new state for face_of_crowd module
  const [chartType, setChartType] = useState<string>('bar');
  const [showLegend, setShowLegend] = useState<boolean>(true);

  // Add state variables for CommentVoting module
  const [sourceTextModule, setSourceTextModule] = useState<string>('');
  const [sourceLikertModuleForComments, setSourceLikertModuleForComments] = useState<string>('');
  const [commentSortOrder, setCommentSortOrder] = useState<'time' | 'opinion' | 'random'>('random');
  const [minCommentsToVote, setMinCommentsToVote] = useState<number>(3);
  const [approveLabel, setApproveLabel] = useState<string>('Approve');
  const [disapproveLabel, setDisapproveLabel] = useState<string>('Disapprove');
  const [passLabel, setPassLabel] = useState<string>('Pass');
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

  // Convert existing modules to ModuleOption format for the reference input
  const moduleOptions: ModuleOption[] = existingModules.map(module => ({
    id: module.id,
    title: module.title,
    type: module.type
  }));

  // Calculate available Likert modules for distribution module
  const availableLikertModules = useMemo(() => {
    return existingModules
      ? existingModules
          .filter(m => m.type === 'likert')
          .map(m => ({
            id: m.id,
            title: m.title || m.id,
            type: m.type
          }))
      : [];
  }, [existingModules]);

  // Calculate available Text modules for comment voting module
  const availableTextModules = useMemo(() => {
    return existingModules
      ? existingModules
          .filter(m => m.type === 'text')
          .map(m => ({
            id: m.id,
            title: m.title || m.id,
            type: m.type
          }))
      : [];
  }, [existingModules]);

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
    
    // Check for duplicate module ID
    const trimmedId = moduleId.trim();
    if (existingModuleIds.includes(trimmedId)) {
      alert(`Module ID "${trimmedId}" already exists. Please choose a different ID.`);
      return;
    }
    
    // Add validation for AI chatbot module API key
    if (type === 'ai_chatbot' && !apiKeyField.trim() && !useGlobalApiKey) {
      alert('API Key is required for AI chatbot modules');
      return;
    }
    
    // Add validation for multiple choice module options
    if (type === 'select' && options.length === 0) {
      alert('Multiple choice modules must have at least one option');
      return;
    }
    
    const baseModule = {
      id: trimmedId, // Use our custom ID instead of UUID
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
          placeholder: placeholder || undefined,
          banCopyPaste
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
          maxSelections: multiple ? maxSelections : undefined,
          randomizeOptions
        };
        break;

      case 'distribution':
        moduleConfig = {
          ...baseModule,
          type: 'distribution',
          sourceLikertModule: sourceLikertModule || undefined,
          showDistributionPlot: showDistributionPlot === false ? false : undefined,
          initialDistribution,
          chartType: chartType as 'bar' | 'pie' | 'line' | 'area',
          showLegend,
          responseThreshold: distributionResponseThreshold,
          fallbackBehavior: distributionFallbackBehavior
        };
        break;

      case 'ai_chatbot':
        moduleConfig = {
          ...baseModule,
          type: 'ai_chatbot',
          maxRounds,
          minRounds,
          modelType,
          systemPrompt,
          apiKeyField: apiKeyField || undefined,
          useGlobalApiKey: useGlobalApiKey || undefined
        };
        break;

      case 'face_of_crowd':
        moduleConfig = {
          ...baseModule,
          type: 'face_of_crowd',
          sourceLikertModule: sourceLikertModule,
          chartType: chartType as 'bar' | 'pie',
          showLegend
        };
        break;

      case 'comment_voting':
        moduleConfig = {
          ...baseModule,
          type: 'comment_voting',
          sourceTextModule,
          sourceLikertModule: sourceLikertModuleForComments || undefined,
          sortOrder: commentSortOrder,
          minCommentsToVote,
          approveLabel: approveLabel !== 'Approve' ? approveLabel : undefined,
          disapproveLabel: disapproveLabel !== 'Disapprove' ? disapproveLabel : undefined,
          passLabel: passLabel !== 'Pass' ? passLabel : undefined,
          seedComments: [] // Initialize with empty seed comments array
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
    setBanCopyPaste(false);
    setMinLabel('');
    setMaxLabel('');
    setSteps(5);
    setOptions([]);
    setNewOption('');
    setMultiple(false);
    setMaxSelections(undefined);
    setRandomizeOptions(false);
    setUpvoteEnabled(true);
    setDownvoteEnabled(true);
    setNeutralEnabled(true);
    setContent('');
    setTextVariant('default');
    setMaxRounds(5);
    setMinRounds(0);
    setModelType('gpt-3.5-turbo');
    setSystemPrompt('You are a helpful assistant.');
    setApiKeyField('');
    setUseGlobalApiKey(undefined);
    setSourceLikertModule('');
    setShowDistributionPlot(true);
    setInitialDistributionString('');
    setDistributionResponseThreshold(5);
    setDistributionFallbackBehavior('hide');
    setChartType('bar');
    setShowLegend(true);
    setSourceTextModule('');
    setSourceLikertModuleForComments('');
    setCommentSortOrder('random');
    setMinCommentsToVote(3);
    setApproveLabel('Approve');
    setDisapproveLabel('Disapprove');
    setPassLabel('Pass');
    setDuplicateAttemptMessage('');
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
              <MenuItem value="select">Multiple Choice</MenuItem>
              <MenuItem value="distribution">Opinion Distribution</MenuItem>
              <MenuItem value="plaintext">Plain Text</MenuItem>
              <MenuItem value="ai_chatbot">AI Chatbot</MenuItem>
              <MenuItem value="face_of_crowd">Face of the Crowd</MenuItem>
              <MenuItem value="comment_voting">Comment Voting</MenuItem>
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
            onChange={(e) => {
              const newId = e.target.value.replace(/[^a-z0-9_]/g, '');
              // Check if this would be a duplicate
              if (existingModuleIds.includes(newId) && newId.trim() !== '') {
                const existingModule = existingModules.find(m => m.id === newId);
                if (existingModule) {
                  setDuplicateAttemptMessage(`Cannot use "${newId}" - it's already used by "${existingModule.title}"`);
                }
              } else {
                setDuplicateAttemptMessage(''); // Clear message when ID is valid
              }
              setModuleId(newId);
            }}
            required
            error={moduleId.trim() !== '' && existingModuleIds.includes(moduleId.trim())}
            helperText={
              moduleId.trim() !== '' && existingModuleIds.includes(moduleId.trim())
                ? `Module ID "${moduleId}" already exists. Please choose a different ID.`
                : "Unique identifier for referencing this module. Auto-generated from title but can be customized."
            }
            InputProps={{
              endAdornment: (
                <Tooltip title="This ID can be used in system prompts and other text fields with {moduleId} syntax to include participant responses">
                  <InfoIcon color="info" sx={{ cursor: 'help', ml: 1 }} />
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
            sx={{ display: type === 'ai_chatbot' ? 'none' : 'flex' }}
          />

          {/* Type-specific settings */}
          {type === 'text' && (
            <Stack spacing={2}>
              <TextField
                type="number"
                label="Minimum Length"
                value={minLength === undefined ? '' : minLength}
                onChange={(e) => {
                  const val = e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0);
                  setMinLength(val);
                }}
                InputProps={{ inputProps: { min: 0 } }}
              />
              <TextField
                type="number"
                label="Maximum Length"
                value={maxLength === undefined ? '' : maxLength}
                onChange={(e) => {
                  const val = e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0);
                  setMaxLength(val);
                }}
                InputProps={{ inputProps: { min: 0 } }}
              />
              <ModuleReferenceInput
                label="Placeholder"
                value={placeholder}
                onChange={setPlaceholder}
                moduleOptions={moduleOptions}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={banCopyPaste}
                    onChange={(e) => setBanCopyPaste(e.target.checked)}
                  />
                }
                label="Ban Copy & Paste"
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
                onChange={(e) => {
                  const val = Math.max(2, parseInt(e.target.value) || 5);
                  setSteps(val);
                }}
                required
                InputProps={{ inputProps: { min: 2 } }}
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
              <FormControlLabel
                control={
                  <Switch
                    checked={randomizeOptions}
                    onChange={(e) => setRandomizeOptions(e.target.checked)}
                  />
                }
                label="Randomize Option Order"
              />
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
              
              {/* Chart Type */}
              <FormControl fullWidth>
                <InputLabel>Chart Type</InputLabel>
                <Select
                  value={chartType}
                  onChange={(e) => setChartType(e.target.value)}
                  label="Chart Type"
                >
                  <MenuItem value="bar">Bar Chart</MenuItem>
                  <MenuItem value="pie">Pie Chart</MenuItem>
                  <MenuItem value="line">Line Chart</MenuItem>
                  <MenuItem value="area">Area Chart</MenuItem>
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  Choose the visualization style for the opinion distribution
                </Typography>
              </FormControl>
              
              {/* Response Threshold */}
              <TextField
                type="number"
                label="Response Threshold"
                value={distributionResponseThreshold}
                onChange={(e) => setDistributionResponseThreshold(parseInt(e.target.value) || 5)}
                InputProps={{ inputProps: { min: 1 } }}
                helperText="Minimum responses needed before showing real data"
              />
              
              {/* Fallback Behavior */}
              <FormControl fullWidth>
                <InputLabel>Fallback Behavior</InputLabel>
                <Select
                  value={distributionFallbackBehavior}
                  onChange={(e) => setDistributionFallbackBehavior(e.target.value as 'hide' | 'normal')}
                  label="Fallback Behavior"
                >
                  <MenuItem value="hide">Hide Distribution (Show Message)</MenuItem>
                  <MenuItem value="normal">Show Normal Distribution</MenuItem>
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  What to display when response count is below threshold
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
                    : "JSON format with step numbers as keys and counts as values. Example: {'1': 5, '2': 10, '3': 7, '4': 3, '5': 2} - Used as fallback data"
                }
              />
              
              <FormControlLabel
                control={
                  <Switch
                    checked={showDistributionPlot}
                    onChange={(e) => setShowDistributionPlot(e.target.checked)}
                  />
                }
                label="Show Distribution Plot"
              />
              
              <FormControlLabel
                control={
                  <Switch
                    checked={showLegend}
                    onChange={(e) => setShowLegend(e.target.checked)}
                  />
                }
                label="Show Legend"
              />
            </Stack>
          )}

          {type === 'ai_chatbot' && (
            <Stack spacing={2}>
              <Typography variant="subtitle1">AI Chatbot Settings</Typography>
              
              <TextField
                type="number"
                label="Minimum Chat Rounds"
                value={minRounds}
                onChange={(e) => setMinRounds(parseInt(e.target.value) || 0)}
                InputProps={{ inputProps: { min: 0 } }}
                helperText="Minimum number of rounds required before proceeding (0 = no minimum)"
              />
              
              <TextField
                type="number"
                label="Maximum Chat Rounds"
                value={maxRounds}
                onChange={(e) => setMaxRounds(parseInt(e.target.value) || 5)}
                InputProps={{ inputProps: { min: minRounds } }}
                helperText={maxRounds < minRounds ? "Max rounds must be greater than or equal to min rounds" : "Maximum number of rounds allowed (0 = no limit, not recommended)"}
                error={maxRounds < minRounds}
                required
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
                  <MenuItem value="gpt-4o-mini">GPT-4o Mini</MenuItem>
                  <MenuItem value="gpt-5">GPT-5</MenuItem>
                  <MenuItem value="gpt-5-mini">GPT-5 Mini</MenuItem>
                  <MenuItem value="gpt-5-nano">GPT-5 Nano</MenuItem>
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
              {/* API Key Selection */}
              {Object.keys(apiKeys).length > 0 && (
                <FormControl fullWidth>
                  <InputLabel>API Key</InputLabel>
                  <Select
                    value={useGlobalApiKey || 'custom'}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === 'custom') {
                        setUseGlobalApiKey(undefined);
                      } else {
                        setUseGlobalApiKey(value);
                        setApiKeyField('');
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
              {(!useGlobalApiKey || Object.keys(apiKeys).length === 0) && (
                <TextField
                  fullWidth
                  label="Custom API Key"
                  value={apiKeyField}
                  onChange={(e) => setApiKeyField(e.target.value)}
                  required
                  helperText="The API key for the AI model"
                />
              )}
              
              {/* Show selected API key info */}
              {useGlobalApiKey && apiKeys[useGlobalApiKey] && (
                <Box sx={{ 
                  p: 1, 
                  bgcolor: 'primary.light', 
                  color: 'primary.contrastText',
                  borderRadius: 1,
                  fontSize: '0.875rem'
                }}>
                  Using API key: {useGlobalApiKey}
                </Box>
              )}
            </Stack>
          )}

          {type === 'face_of_crowd' && (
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
              
              {/* Chart Type */}
              <FormControl fullWidth>
                <InputLabel>Chart Type</InputLabel>
                <Select
                  value={chartType}
                  onChange={(e) => setChartType(e.target.value)}
                  label="Chart Type"
                >
                  <MenuItem value="bar">Bar Chart</MenuItem>
                  <MenuItem value="pie">Pie Chart</MenuItem>
                  <MenuItem value="line">Line Chart</MenuItem>
                  <MenuItem value="area">Area Chart</MenuItem>
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  Choose the visualization style for the opinion distribution
                </Typography>
              </FormControl>
              
              {/* Show Legend */}
              <FormControlLabel
                control={
                  <Switch 
                    checked={showLegend}
                    onChange={(e) => setShowLegend(e.target.checked)}
                  />
                }
                label="Show Legend"
              />
            </Stack>
          )}

          {type === 'comment_voting' && (
            <Stack spacing={2}>
              {/* Source Text Module Selection */}
              <FormControl fullWidth required>
                <InputLabel>Source Text Module</InputLabel>
                <Select
                  value={sourceTextModule}
                  onChange={(e) => setSourceTextModule(e.target.value)}
                  label="Source Text Module"
                  error={!sourceTextModule}
                >
                  <MenuItem value="">Select a Text module</MenuItem>
                  {availableTextModules.map((module) => (
                    <MenuItem key={module.id} value={module.id}>
                      {module.title || ''} ({module.id || ''})
                    </MenuItem>
                  ))}
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  Required: Select a Text module that contains the comments to be voted on
                </Typography>
              </FormControl>
              
              {/* Source Likert Module for Comment Sorting */}
              <FormControl fullWidth>
                <InputLabel>Source Likert Module (Optional)</InputLabel>
                <Select
                  value={sourceLikertModuleForComments}
                  onChange={(e) => setSourceLikertModuleForComments(e.target.value)}
                  label="Source Likert Module (Optional)"
                >
                  <MenuItem value="">None</MenuItem>
                  {availableLikertModules.map((module) => (
                    <MenuItem key={module.id} value={module.id}>
                      {module.title || ''} ({module.id || ''})
                    </MenuItem>
                  ))}
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  Optional: Select a Likert module to sort comments by opinion
                </Typography>
              </FormControl>
              
              {/* Sort Order */}
              <FormControl fullWidth>
                <InputLabel>Default Sort Order</InputLabel>
                <Select
                  value={commentSortOrder}
                  onChange={(e) => setCommentSortOrder(e.target.value as 'time' | 'opinion' | 'random')}
                  label="Default Sort Order"
                >
                  <MenuItem value="time">By Time (Most Recent First)</MenuItem>
                  <MenuItem value="opinion" disabled={!sourceLikertModuleForComments}>By Opinion</MenuItem>
                  <MenuItem value="random">Random (Shuffled for each user)</MenuItem>
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  Choose how comments should be sorted by default
                </Typography>
              </FormControl>
              
              {/* Minimum Comments to Vote */}
              <TextField
                type="number"
                label="Minimum Comments to Vote On"
                value={minCommentsToVote}
                onChange={(e) => setMinCommentsToVote(parseInt(e.target.value) || 3)}
                InputProps={{ inputProps: { min: 1 } }}
                helperText="Minimum number of comments participants must vote on"
              />
              
              {/* Vote Labels */}
              <Typography variant="subtitle2" sx={{ mt: 1 }}>Customize Vote Labels</Typography>
              
              <TextField
                label="Approve Label"
                value={approveLabel}
                onChange={(e) => setApproveLabel(e.target.value)}
                helperText="Label for the approve button (default: 'Approve')"
              />
              
              <TextField
                label="Disapprove Label"
                value={disapproveLabel}
                onChange={(e) => setDisapproveLabel(e.target.value)}
                helperText="Label for the disapprove button (default: 'Disapprove')"
              />
              
              <TextField
                label="Pass Label"
                value={passLabel}
                onChange={(e) => setPassLabel(e.target.value)}
                helperText="Label for the pass button (default: 'Pass')"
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
            (moduleId.trim() !== '' && existingModuleIds.includes(moduleId.trim())) ||
            (type === 'likert' && (!minLabel || !maxLabel)) ||
            (type === 'select' && options.length === 0) ||
            (type === 'ai_chatbot' && !apiKeyField)}
        >
          Add Module
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ModuleEditor; 