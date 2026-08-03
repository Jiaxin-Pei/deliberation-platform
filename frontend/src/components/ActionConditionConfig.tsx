import React, { useState } from 'react';
import {
  Box,
  Typography,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  IconButton,
  Card,
  CardContent,
  CardActions,
  Stack,
  Chip,
  Divider,
  Alert,
  Tooltip,
  Accordion,
  AccordionSummary,
  AccordionDetails,

} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import {
  ActionCondition,
  ActionConditionType,
  ActionType,
  RandomSeedCondition,
  ModuleStateCondition,
  AlwaysCondition,
  NeverCondition,
  Module,
} from '../types/modules';

interface ActionConditionConfigProps {
  conditions: ActionCondition[];
  onChange: (conditions: ActionCondition[]) => void;
  availableModules: Module[];
  expanded?: boolean;
  onToggle?: () => void;
}

const ActionConditionConfig: React.FC<ActionConditionConfigProps> = ({
  conditions,
  onChange,
  availableModules,
  expanded = true,
  onToggle,
}) => {

  const generateConditionId = (): string => {
    return `condition_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  };

  const createNewCondition = (type: ActionConditionType = 'always'): ActionCondition => {
    const baseCondition = {
      id: generateConditionId(),
      type,
      action: 'display' as ActionType,
      elseAction: undefined,
    };

    switch (type) {
      case 'random_seed':
        return {
          ...baseCondition,
          type: 'random_seed',
          probability: 0,
        } as RandomSeedCondition;

      case 'module_state':
        return {
          ...baseCondition,
          type: 'module_state',
          targetModuleId: availableModules[0]?.id || '',
          expectedState: 'displayed',
        } as ModuleStateCondition;
      case 'always':
        return {
          ...baseCondition,
          type: 'always',
        } as AlwaysCondition;
      case 'never':
        return {
          ...baseCondition,
          type: 'never',
        } as NeverCondition;
      default:
        return {
          ...baseCondition,
          type: 'always',
        } as AlwaysCondition;
    }
  };

  const addCondition = () => {
    const newCondition = createNewCondition('always'); // Start with 'always' as default
    onChange([...conditions, newCondition]);
  };

  const removeCondition = (conditionId: string) => {
    onChange(conditions.filter(c => c.id !== conditionId));
  };

  const updateCondition = (conditionId: string, updates: Partial<ActionCondition>) => {
    onChange(conditions.map(c => 
      c.id === conditionId ? { ...c, ...updates } as ActionCondition : c
    ));
  };

  const updateConditionType = (conditionId: string, newType: ActionConditionType) => {
    const newCondition = createNewCondition(newType);
    // Keep the same ID and action from the original condition
    const originalCondition = conditions.find(c => c.id === conditionId);
    if (originalCondition) {
      newCondition.id = originalCondition.id;
      newCondition.action = originalCondition.action;
    }
    
    onChange(conditions.map(c => 
      c.id === conditionId ? newCondition : c
    ));
  };

  const getConditionTypeLabel = (type: ActionConditionType): string => {
    switch (type) {
      case 'random_seed':
        return 'Random Seed';
      case 'module_state':
        return 'Module State';
      case 'always':
        return 'Always';
      case 'never':
        return 'Never';
      default:
        return type;
    }
  };

  const getActionTypeLabel = (action: ActionType): string => {
    switch (action) {
      case 'hidden':
        return 'Hidden';
      case 'disabled':
        return 'Disabled';
      case 'display':
        return 'Display';
      default:
        return action;
    }
  };

  const getTargetModule = (condition: ModuleStateCondition): Module | undefined => {
    return availableModules.find(module => module.id === condition.targetModuleId);
  };

  const renderConditionConfig = (condition: ActionCondition) => {
    return (
      <Card key={condition.id} variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Stack spacing={2}>
            {/* Action Type Selection */}
            <FormControl fullWidth size="small">
              <InputLabel>Action (If True)</InputLabel>
              <Select
                value={condition.action}
                onChange={(e) => updateCondition(condition.id, { action: e.target.value as ActionType })}
                label="Action (If True)"
              >
                <MenuItem value="display">Display</MenuItem>
                <MenuItem value="hidden">Hidden</MenuItem>
                <MenuItem value="disabled">Disabled</MenuItem>
              </Select>
            </FormControl>

            {/* Else Action Type Selection */}
            <FormControl fullWidth size="small">
              <InputLabel>Else Action (If False)</InputLabel>
              <Select
                value={condition.elseAction || 'none'}
                onChange={(e) => updateCondition(condition.id, { 
                  elseAction: e.target.value === 'none' ? undefined : e.target.value as ActionType 
                })}
                label="Else Action (If False)"
              >
                <MenuItem value="none">No Else Action</MenuItem>
                <MenuItem value="display">Display</MenuItem>
                <MenuItem value="hidden">Hidden</MenuItem>
                <MenuItem value="disabled">Disabled</MenuItem>
              </Select>
            </FormControl>

            {/* Condition Type Selection */}
            <FormControl fullWidth size="small">
              <InputLabel>Condition Type</InputLabel>
              <Select
                value={condition.type}
                onChange={(e) => updateConditionType(condition.id, e.target.value as ActionConditionType)}
                label="Condition Type"
              >
                <MenuItem value="always">Always</MenuItem>
                <MenuItem value="never">Never</MenuItem>
                <MenuItem value="random_seed">Random Seed</MenuItem>

                <MenuItem value="module_state">Module State</MenuItem>
              </Select>
            </FormControl>

            {/* Condition-specific configuration */}
            {condition.type === 'random_seed' && (
              <Box>
                <TextField
                  fullWidth
                  label="Probability"
                  type="number"
                  size="small"
                  value={(condition as RandomSeedCondition).probability}
                  onChange={(e) => updateCondition(condition.id, { 
                    probability: Math.max(0, Math.min(1, parseFloat(e.target.value) || 0))
                  })}
                  inputProps={{ min: 0, max: 1, step: 0.01 }}
                  helperText="Probability of condition being true (0.0 = never, 1.0 = always)"
                />

              </Box>
            )}



            {condition.type === 'module_state' && (
              <Box>
                {(() => {
                  const moduleCondition = condition as ModuleStateCondition;
                  const targetModule = getTargetModule(moduleCondition);
                  const supportsValueEquals = targetModule?.type === 'select';

                  return (
                    <>
                <FormControl fullWidth size="small">
                  <InputLabel>Target Module</InputLabel>
                  <Select
                    value={moduleCondition.targetModuleId}
                    onChange={(e) => updateCondition(condition.id, {
                      targetModuleId: e.target.value,
                      expectedValue: undefined,
                    } as Partial<ModuleStateCondition>)}
                    label="Target Module"
                  >
                    {availableModules.map((module) => (
                      <MenuItem key={module.id} value={module.id}>
                        {module.title} ({module.id})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl fullWidth size="small" sx={{ mt: 1 }}>
                  <InputLabel>Expected State</InputLabel>
                  <Select
                    value={moduleCondition.expectedState}
                    onChange={(e) => updateCondition(condition.id, {
                      expectedState: e.target.value as ModuleStateCondition['expectedState'],
                      expectedValue: e.target.value === 'value_equals' ? moduleCondition.expectedValue : undefined,
                    } as Partial<ModuleStateCondition>)}
                    label="Expected State"
                  >
                    <MenuItem value="displayed">Displayed</MenuItem>
                    <MenuItem value="hidden">Hidden</MenuItem>
                    <MenuItem value="disabled">Disabled</MenuItem>
                    <MenuItem value="completed">Completed</MenuItem>
                    <MenuItem value="has_value">Has Value</MenuItem>
                    <MenuItem value="value_equals">Answer Equals</MenuItem>
                  </Select>
                </FormControl>

                {moduleCondition.expectedState === 'value_equals' && (
                  <>
                    {supportsValueEquals ? (
                      <FormControl fullWidth size="small" sx={{ mt: 1 }}>
                        <InputLabel>Expected Value</InputLabel>
                        <Select
                          value={moduleCondition.expectedValue || ''}
                          onChange={(e) => updateCondition(condition.id, {
                            expectedValue: e.target.value,
                          } as Partial<ModuleStateCondition>)}
                          label="Expected Value"
                        >
                          {(targetModule as any).options.map((option: string) => (
                            <MenuItem key={option} value={option}>
                              {option}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    ) : (
                      <Alert severity="warning" sx={{ mt: 1 }}>
                        Answer Equals is currently supported for Select modules only.
                      </Alert>
                    )}
                  </>
                )}
                    </>
                  );
                })()}
              </Box>
            )}

            {(condition.type === 'always' || condition.type === 'never') && (
              <Alert severity="info">
                This condition will {condition.type === 'always' ? 'always' : 'never'} be true.
              </Alert>
            )}
          </Stack>
        </CardContent>
        <CardActions>
          <Button
            size="small"
            color="error"
            startIcon={<DeleteIcon />}
            onClick={() => removeCondition(condition.id)}
          >
            Remove
          </Button>
        </CardActions>
      </Card>
    );
  };

  const conditionContent = (
    <Box>
      {conditions.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          No action conditions configured. The module will always be displayed normally.
        </Alert>
      )}

      {conditions.map(renderConditionConfig)}

      <Divider sx={{ my: 2 }} />

      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={addCondition}
          size="large"
        >
          Add Condition
        </Button>
      </Box>

      {conditions.length > 0 && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          <Typography variant="body2">
            <strong>Note:</strong> Multiple conditions are evaluated with OR logic. 
            If any condition is true, the corresponding action will be applied to the module.
          </Typography>
        </Alert>
      )}
    </Box>
  );

  if (onToggle !== undefined) {
    return (
      <Accordion expanded={expanded} onChange={onToggle}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Action Conditions
            </Typography>
            <Tooltip title="Configure when this module should be hidden, disabled, or displayed based on various conditions">
              <InfoIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
            </Tooltip>
            {conditions.length > 0 && (
              <Chip 
                label={`${conditions.length} condition${conditions.length !== 1 ? 's' : ''}`}
                size="small"
                color="primary"
                variant="outlined"
              />
            )}
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          {conditionContent}
        </AccordionDetails>
      </Accordion>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          Action Conditions
        </Typography>
        <Tooltip title="Configure when this module should be hidden, disabled, or displayed based on various conditions">
          <InfoIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
        </Tooltip>
      </Box>
      {conditionContent}
    </Box>
  );
};

export default ActionConditionConfig;
