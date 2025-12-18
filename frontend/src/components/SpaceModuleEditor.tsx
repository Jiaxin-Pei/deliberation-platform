import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Stack,
  Typography,
  FormControlLabel,
  Switch,
  Box,
  Chip,
  Alert,
} from '@mui/material';
import { SpaceModule, Module } from '../types/modules';
import { v4 as uuidv4 } from 'uuid';

interface SpaceModuleEditorProps {
  open: boolean;
  onClose: () => void;
  onSave: (module: SpaceModule) => void;
  module?: SpaceModule;
  existingModules: Module[];
  isEditMode?: boolean;
}

const SpaceModuleEditor: React.FC<SpaceModuleEditorProps> = ({
  open,
  onClose,
  onSave,
  module,
  existingModules,
  isEditMode = false,
}) => {
  const [formData, setFormData] = useState<SpaceModule>(
    module || {
      id: uuidv4(),
      type: 'response_status',
      title: '',
      enabled: true,
      order: 0,
      config: {},
    }
  );

  // Update form data when module prop changes (for editing)
  useEffect(() => {
    if (module) {
      setFormData(module);
    } else {
      setFormData({
        id: uuidv4(),
        type: 'response_status',
        title: '',
        enabled: true,
        order: 0,
        config: {},
      });
    }
  }, [module]);

  const handleSave = () => {
    if (!formData.title.trim()) {
      return;
    }
    onSave(formData);
    onClose();
  };

  const handleFieldChange = (field: keyof SpaceModule, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleConfigChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      config: { ...prev.config, [field]: value }
    }));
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
              helperText="Supports HTML formatting and module references like {module_id.property}"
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
          <Alert severity="info">
            <Typography variant="body2">
              <strong>AI Summary Module</strong> generates comprehensive summaries of the entire deliberation.
              Configure API key and model settings after creation.
            </Typography>
          </Alert>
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

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {isEditMode ? 'Edit Space Module' : 'Add Space Module'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          <TextField
            fullWidth
            label="Module Title"
            value={formData.title}
            onChange={(e) => handleFieldChange('title', e.target.value)}
            size="small"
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
                setFormData(prev => ({ ...prev, config: {} }));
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

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
              Module Configuration
            </Typography>
            {renderModuleSpecificConfig()}
          </Box>

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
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
            </Stack>
          </Box>

          {formData.type === 'comments' && !formData.config?.sourceTextModuleId && (
            <Box sx={{ p: 2, bgcolor: 'warning.light', borderRadius: 1 }}>
              <Typography variant="body2" color="warning.dark">
                <strong>Note:</strong> This module requires selecting a source text module to display comments from.
              </Typography>
            </Box>
          )}

          {formData.type === 'opinion_distribution' && 
           !formData.config?.sourceLikertModuleId && 
           !formData.config?.sourceSelectModuleId && (
            <Box sx={{ p: 2, bgcolor: 'warning.light', borderRadius: 1 }}>
              <Typography variant="body2" color="warning.dark">
                <strong>Note:</strong> This module requires selecting either a likert or select module to visualize responses.
              </Typography>
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button 
          onClick={handleSave} 
          variant="contained"
          disabled={!formData.title.trim()}
        >
          {isEditMode ? 'Update' : 'Add'} Module
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SpaceModuleEditor; 