import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Stack,
  FormControlLabel,
  Switch,
  Chip,
  Alert,
  Button,
  Divider,
  Paper,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  InputAdornment,
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Edit as EditIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  OpenInFull as OpenInFullIcon,
} from '@mui/icons-material';
import { SpaceModule, Module } from '../types/modules';

// Default system prompt for AI Summary module
const DEFAULT_AI_SUMMARY_PROMPT = 'You are an expert assistant that creates comprehensive summaries of deliberations. Analyze all provided data including participant responses, comments, opinion distributions, and deliberation statistics. Format your response using HTML for better readability (use <h3> for section headers, <p> for paragraphs, <strong> for emphasis, <ul> and <li> for lists, <blockquote> for comment quotes). When discussing results from specific modules, always reference the module name in bold (e.g., "<strong>Module Name:</strong>"). Structure your summary to highlight: 1) Key themes and insights, 2) Opinion distributions and patterns (with module references), 3) Comments analysis - when discussing comment modules, identify high-frequency themes, provide representative example comments in blockquotes, and importantly include minority opinion comments that offer contrasting or unique perspectives, 4) Overall participation and engagement metrics. Be concise yet comprehensive.';

// Default system prompt for Comment Summarization
const DEFAULT_COMMENT_SUMMARY_PROMPT = 'You are a helpful assistant that summarizes comments from a deliberation. Format your response using HTML for better readability (use <h3> for section headers, <p> for paragraphs, <strong> for emphasis, <ul> and <li> for lists, <blockquote> for direct comment quotes). Analyze the provided comments and identify: 1) High-frequency themes and common concerns, 2) Representative example comments that illustrate major viewpoints (use blockquotes for direct quotes), 3) Minority opinions that offer contrasting or unique perspectives. Provide a concise summary highlighting key themes, concerns, and suggestions. Be balanced and ensure diverse perspectives are represented.';

interface SpaceModuleConfigPanelProps {
  module: SpaceModule;
  onUpdate: (module: SpaceModule) => void;
  onDelete: (moduleId: string) => void;
  existingModules: Module[];
  apiKeys?: Record<string, string>;
}

