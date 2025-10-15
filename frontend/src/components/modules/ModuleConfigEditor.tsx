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
import { v4 as uuidv4 } from 'uuid';
import { ModuleBase, TextModule, LikertModule, SelectModule, DistributionModule, PlainTextModule, AIChatbotModule, FaceOfCrowdModule, CommentVotingModule } from '../../types/modules';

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
  const [banCopyPaste, setBanCopyPaste] = useState(
    module.type === 'text' ? (module as TextModule).banCopyPaste || false : false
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
    module.type === 'select' ? module.maxSelections : undefined
  );
  const [randomizeOptions, setRandomizeOptions] = useState(
    module.type === 'select' ? module.randomizeOptions || false : false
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
  const [distributionChartType, setDistributionChartType] = useState(
    module.type === 'distribution' ? (module as DistributionModule).chartType || 'bar' : 'bar'
  );
  const [distributionShowLegend, setDistributionShowLegend] = useState(
    module.type === 'distribution' ? (module as DistributionModule).showLegend !== false : true
  );
  const [distributionResponseThreshold, setDistributionResponseThreshold] = useState(
    module.type === 'distribution' ? (module as DistributionModule).responseThreshold || 5 : 5
  );
  const [distributionFallbackBehavior, setDistributionFallbackBehavior] = useState(
    module.type === 'distribution' ? (module as DistributionModule).fallbackBehavior || 'hide' : 'hide'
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
  const [minRounds, setMinRounds] = useState(
    module.type === 'ai_chatbot' ? (module as AIChatbotModule).minRounds || 0 : 0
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
  
  // Add state variables for the Face of the Crowd module
  const [chartType, setChartType] = useState<string>('bar');
  const [showLegend, setShowLegend] = useState<boolean>(true);
  const [responseThreshold, setResponseThreshold] = useState<number>(5);
  const [fallbackBehavior, setFallbackBehavior] = useState<'hide' | 'normal'>('hide');

  // Add state variables for CommentVoting module
  const [sourceTextModule, setSourceTextModule] = useState<string>('');
  const [sourceLikertModuleForComments, setSourceLikertModuleForComments] = useState<string>('');
  const [commentSortOrder, setCommentSortOrder] = useState<string>('random');
  const [minCommentsToVote, setMinCommentsToVote] = useState<number>(3);
  const [approveLabel, setApproveLabel] = useState<string>('Approve');
  const [disapproveLabel, setDisapproveLabel] = useState<string>('Disapprove');
  const [passLabel, setPassLabel] = useState<string>('Pass');

  // Reset the form fields when the module changes
  useEffect(() => {
    // Load module settings into state
    if (module) {
      setTitle(module.title || '');
      setDescription(module.description || '');
      setRequired(module.required || false);

      switch (module.type) {
        case 'text':
          setMinLength((module as TextModule).minLength || 0);
          setMaxLength((module as TextModule).maxLength || 0);
          setPlaceholder((module as TextModule).placeholder || '');
          setBanCopyPaste((module as TextModule).banCopyPaste || false);
          break;
        case 'likert':
          setMinLabel((module as LikertModule).minLabel || '');
          setMaxLabel((module as LikertModule).maxLabel || '');
          setSteps((module as LikertModule).steps || 5);
          break;
        case 'select':
          setOptions((module as SelectModule).options || []);
          setMultiple((module as SelectModule).multiple || false);
          setMaxSelections((module as SelectModule).maxSelections || undefined);
          setRandomizeOptions((module as SelectModule).randomizeOptions || false);
          break;
        case 'distribution':
          setSourceLikertModule((module as DistributionModule).sourceLikertModule || '');
          setShowDistributionPlot((module as DistributionModule).showDistributionPlot !== false);
          break;
        case 'plaintext':
          setContent((module as PlainTextModule).content || '');
          break;
        case 'ai_chatbot':
          setMaxRounds((module as AIChatbotModule).maxRounds || 5);
          setMinRounds((module as AIChatbotModule).minRounds || 0);
          setSystemPrompt((module as AIChatbotModule).systemPrompt || '');
          setApiKeyField((module as AIChatbotModule).apiKeyField || '');
          break;
        case 'face_of_crowd':
          setSourceLikertModule((module as FaceOfCrowdModule).sourceLikertModule || '');
          setShowLegend((module as FaceOfCrowdModule).showLegend !== false); 
          setChartType((module as FaceOfCrowdModule).chartType || 'bar');
          setResponseThreshold((module as FaceOfCrowdModule).responseThreshold || 5);
          setFallbackBehavior((module as FaceOfCrowdModule).fallbackBehavior || 'hide');
          break;
        case 'comment_voting':
          setSourceTextModule((module as CommentVotingModule).sourceTextModule || '');
          setSourceLikertModuleForComments((module as CommentVotingModule).sourceLikertModule || '');
          setCommentSortOrder((module as CommentVotingModule).sortOrder || 'random');
          setMinCommentsToVote((module as CommentVotingModule).minCommentsToVote || 3);
          setApproveLabel((module as CommentVotingModule).approveLabel || 'Approve');
          setDisapproveLabel((module as CommentVotingModule).disapproveLabel || 'Disapprove');
          setPassLabel((module as CommentVotingModule).passLabel || 'Pass');
          break;
        default:
          break;
      }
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
      
      case 'comment_voting':
        if (!sourceTextModule) {
          newErrors.sourceTextModule = 'A source Text module is required';
        }
        if (minCommentsToVote < 1) {
          newErrors.minCommentsToVote = 'Minimum comments to vote must be at least 1';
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
        textModule.banCopyPaste = banCopyPaste;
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
        selectModule.randomizeOptions = randomizeOptions;
        break;

      case 'distribution':
        const distributionModule = updatedModule as any;
        distributionModule.sourceLikertModule = sourceLikertModule || undefined;
        distributionModule.showDistributionPlot = showDistributionPlot === false ? false : undefined;
        distributionModule.chartType = distributionChartType;
        distributionModule.showLegend = distributionShowLegend === false ? false : undefined;
        distributionModule.responseThreshold = distributionResponseThreshold;
        distributionModule.fallbackBehavior = distributionFallbackBehavior;
        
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

      case 'ai_chatbot':
        const aiChatbotModule = updatedModule as any;
        aiChatbotModule.maxRounds = maxRounds;
        aiChatbotModule.minRounds = minRounds;
        aiChatbotModule.modelType = modelType;
        aiChatbotModule.systemPrompt = systemPrompt;
        aiChatbotModule.apiKeyField = apiKeyField || undefined;
        break;

      case 'face_of_crowd':
        const faceOfCrowdModule = updatedModule as any;
        faceOfCrowdModule.sourceLikertModule = sourceLikertModule || undefined;
        faceOfCrowdModule.chartType = chartType as 'bar' | 'pie' | 'line' | 'area' || undefined;
        faceOfCrowdModule.showLegend = showLegend === false ? false : undefined;
        faceOfCrowdModule.responseThreshold = responseThreshold;
        faceOfCrowdModule.fallbackBehavior = fallbackBehavior;
        break;
      
      case 'comment_voting':
        const commentVotingModule = updatedModule as any;
        commentVotingModule.sourceTextModule = sourceTextModule;
        commentVotingModule.sourceLikertModule = sourceLikertModuleForComments || undefined;
        commentVotingModule.sortOrder = commentSortOrder;
        commentVotingModule.minCommentsToVote = minCommentsToVote;
        commentVotingModule.approveLabel = approveLabel || undefined;
        commentVotingModule.disapproveLabel = disapproveLabel || undefined;
        commentVotingModule.passLabel = passLabel || undefined;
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
            sx={{ display: module.type === 'ai_chatbot' ? 'none' : 'flex' }}
          />

          {/* Type-specific settings */}
          {module.type === 'text' && (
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
                onChange={(e) => {
                  const val = Math.max(2, parseInt(e.target.value) || 5);
                  setSteps(val);
                }}
                required
                error={!!errors.steps}
                helperText={errors.steps || 'Minimum 2 steps required'}
                InputProps={{ inputProps: { min: 2 } }}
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
                    value={maxSelections === undefined ? '' : maxSelections}
                    onChange={(e) => {
                      const val = e.target.value === '' ? undefined : Math.max(1, parseInt(e.target.value) || 0);
                      setMaxSelections(val);
                    }}
                    helperText="Leave blank to allow any number of selections"
                    InputProps={{ inputProps: { min: 1 } }}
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
              <Typography variant="subtitle1">Opinion Distribution Settings</Typography>
              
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
                    .filter(mod => mod.type === 'likert')
                    .map((mod, idx) => (
                      <MenuItem key={idx} value={mod.id}>
                        {mod.title || `Likert Module ${idx + 1}`}
                      </MenuItem>
                    ))}
                </Select>
                <FormHelperText>
                  Select a Likert module to display its opinion distribution
                </FormHelperText>
              </FormControl>
              
              {/* Chart Type */}
              <FormControl fullWidth>
                <InputLabel>Chart Type</InputLabel>
                <Select
                  value={distributionChartType}
                  onChange={(e) => setDistributionChartType(e.target.value as 'bar' | 'pie' | 'line' | 'area')}
                  label="Chart Type"
                >
                  <MenuItem value="bar">Bar Chart</MenuItem>
                  <MenuItem value="pie">Pie Chart</MenuItem>
                  <MenuItem value="line">Line Chart</MenuItem>
                  <MenuItem value="area">Area Chart</MenuItem>
                </Select>
                <FormHelperText>
                  Choose the visualization style for the opinion distribution
                </FormHelperText>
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
                <FormHelperText>
                  What to display when response count is below threshold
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
                helperText="JSON format with step numbers as keys and counts as values. Example: {'1': 5, '2': 10, '3': 7, '4': 3, '5': 2} - Used as fallback data"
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
                    checked={distributionShowLegend}
                    onChange={(e) => setDistributionShowLegend(e.target.checked)}
                  />
                }
                label="Show Legend"
              />
            </Stack>
          )}

          {module.type === 'ai_chatbot' && (
            <Stack spacing={2}>
              <Typography variant="subtitle1">AI Chatbot Settings</Typography>
              
              <TextField
                type="number"
                label="Minimum Conversation Rounds"
                value={minRounds}
                onChange={(e) => {
                  const val = Math.max(0, parseInt(e.target.value) || 0);
                  setMinRounds(val);
                }}
                InputProps={{ inputProps: { min: 0 } }}
                helperText="Minimum number of rounds required before proceeding (0 = no minimum)"
              />
              
              <TextField
                type="number"
                label="Maximum Conversation Rounds"
                value={maxRounds}
                onChange={(e) => {
                  const val = Math.max(1, parseInt(e.target.value) || 5);
                  setMaxRounds(val);
                }}
                InputProps={{ inputProps: { min: 1 } }}
                helperText={maxRounds < minRounds ? "Max rounds must be greater than or equal to min rounds" : "Maximum number of rounds allowed (1 or higher)"}
                error={maxRounds < minRounds}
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

          {module.type === 'face_of_crowd' && (
            <Stack spacing={2}>
              <Typography variant="subtitle1">Face of the Crowd Settings</Typography>
              
              {/* Source Likert Module Selection */}
              <FormControl fullWidth>
                <InputLabel>Source Likert Module</InputLabel>
                <Select
                  value={sourceLikertModule}
                  onChange={(e) => setSourceLikertModule(e.target.value)}
                  label="Source Likert Module"
                >
                  <MenuItem value="">
                    <em>None</em>
                  </MenuItem>
                  {moduleOptions
                    .filter(mod => mod.type === 'likert')
                    .map((mod, idx) => (
                      <MenuItem key={idx} value={mod.id}>
                        {mod.title || `Likert Module ${idx + 1}`}
                      </MenuItem>
                    ))}
                </Select>
                <FormHelperText>
                  Select a Likert module to display its opinion distribution
                </FormHelperText>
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
                <FormHelperText>
                  Choose the visualization style for the opinion distribution
                </FormHelperText>
              </FormControl>
              
              {/* Response Threshold */}
              <TextField
                type="number"
                label="Response Threshold"
                value={responseThreshold}
                onChange={(e) => {
                  const val = Math.max(1, parseInt(e.target.value) || 5);
                  setResponseThreshold(val);
                }}
                InputProps={{ inputProps: { min: 1 } }}
                helperText="Minimum number of responses required to show real distribution"
              />
              
              {/* Fallback Behavior */}
              <FormControl fullWidth>
                <InputLabel>Fallback Behavior</InputLabel>
                <Select
                  value={fallbackBehavior}
                  onChange={(e) => setFallbackBehavior(e.target.value as 'hide' | 'normal')}
                  label="Fallback Behavior"
                >
                  <MenuItem value="hide">Hide Distribution (Show Message)</MenuItem>
                  <MenuItem value="normal">Show Normal Distribution</MenuItem>
                </Select>
                <FormHelperText>
                  What to display when response count is below threshold
                </FormHelperText>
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

          {module.type === 'comment_voting' && (
            <Stack spacing={2}>
              <Typography variant="subtitle1">Comment Voting Settings</Typography>
              
              {/* Source Text Module Selection */}
              <FormControl fullWidth required error={!!errors.sourceTextModule}>
                <InputLabel>Source Text Module</InputLabel>
                <Select
                  value={sourceTextModule}
                  onChange={(e) => setSourceTextModule(e.target.value)}
                  label="Source Text Module"
                >
                  <MenuItem value="">
                    <em>None</em>
                  </MenuItem>
                  {moduleOptions
                    .filter(mod => mod.type === 'text')
                    .map((mod, idx) => (
                      <MenuItem key={idx} value={mod.id}>
                        {mod.title || `Text Module ${idx + 1}`}
                      </MenuItem>
                    ))}
                </Select>
                <FormHelperText>
                  {errors.sourceTextModule || "Select a Text module that contains the comments to be voted on"}
                </FormHelperText>
              </FormControl>
              
              {/* Source Likert Module for Comment Sorting */}
              <FormControl fullWidth>
                <InputLabel>Source Likert Module (Optional)</InputLabel>
                <Select
                  value={sourceLikertModuleForComments || ''}
                  onChange={(e) => setSourceLikertModuleForComments(e.target.value)}
                  label="Source Likert Module (Optional)"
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
                  Optional: select a Likert module to sort comments by opinion
                </FormHelperText>
              </FormControl>
              
              {/* Sort Order */}
              <FormControl fullWidth>
                <InputLabel>Default Sort Order</InputLabel>
                <Select
                  value={commentSortOrder}
                  onChange={(e) => setCommentSortOrder(e.target.value)}
                  label="Default Sort Order"
                >
                  <MenuItem value="time">By Time (Most Recent First)</MenuItem>
                  <MenuItem value="opinion" disabled={!sourceLikertModuleForComments}>By Opinion</MenuItem>
                  <MenuItem value="random">Random (Shuffled for each user)</MenuItem>
                </Select>
                <FormHelperText>
                  {!sourceLikertModuleForComments && commentSortOrder === 'opinion' 
                    ? "Sorting by opinion requires selecting a Source Likert Module" 
                    : "Choose how comments should be sorted by default"}
                </FormHelperText>
              </FormControl>
              
              {/* Min Comments To Vote */}
              <FormControl fullWidth>
                <TextField
                  type="number"
                  label="Minimum Comments to Vote On"
                  value={minCommentsToVote}
                  onChange={(e) => {
                    const val = Math.max(1, parseInt(e.target.value) || 3);
                    setMinCommentsToVote(val);
                  }}
                  InputProps={{ inputProps: { min: 1 } }}
                  helperText="Minimum number of comments participants must vote on"
                />
              </FormControl>
              
              <TextField
                type="number"
                label="Comments Per Page"
                value={module.commentsPerPage || 5}
                onChange={(e) => {
                  const value = Math.max(1, parseInt(e.target.value) || 5);
                  onSave({
                    ...module,
                    commentsPerPage: value
                  });
                }}
                InputProps={{ inputProps: { min: 1 } }}
                helperText="Number of comments to display per page"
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
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" color="primary">Save Changes</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ModuleConfigEditor; 