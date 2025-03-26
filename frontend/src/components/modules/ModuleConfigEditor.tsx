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
  Chip,
  Tooltip,
  IconButton,
  FormHelperText
} from '@mui/material';
import { Delete as DeleteIcon, Info as InfoIcon, Add as AddIcon } from '@mui/icons-material';
import { Module, ModuleType } from '../../types/modules';
import ModuleReferenceInput, { ModuleOption } from '../common/ModuleReferenceInput';

interface ModuleConfigEditorProps {
  open: boolean;
  onClose: () => void;
  onSave: (module: Module) => void;
  module: Module;
  existingModuleIds?: string[];
  existingModules?: Module[];
  pageIndex: number;
}

const ModuleConfigEditor: React.FC<ModuleConfigEditorProps> = ({
  open,
  onClose,
  onSave,
  module,
  existingModuleIds = [],
  existingModules = [],
  pageIndex
}) => {
  // Initialize state based on the provided module
  const [title, setTitle] = useState(module.title);
  const [description, setDescription] = useState(module.description || '');
  const [required, setRequired] = useState(module.required);
  
  // Text module settings
  const [minLength, setMinLength] = useState<number | undefined>(
    module.type === 'text' ? module.minLength : undefined
  );
  const [maxLength, setMaxLength] = useState<number | undefined>(
    module.type === 'text' ? module.maxLength : undefined
  );
  const [placeholder, setPlaceholder] = useState(
    module.type === 'text' ? module.placeholder || '' : ''
  );
  
  // Likert module settings
  const [minLabel, setMinLabel] = useState(
    module.type === 'likert' ? module.minLabel : ''
  );
  const [maxLabel, setMaxLabel] = useState(
    module.type === 'likert' ? module.maxLabel : ''
  );
  const [steps, setSteps] = useState(
    module.type === 'likert' ? module.steps : 5
  );
  
  // Select module settings
  const [options, setOptions] = useState<string[]>(
    module.type === 'select' ? [...module.options] : []
  );
  const [newOption, setNewOption] = useState('');
  const [multiple, setMultiple] = useState(
    module.type === 'select' ? module.multiple : false
  );
  const [maxSelections, setMaxSelections] = useState<number | undefined>(
    module.type === 'select' && module.multiple ? module.maxSelections : undefined
  );
  
  // Distribution module settings
  const [sourceLikertModule, setSourceLikertModule] = useState(
    module.type === 'distribution' && module.sourceLikertModule ? module.sourceLikertModule : ''
  );
  const [showDistributionPlot, setShowDistributionPlot] = useState(
    module.type === 'distribution' ? module.showDistributionPlot !== false : true
  );
  const [initialDistributionString, setInitialDistributionString] = useState(
    module.type === 'distribution' && module.initialDistribution ? 
    JSON.stringify(module.initialDistribution, null, 2) : ''
  );
  
  // Vote module settings
  const [upvoteEnabled, setUpvoteEnabled] = useState(
    module.type === 'vote' ? module.upvoteEnabled : true
  );
  const [downvoteEnabled, setDownvoteEnabled] = useState(
    module.type === 'vote' ? module.downvoteEnabled : true
  );
  const [neutralEnabled, setNeutralEnabled] = useState(
    module.type === 'vote' ? module.neutralEnabled : true
  );

  // Plaintext module settings
  const [content, setContent] = useState(
    module.type === 'plaintext' ? module.content : ''
  );
  const [textVariant, setTextVariant] = useState<'default' | 'info' | 'warning' | 'success'>(
    module.type === 'plaintext' ? module.variant || 'default' : 'default'
  );

  // AI Chatbot module settings
  const [maxRounds, setMaxRounds] = useState(
    module.type === 'ai_chatbot' ? module.maxRounds : 5
  );
  const [modelType, setModelType] = useState(
    module.type === 'ai_chatbot' ? module.modelType : 'gpt-3.5-turbo'
  );
  const [systemPrompt, setSystemPrompt] = useState(
    module.type === 'ai_chatbot' ? module.systemPrompt : 'You are a helpful assistant.'
  );
  const [apiKeyField, setApiKeyField] = useState(
    module.type === 'ai_chatbot' && module.apiKeyField ? module.apiKeyField : ''
  );

  // Add validation state
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // Reset the form fields when the module changes
  useEffect(() => {
    setTitle(module.title);
    setDescription(module.description || '');
    setRequired(module.required);

    // Reset type-specific fields
    switch (module.type) {
      case 'text':
        setMinLength(module.minLength);
        setMaxLength(module.maxLength);
        setPlaceholder(module.placeholder || '');
        break;
      
      case 'plaintext':
        setContent(module.content);
        setTextVariant(module.variant || 'default');
        break;
      
      case 'likert':
        setMinLabel(module.minLabel);
        setMaxLabel(module.maxLabel);
        setSteps(module.steps);
        break;
      
      case 'select':
        setOptions([...module.options]);
        setMultiple(module.multiple);
        setMaxSelections(module.multiple ? module.maxSelections : undefined);
        break;
      
      case 'distribution':
        if (module.sourceLikertModule) {
          setSourceLikertModule(module.sourceLikertModule);
        }
        setShowDistributionPlot(module.showDistributionPlot !== false);
        if (module.initialDistribution) {
          setInitialDistributionString(JSON.stringify(module.initialDistribution, null, 2));
        }
        break;
      
      case 'vote':
        setUpvoteEnabled(module.upvoteEnabled);
        setDownvoteEnabled(module.downvoteEnabled);
        setNeutralEnabled(module.neutralEnabled);
        break;
      
      case 'ai_chatbot':
        setMaxRounds(module.maxRounds);
        setModelType(module.modelType);
        setSystemPrompt(module.systemPrompt);
        setApiKeyField(module.apiKeyField || '');
        break;
    }
  }, [module]);

  // Convert existing modules to ModuleOption format for the reference input
  const moduleOptions: ModuleOption[] = existingModules.map(mod => ({
    id: mod.id,
    title: mod.title,
    type: mod.type
  }));

  const handleAddOption = () => {
    if (newOption.trim() && !options.includes(newOption.trim())) {
      setOptions([...options, newOption.trim()]);
      setNewOption('');
    }
  };

  const handleRemoveOption = (optionToRemove: string) => {
    setOptions(options.filter(option => option !== optionToRemove));
  };

  // Validate form before submission
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    // Common validations
    if (!title.trim()) {
      newErrors.title = 'Title is required';
    }
    
    // Type-specific validations
    switch (module.type) {
      case 'likert':
        if (!minLabel.trim()) {
          newErrors.minLabel = 'Minimum label is required';
        }
        if (!maxLabel.trim()) {
          newErrors.maxLabel = 'Maximum label is required';
        }
        if (steps < 2) {
          newErrors.steps = 'At least 2 steps are required';
        }
        break;
        
      case 'plaintext':
        if (!content.trim()) {
          newErrors.content = 'Content is required';
        }
        break;
        
      case 'select':
        if (options.length < 2) {
          newErrors.options = 'At least 2 options are required';
        }
        break;
        
      case 'distribution':
        if (!sourceLikertModule) {
          newErrors.sourceLikertModule = 'A source Likert module is required';
        }
        break;
        
      case 'ai_chatbot':
        if (!systemPrompt.trim()) {
          newErrors.systemPrompt = 'System prompt is required';
        }
        break;
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    // Validate form before saving
    if (!validateForm()) {
      return;
    }
    
    // Create a copy of the original module to preserve all properties
    const updatedModule = { ...module };
    
    // Update common properties
    updatedModule.title = title;
    updatedModule.description = description || undefined;
    updatedModule.required = required;

    // Update type-specific properties
    switch (module.type) {
      case 'text':
        const textModule = updatedModule as any;
        textModule.minLength = minLength;
        textModule.maxLength = maxLength;
        textModule.placeholder = placeholder || undefined;
        break;

      case 'plaintext':
        const plainTextModule = updatedModule as any;
        plainTextModule.content = content;
        plainTextModule.variant = textVariant;
        break;

      case 'likert':
        const likertModule = updatedModule as any;
        likertModule.minLabel = minLabel;
        likertModule.maxLabel = maxLabel;
        likertModule.steps = steps;
        break;

      case 'select':
        const selectModule = updatedModule as any;
        selectModule.options = [...options];
        selectModule.multiple = multiple;
        selectModule.maxSelections = multiple ? maxSelections : undefined;
        break;

      case 'distribution':
        const distributionModule = updatedModule as any;
        distributionModule.sourceLikertModule = sourceLikertModule || undefined;
        distributionModule.showDistributionPlot = showDistributionPlot === false ? false : undefined;
        
        // Parse and validate the initialDistribution
        let initialDistribution: Record<string, number> | undefined;
        if (initialDistributionString.trim()) {
          try {
            initialDistribution = JSON.parse(initialDistributionString);
            // Validate that all keys are strings and values are numbers
            if (initialDistribution) {
              const isValid = Object.entries(initialDistribution).every(
                ([key, value]) => !isNaN(parseInt(key)) && typeof value === 'number'
              );
              if (!isValid) {
                initialDistribution = undefined;
              }
            }
          } catch (e) {
            initialDistribution = undefined;
          }
        }
        
        distributionModule.initialDistribution = initialDistribution;
        break;

      case 'vote':
        const voteModule = updatedModule as any;
        voteModule.upvoteEnabled = upvoteEnabled;
        voteModule.downvoteEnabled = downvoteEnabled;
        voteModule.neutralEnabled = neutralEnabled;
        break;

      case 'ai_chatbot':
        const aiChatbotModule = updatedModule as any;
        aiChatbotModule.maxRounds = maxRounds;
        aiChatbotModule.modelType = modelType;
        aiChatbotModule.systemPrompt = systemPrompt;
        aiChatbotModule.apiKeyField = apiKeyField || undefined;
        break;
    }

    onSave(updatedModule);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        Edit {module.type.charAt(0).toUpperCase() + module.type.slice(1)} Module
      </DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          <TextField
            fullWidth
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            error={!!errors.title}
            helperText={errors.title || ''}
          />

          <TextField
            fullWidth
            label="Module ID (Read Only)"
            value={module.id}
            InputProps={{
              readOnly: true
            }}
            helperText="Module ID cannot be changed after creation"
          />

          <ModuleReferenceInput
            fullWidth
            label="Description"
            value={description}
            onChange={setDescription}
            multiline
            rows={2}
            moduleOptions={moduleOptions}
            helperText="You can reference other modules using {module_id.property} syntax"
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
          {module.type === 'text' && (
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

          {module.type === 'plaintext' && (
            <>
              <ModuleReferenceInput
                fullWidth
                label="Content"
                value={content}
                onChange={setContent}
                multiline
                rows={4}
                required
                error={!!errors.content}
                helperText={errors.content || "You can include simple HTML tags and reference other modules using {module_id.property} syntax"}
                moduleOptions={moduleOptions}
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

          {module.type === 'likert' && (
            <Stack spacing={2}>
              <ModuleReferenceInput
                label="Minimum Label"
                value={minLabel}
                onChange={setMinLabel}
                required
                error={!!errors.minLabel}
                helperText={errors.minLabel || ''}
                moduleOptions={moduleOptions}
              />
              <ModuleReferenceInput
                label="Maximum Label"
                value={maxLabel}
                onChange={setMaxLabel}
                required
                error={!!errors.maxLabel}
                helperText={errors.maxLabel || ''}
                moduleOptions={moduleOptions}
              />
              <TextField
                type="number"
                label="Number of Steps"
                value={steps}
                onChange={(e) => setSteps(parseInt(e.target.value) || 5)}
                required
                error={!!errors.steps}
                helperText={errors.steps || ''}
              />
            </Stack>
          )}

          {module.type === 'select' && (
            <Stack spacing={2}>
              <Typography variant="subtitle1">Options</Typography>
              <Stack direction="row" spacing={1}>
                <TextField
                  fullWidth
                  value={newOption}
                  onChange={(e) => setNewOption(e.target.value)}
                  label="New Option"
                  placeholder="Enter option text"
                />
                <Button 
                  variant="contained" 
                  onClick={handleAddOption}
                  disabled={!newOption.trim() || options.includes(newOption.trim())}
                >
                  <AddIcon />
                </Button>
              </Stack>
              
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {options.map((option, index) => (
                  <Chip
                    key={index}
                    label={option}
                    onDelete={() => handleRemoveOption(option)}
                    color="primary"
                    variant="outlined"
                  />
                ))}
                {options.length === 0 && (
                  <Typography variant="body2" color="text.secondary" fontStyle="italic">
                    No options added yet
                  </Typography>
                )}
              </Box>

              <>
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
                    label="Maximum Number of Selections"
                    value={maxSelections || ''}
                    onChange={(e) => setMaxSelections(parseInt(e.target.value) || undefined)}
                    helperText="Leave blank to allow any number of selections"
                  />
                )}
              </>
              
              {options.length < 2 && errors.options && (
                <Typography color="error" variant="caption">
                  {errors.options}
                </Typography>
              )}
            </Stack>
          )}

          {module.type === 'distribution' && (
            <Stack spacing={2}>
              <Typography variant="subtitle1">Distribution Settings</Typography>
              
              {/* Source Likert Module Selection */}
              <FormControl fullWidth>
                <InputLabel>Source Likert Module</InputLabel>
                <Select
                  value={sourceLikertModule || ''}
                  onChange={(e) => setSourceLikertModule(e.target.value)}
                  label="Source Likert Module"
                >
                  <MenuItem value="">
                    <em>None</em>
                  </MenuItem>
                  {moduleOptions
                    .filter(mod => mod.type === 'likert' && (mod.pageIndex || 0) <= pageIndex)
                    .map((mod, idx) => (
                      <MenuItem key={idx} value={mod.id}>
                        {mod.title || `Likert Module ${idx + 1}`}
                      </MenuItem>
                    ))}
                </Select>
                <FormHelperText>
                  Select a Likert module from this or previous pages to display its distribution
                </FormHelperText>
              </FormControl>
              
              <ModuleReferenceInput
                fullWidth
                label="Initial Distribution Data"
                value={initialDistributionString}
                onChange={setInitialDistributionString}
                multiline
                rows={3}
                moduleOptions={moduleOptions}
                helperText="JSON format with step numbers as keys and counts as values. Example: {'1': 5, '2': 10, '3': 7, '4': 3, '5': 2}"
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
            </Stack>
          )}

          {module.type === 'vote' && (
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

          {module.type === 'ai_chatbot' && (
            <Stack spacing={2}>
              <TextField
                type="number"
                label="Maximum Conversation Rounds"
                value={maxRounds}
                onChange={(e) => setMaxRounds(parseInt(e.target.value) || 5)}
                required
              />
              
              <FormControl fullWidth>
                <InputLabel>Model Type</InputLabel>
                <Select
                  value={modelType}
                  onChange={(e) => setModelType(e.target.value)}
                  label="Model Type"
                >
                  <MenuItem value="gpt-3.5-turbo">GPT-3.5 Turbo</MenuItem>
                  <MenuItem value="gpt-4">GPT-4</MenuItem>
                  <MenuItem value="gpt-4-turbo">GPT-4 Turbo</MenuItem>
                  <MenuItem value="claude-3-opus">Claude 3 Opus</MenuItem>
                  <MenuItem value="claude-3-sonnet">Claude 3 Sonnet</MenuItem>
                  <MenuItem value="claude-3-haiku">Claude 3 Haiku</MenuItem>
                </Select>
              </FormControl>
              
              <ModuleReferenceInput
                fullWidth
                label="System Prompt"
                value={systemPrompt}
                onChange={setSystemPrompt}
                multiline
                rows={4}
                required
                error={!!errors.systemPrompt}
                helperText={errors.systemPrompt || "You can reference other modules using {module_id.property} syntax"}
                moduleOptions={moduleOptions}
              />
              
              <TextField
                fullWidth
                label="Default API Key (Optional)"
                value={apiKeyField}
                onChange={(e) => setApiKeyField(e.target.value)}
                helperText="If not provided, users will need to enter their own API key"
              />
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" color="primary">Save Changes</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ModuleConfigEditor; 