const SpaceModuleConfigPanel: React.FC<SpaceModuleConfigPanelProps> = ({
  module,
  onUpdate,
  onDelete,
  existingModules,
  apiKeys = {},
}) => {
  const [formData, setFormData] = useState<SpaceModule>(module);
  const [promptEditorOpen, setPromptEditorOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState('');
  const [contentEditorOpen, setContentEditorOpen] = useState(false);
  const [editingContent, setEditingContent] = useState('');

  // Update form data when module prop changes
  useEffect(() => {
    setFormData(module);
  }, [module]);

  const handleFieldChange = (field: keyof SpaceModule, value: any) => {
    const updatedModule = { ...formData, [field]: value };
    setFormData(updatedModule);
    onUpdate(updatedModule);
  };

  const handleConfigChange = (field: string, value: any) => {
    const updatedModule = {
      ...formData,
      config: { ...formData.config, [field]: value }
    };
    setFormData(updatedModule);
    onUpdate(updatedModule);
  };

  const getAvailableSourceModules = (moduleType: string) => {
    if (moduleType === 'text') {
      return existingModules.filter(m => m.type === 'text');
    }
    if (moduleType === 'likert') {
      return existingModules.filter(m => m.type === 'likert');
    }
    if (moduleType === 'select') {
      return existingModules.filter(m => m.type === 'select');
    }
    return [];
  };

  const getModuleTypeLabel = (type: string) => {
    switch (type) {
      case 'pure_display': return 'Pure Display';
      case 'ai_summary': return 'AI Summary';
      case 'response_status': return 'Response Status';
      case 'comments': return 'Comments';
      case 'opinion_distribution': return 'Opinion Distribution';
      case 'response_timeline': return 'Response Timeline';
      default: return type;
    }
  };

  const renderModuleSpecificConfig = () => {
    switch (formData.type) {
      case 'pure_display':
        return (
          <Stack spacing={2}>
            <TextField
              fullWidth
              label="Content"
              value={formData.config?.content || ''}
              onChange={(e) => handleConfigChange('content', e.target.value)}
              multiline
              rows={6}
              placeholder="Enter text content here. You can use HTML tags for formatting."
              helperText="Supports HTML formatting and module references like {module_id.property}. Click the expand icon to open full editor."
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <Tooltip title="Open full editor">
                      <IconButton
                        onClick={() => {
                          setEditingContent(formData.config?.content || '');
                          setContentEditorOpen(true);
                        }}
                        edge="end"
                        size="small"
                      >
                        <OpenInFullIcon />
                      </IconButton>
                    </Tooltip>
                  </InputAdornment>
                )
              }}
            />
            
            <FormControl fullWidth size="small">
              <InputLabel>Variant</InputLabel>
              <Select
                value={formData.config?.variant || 'default'}
                onChange={(e) => handleConfigChange('variant', e.target.value)}
                label="Variant"
              >
                <MenuItem value="default">Default</MenuItem>
                <MenuItem value="info">Info (Blue)</MenuItem>
                <MenuItem value="warning">Warning (Orange)</MenuItem>
                <MenuItem value="success">Success (Green)</MenuItem>
              </Select>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                Select visual style for the display module
              </Typography>
            </FormControl>
            
            <Alert severity="info">
              <Typography variant="body2">
                <strong>Pure Display Module</strong> shows static or dynamic content.
                Use module references to include participant responses (e.g., {'{module_id.value}'}).
              </Typography>
            </Alert>
          </Stack>
        );
      
      case 'ai_summary':
        return (
          <Stack spacing={2}>
            <Alert severity="info">
              <Typography variant="body2">
                <strong>AI Summary Module</strong> generates comprehensive summaries of the entire deliberation, 
                including all participant responses, comments, opinion distributions, and engagement statistics.
              </Typography>
            </Alert>

            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>
              AI Configuration
            </Typography>

            <FormControl fullWidth size="small">
              <InputLabel>LLM Model</InputLabel>
              <Select
                value={formData.config?.aiSummaryModel || 'gpt-4'}
                onChange={(e) => handleConfigChange('aiSummaryModel', e.target.value)}
                label="LLM Model"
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
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                Select which LLM model to use for generating the AI summary
              </Typography>
            </FormControl>

            {/* API Key Selection */}
            {Object.keys(apiKeys).length > 0 && (
              <FormControl fullWidth size="small">
                <InputLabel>API Key</InputLabel>
                <Select
                  value={formData.config?.useGlobalApiKey || 'custom'}
                  onChange={(e) => {
                    const value = e.target.value;
                    const newConfig = { ...formData.config };
                    
                    if (value === 'custom') {
                      // Remove useGlobalApiKey, keep apiKeyField
                      delete newConfig.useGlobalApiKey;
                    } else {
                      // Set useGlobalApiKey, remove apiKeyField
                      newConfig.useGlobalApiKey = value;
                      delete newConfig.apiKeyField;
                    }
                    
                    const updatedModule = {
                      ...formData,
                      config: newConfig
                    };
                    setFormData(updatedModule);
                    onUpdate(updatedModule);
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
            {(!formData.config?.useGlobalApiKey || Object.keys(apiKeys).length === 0) && (
              <TextField
                fullWidth
                label="Custom API Key"
                type="text"
                value={formData.config?.apiKeyField || ''}
                onChange={(e) => handleConfigChange('apiKeyField', e.target.value)}
                size="small"
                helperText="OpenAI API key for generating AI summaries"
                autoComplete="off"
                inputProps={{
                  autoComplete: 'off',
                  'data-form-type': 'other'
                }}
              />
            )}

            {/* Show selected API key info */}
            {formData.config?.useGlobalApiKey && apiKeys[formData.config.useGlobalApiKey] && (
              <Box sx={{ 
                p: 1, 
                bgcolor: 'primary.light', 
                color: 'primary.contrastText',
                borderRadius: 1,
                fontSize: '0.875rem'
              }}>
                Using API key: {formData.config.useGlobalApiKey}
              </Box>
            )}

            <TextField
              fullWidth
              multiline
              rows={4}
              size="small"
              label="System Prompt"
              value={formData.config?.aiSummarySystemPrompt !== undefined ? formData.config.aiSummarySystemPrompt : DEFAULT_AI_SUMMARY_PROMPT}
              onChange={(e) => handleConfigChange('aiSummarySystemPrompt', e.target.value)}
              helperText="Customize the AI prompt to control how the summary is generated. Click the expand icon to open full editor."
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <Tooltip title="Open full editor">
                      <IconButton
                        onClick={() => {
                          setEditingPrompt(formData.config?.aiSummarySystemPrompt !== undefined ? formData.config.aiSummarySystemPrompt : DEFAULT_AI_SUMMARY_PROMPT);
                          setPromptEditorOpen(true);
                        }}
                        edge="end"
                        size="small"
                      >
                        <OpenInFullIcon />
                      </IconButton>
                    </Tooltip>
                  </InputAdornment>
                )
              }}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={formData.config?.allowSystemPromptEdit || false}
                  onChange={(e) => handleConfigChange('allowSystemPromptEdit', e.target.checked)}
                />
              }
              label="Allow Public Users to Edit System Prompt"
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: -1, ml: 0 }}>
              When enabled, visitors to the deliberation space can customize the system prompt before generating the AI summary
            </Typography>
          </Stack>
        );

      case 'comments':
        const textModules = getAvailableSourceModules('text');
        return (
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Source Text Module *</InputLabel>
              <Select
                value={formData.config?.sourceTextModuleId || ''}
                onChange={(e) => handleConfigChange('sourceTextModuleId', e.target.value)}
                label="Source Text Module *"
                required
              >
                <MenuItem value="">
                  <em>Select a text module</em>
                </MenuItem>
                {textModules.map(mod => (
                  <MenuItem key={mod.id} value={mod.id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <Typography variant="body2">{mod.title}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Page {mod.pageIndex + 1} • Text Module
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                Select which text input module to pull comments from for display
              </Typography>
            </FormControl>

            <TextField
              fullWidth
              size="small"
              label="Number of Comments"
              type="number"
              value={formData.config?.maxComments || 10}
              onChange={(e) => handleConfigChange('maxComments', parseInt(e.target.value) || 10)}
              inputProps={{ min: 1, max: 50 }}
              helperText="Number of comments to display (1-50)"
            />
            
            <FormControl fullWidth size="small">
              <InputLabel>Display Vote Statistics</InputLabel>
              <Select
                multiple
                value={formData.config?.displayVoteStats || []}
                onChange={(e) => handleConfigChange('displayVoteStats', e.target.value)}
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
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                Select which vote statistics to display on comments (requires comment voting modules)
              </Typography>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Sort Comments By</InputLabel>
              <Select
                value={formData.config?.sortBy || 'votes'}
                onChange={(e) => handleConfigChange('sortBy', e.target.value)}
                label="Sort Comments By"
              >
                <MenuItem value="votes">Most Voted (Total Votes Desc)</MenuItem>
                <MenuItem value="time">Most Recent</MenuItem>
                <MenuItem value="random">Random</MenuItem>
                <MenuItem value="votes_asc">Total Votes (Lowest to Highest)</MenuItem>
                <MenuItem value="votes_desc">Total Votes (Highest to Lowest)</MenuItem>
                <MenuItem value="score_asc">Score (Lowest to Highest)</MenuItem>
                <MenuItem value="score_desc">Score (Highest to Lowest)</MenuItem>
              </Select>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                How to order the comments for display (score = approve - disapprove votes)
              </Typography>
            </FormControl>

            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>
              Comment Summarization (LLM)
            </Typography>

            <FormControlLabel
              control={
                <Switch
                  checked={formData.config?.enableSummarization || false}
                  onChange={(e) => handleConfigChange('enableSummarization', e.target.checked)}
                />
              }
              label="Enable AI Summarization"
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2, ml: 0 }}>
              Allow users to generate AI-powered summaries of all comments
            </Typography>

            {formData.config?.enableSummarization && (
              <Stack spacing={2}>
                <FormControl fullWidth size="small">
                  <InputLabel>LLM Model</InputLabel>
                  <Select
                    value={formData.config?.summarizationModel || 'gpt-4'}
                    onChange={(e) => handleConfigChange('summarizationModel', e.target.value)}
                    label="LLM Model"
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
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                    Select which LLM model to use for summarization
                  </Typography>
                </FormControl>

                {/* API Key Selection */}
                {Object.keys(apiKeys).length > 0 && (
                  <FormControl fullWidth size="small">
                    <InputLabel>API Key</InputLabel>
                    <Select
                      value={formData.config?.useGlobalApiKey || 'custom'}
                      onChange={(e) => {
                        const value = e.target.value;
                        const newConfig = { ...formData.config };
                        
                        if (value === 'custom') {
                          // Remove useGlobalApiKey, keep apiKeyField
                          delete newConfig.useGlobalApiKey;
                        } else {
                          // Set useGlobalApiKey, remove apiKeyField
                          newConfig.useGlobalApiKey = value;
                          delete newConfig.apiKeyField;
                        }
                        
                        const updatedModule = {
                          ...formData,
                          config: newConfig
                        };
                        setFormData(updatedModule);
                        onUpdate(updatedModule);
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
                {(!formData.config?.useGlobalApiKey || Object.keys(apiKeys).length === 0) && (
                  <TextField
                    fullWidth
                    label="Custom API Key"
                    type="text"
                    value={formData.config?.apiKeyField || ''}
                    onChange={(e) => handleConfigChange('apiKeyField', e.target.value)}
                    size="small"
                    helperText="OpenAI API key for summarization"
                    autoComplete="off"
                    inputProps={{
                      autoComplete: 'off',
                      'data-form-type': 'other'
                    }}
                  />
                )}

                {/* Show selected API key info */}
                {formData.config?.useGlobalApiKey && apiKeys[formData.config.useGlobalApiKey] && (
                  <Box sx={{ 
                    p: 1, 
                    bgcolor: 'primary.light', 
                    color: 'primary.contrastText',
                    borderRadius: 1,
                    fontSize: '0.875rem'
                  }}>
                    Using API key: {formData.config.useGlobalApiKey}
                  </Box>
                )}

                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  size="small"
                  label="System Prompt"
                  value={formData.config?.summarizationSystemPrompt !== undefined ? formData.config.summarizationSystemPrompt : DEFAULT_COMMENT_SUMMARY_PROMPT}
                  onChange={(e) => handleConfigChange('summarizationSystemPrompt', e.target.value)}
                  helperText="Customize the AI prompt to control how comments are summarized. This default prompt ensures balanced representation of themes and perspectives."
                />

                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.config?.includeVoteStatsInSummary !== false}
                      onChange={(e) => handleConfigChange('includeVoteStatsInSummary', e.target.checked)}
                    />
                  }
                  label="Include Vote Statistics"
                />
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: -1, ml: 0 }}>
                  Include voting data (approve/disapprove/score) in the summarization
                </Typography>
              </Stack>
            )}
          </Stack>
        );

      case 'opinion_distribution':
        const likertModules = getAvailableSourceModules('likert');
        const selectModules = getAvailableSourceModules('select');
        return (
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Source Likert Module</InputLabel>
              <Select
                value={formData.config?.sourceLikertModuleId || ''}
                onChange={(e) => handleConfigChange('sourceLikertModuleId', e.target.value)}
                label="Source Likert Module"
              >
                <MenuItem value="">
                  <em>Select a likert module</em>
                </MenuItem>
                {likertModules.map(mod => (
                  <MenuItem key={mod.id} value={mod.id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <Typography variant="body2">{mod.title}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Page {mod.pageIndex + 1} • Likert Scale ({(mod as any).steps || 5} points)
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                Select which likert scale module to create charts from (shows distribution of ratings)
              </Typography>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Source Select Module</InputLabel>
              <Select
                value={formData.config?.sourceSelectModuleId || ''}
                onChange={(e) => handleConfigChange('sourceSelectModuleId', e.target.value)}
                label="Source Select Module"
              >
                <MenuItem value="">
                  <em>Select a select module</em>
                </MenuItem>
                {selectModules.map(mod => (
                  <MenuItem key={mod.id} value={mod.id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <Typography variant="body2">{mod.title}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Page {mod.pageIndex + 1} • Select ({(mod as any).multiple ? 'Multiple' : 'Single'} Choice)
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mx: 1 }}>
                Select which multiple choice module to visualize (shows distribution of selected options)
              </Typography>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Chart Type</InputLabel>
              <Select
                value={formData.config?.chartType || 'pie'}
                onChange={(e) => handleConfigChange('chartType', e.target.value)}
                label="Chart Type"
              >
                <MenuItem value="pie">Pie Chart</MenuItem>
                <MenuItem value="bar">Bar Chart</MenuItem>
                <MenuItem value="doughnut">Doughnut Chart</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={
                <Switch
                  checked={formData.config?.showPercentages !== false}
                  onChange={(e) => handleConfigChange('showPercentages', e.target.checked)}
                />
              }
              label="Show Percentages"
            />
          </Stack>
        );

      case 'response_timeline':
        return (
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Time Granularity</InputLabel>
              <Select
                value={formData.config?.timeGranularity || 'day'}
                onChange={(e) => handleConfigChange('timeGranularity', e.target.value)}
                label="Time Granularity"
              >
                <MenuItem value="hour">Hourly</MenuItem>
                <MenuItem value="day">Daily</MenuItem>
                <MenuItem value="week">Weekly</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={
                <Switch
                  checked={formData.config?.showCumulative || false}
                  onChange={(e) => handleConfigChange('showCumulative', e.target.checked)}
                />
              }
              label="Show Cumulative Total"
            />
          </Stack>
        );

      case 'response_status':
        return (
          <Stack spacing={2}>
            <FormControlLabel
              control={
                <Switch
                  checked={formData.config?.showResponseRate !== false}
                  onChange={(e) => handleConfigChange('showResponseRate', e.target.checked)}
                />
              }
              label="Show Response Rate"
            />

            <FormControlLabel
              control={
                <Switch
                  checked={formData.config?.showAverageTime !== false}
                  onChange={(e) => handleConfigChange('showAverageTime', e.target.checked)}
                />
              }
              label="Show Average Response Time"
            />
          </Stack>
        );

      default:
        return null;
    }
  };

  return (
    <Box sx={{ p: 2, height: '100%', overflow: 'auto' }}>
      <Stack spacing={3}>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              {formData.title}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
              <Chip 
                label={getModuleTypeLabel(formData.type)}
                size="small"
                variant="outlined"
                color="primary"
              />
              <Chip 
                label={formData.enabled ? 'Enabled' : 'Disabled'}
                size="small"
                variant="outlined"
                color={formData.enabled ? 'success' : 'default'}
              />
            </Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, zIndex: 1 }}>
            <Tooltip title={formData.enabled ? 'Disable module' : 'Enable module'}>
              <IconButton 
                size="small" 
                onClick={() => {
                  handleFieldChange('enabled', !formData.enabled);
                }}
                color={formData.enabled ? 'success' : 'default'}
                sx={{ 
                  '&:hover': { 
                    backgroundColor: formData.enabled ? 'success.light' : 'action.hover' 
                  }
                }}
              >
                {formData.enabled ? <VisibilityIcon /> : <VisibilityOffIcon />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete module">
              <IconButton 
                size="small" 
                onClick={() => {
                  onDelete(formData.id);
                }}
                color="error"
                sx={{ 
                  '&:hover': { 
                    backgroundColor: 'error.light' 
                  }
                }}
              >
                <DeleteIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Divider />

        {/* Basic Settings */}
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
            Basic Settings
          </Typography>
          <Stack spacing={2}>
            <TextField
              fullWidth
              size="small"
              label="Module Title"
              value={formData.title}
              onChange={(e) => handleFieldChange('title', e.target.value)}
              required
            />

            <FormControl fullWidth size="small">
              <InputLabel>Module Type</InputLabel>
              <Select
                value={formData.type}
                onChange={(e) => {
                  const newType = e.target.value as SpaceModule['type'];
                  handleFieldChange('type', newType);
                  // Reset config when type changes
                  handleFieldChange('config', {});
                }}
                label="Module Type"
              >
                <MenuItem value="pure_display">Pure Display</MenuItem>
                <MenuItem value="ai_summary">AI Summary</MenuItem>
                <MenuItem value="response_status">Response Status</MenuItem>
                <MenuItem value="opinion_distribution">Opinion Distribution</MenuItem>
                <MenuItem value="response_timeline">Response Timeline</MenuItem>
                <MenuItem value="comments">Comments</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={
                <Switch
                  checked={formData.enabled}
                  onChange={(e) => handleFieldChange('enabled', e.target.checked)}
                />
              }
              label="Enable Module"
            />
          </Stack>
        </Box>

        <Divider />

        {/* Module-Specific Configuration */}
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
            Module Configuration
          </Typography>
          {renderModuleSpecificConfig()}
        </Box>

        <Divider />

        {/* Display Options */}
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
            Display Options
          </Typography>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Width</InputLabel>
              <Select
                value={formData.config?.width || 'half'}
                onChange={(e) => handleConfigChange('width', e.target.value)}
                label="Width"
              >
                <MenuItem value="half">Half Width</MenuItem>
                <MenuItem value="full">Full Width</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Height</InputLabel>
              <Select
                value={formData.config?.height || 'medium'}
                onChange={(e) => handleConfigChange('height', e.target.value)}
                label="Height"
              >
                <MenuItem value="small">Small</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="large">Large</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              size="small"
              label="Display Order"
              type="number"
              value={formData.order}
              onChange={(e) => handleFieldChange('order', parseInt(e.target.value) || 0)}
              inputProps={{ min: 0 }}
              helperText="Order in which this module appears (lower numbers appear first)"
            />
          </Stack>
        </Box>

        {/* Validation Warnings */}
        {formData.type === 'comments' && !formData.config?.sourceTextModuleId && (
          <Alert severity="warning">
            <Typography variant="body2">
              <strong>Note:</strong> This module requires selecting a source text module to display comments from.
            </Typography>
          </Alert>
        )}

        {formData.type === 'opinion_distribution' && 
         !formData.config?.sourceLikertModuleId && 
         !formData.config?.sourceSelectModuleId && (
          <Alert severity="warning">
            <Typography variant="body2">
              <strong>Note:</strong> This module requires selecting either a likert or select module to visualize responses.
            </Typography>
          </Alert>
        )}
      </Stack>

      {/* System Prompt Editor Dialog */}
      <Dialog 
        open={promptEditorOpen} 
        onClose={() => setPromptEditorOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Edit AI Summary System Prompt
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            rows={20}
            value={editingPrompt}
            onChange={(e) => setEditingPrompt(e.target.value)}
            variant="outlined"
            placeholder="Enter your system prompt here..."
            sx={{ mt: 1 }}
            helperText="Use HTML tags for formatting: <h3> for headers, <p> for paragraphs, <strong> for bold, <ul>/<li> for lists, <blockquote> for quotes"
          />
          <Box sx={{ mt: 2 }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setEditingPrompt(DEFAULT_AI_SUMMARY_PROMPT)}
            >
              Reset to Default
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPromptEditorOpen(false)}>
            Cancel
          </Button>
          <Button 
            onClick={() => {
              handleConfigChange('aiSummarySystemPrompt', editingPrompt);
              setPromptEditorOpen(false);
            }}
            variant="contained"
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Content Editor Dialog for Pure Display */}
      <Dialog 
        open={contentEditorOpen} 
        onClose={() => setContentEditorOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Edit Pure Display Content
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            rows={20}
            value={editingContent}
            onChange={(e) => setEditingContent(e.target.value)}
            variant="outlined"
            placeholder="Enter your content here..."
            sx={{ mt: 1 }}
            helperText="Supports HTML formatting and module references like {module_id.property}. Use HTML tags: <h3> for headers, <p> for paragraphs, <strong> for bold, <ul>/<li> for lists, <br/> for line breaks"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setContentEditorOpen(false)}>
            Cancel
          </Button>
          <Button 
            onClick={() => {
              handleConfigChange('content', editingContent);
              setContentEditorOpen(false);
            }}
            variant="contained"
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SpaceModuleConfigPanel; 