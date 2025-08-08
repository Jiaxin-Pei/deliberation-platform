import React, { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  IconButton,
  Stack,
  Paper,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
  Chip,
  Tooltip,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  VpnKey as VpnKeyIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { Module } from '../types/modules';

interface ApiKeyManagerProps {
  apiKeys: Record<string, string>;
  onUpdateApiKeys: (apiKeys: Record<string, string>) => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  modules?: Module[];
  onUpdateModules?: (modules: Module[]) => void;
}

const ApiKeyManager: React.FC<ApiKeyManagerProps> = ({
  apiKeys,
  onUpdateApiKeys,
  expanded,
  onToggleExpanded,
  modules = [],
  onUpdateModules,
}) => {
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyValue, setNewKeyValue] = useState('');
  const [error, setError] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [keyToDelete, setKeyToDelete] = useState<string>('');
  const [modulesUsingKey, setModulesUsingKey] = useState<Module[]>([]);

  const findModulesUsingApiKey = (keyName: string): Module[] => {
    return modules.filter(module => 
      module.type === 'ai_chatbot' && 
      (module as any).useGlobalApiKey === keyName
    );
  };

  const handleAddApiKey = () => {
    setError('');
    
    if (!newKeyName.trim()) {
      setError('Key name is required');
      return;
    }
    
    if (!newKeyValue.trim()) {
      setError('API key value is required');
      return;
    }
    
    if (apiKeys[newKeyName]) {
      setError('A key with this name already exists');
      return;
    }
    
    const updatedApiKeys = {
      ...apiKeys,
      [newKeyName]: newKeyValue,
    };
    
    onUpdateApiKeys(updatedApiKeys);
    setAddDialogOpen(false);
    setNewKeyName('');
    setNewKeyValue('');
  };

  const handleDeleteApiKey = (keyName: string) => {
    const usingModules = findModulesUsingApiKey(keyName);
    
    if (usingModules.length > 0) {
      // Show warning dialog if modules are using this key
      setKeyToDelete(keyName);
      setModulesUsingKey(usingModules);
      setDeleteDialogOpen(true);
    } else {
      // Direct deletion if no modules are using this key
      confirmDeleteApiKey(keyName);
    }
  };

  const confirmDeleteApiKey = (keyName: string) => {
    const updatedApiKeys = { ...apiKeys };
    delete updatedApiKeys[keyName];
    onUpdateApiKeys(updatedApiKeys);
    
    // Reset API key references in modules that were using this key
    if (onUpdateModules && modulesUsingKey.length > 0) {
      const updatedModules = modules.map(module => {
        if (module.type === 'ai_chatbot' && (module as any).useGlobalApiKey === keyName) {
          const updatedModule = { ...module };
          delete (updatedModule as any).useGlobalApiKey;
          // Reset to empty apiKeyField so user must specify a new key
          (updatedModule as any).apiKeyField = '';
          return updatedModule;
        }
        return module;
      });
      onUpdateModules(updatedModules);
    }
    
    // Close dialog and reset state
    setDeleteDialogOpen(false);
    setKeyToDelete('');
    setModulesUsingKey([]);
  };

  const handleCancelDelete = () => {
    setDeleteDialogOpen(false);
    setKeyToDelete('');
    setModulesUsingKey([]);
  };

  const handleCloseAddDialog = () => {
    setAddDialogOpen(false);
    setNewKeyName('');
    setNewKeyValue('');
    setError('');
  };



  const maskApiKey = (key: string) => {
    if (key.length <= 8) return '***';
    return key.slice(0, 4) + '***' + key.slice(-4);
  };

  return (
    <>
      <Accordion expanded={expanded} onChange={onToggleExpanded}>
        <AccordionSummary
          expandIcon={<ExpandMoreIcon />}
          sx={{
            '& .MuiAccordionSummary-content': {
              alignItems: 'center',
            },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <VpnKeyIcon color="primary" />
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              API Keys
            </Typography>
            <Chip
              label={Object.keys(apiKeys).length}
              size="small"
              color="primary"
              variant="outlined"
            />
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              Configure API keys for AI chatbot modules. These keys will be available for selection when configuring AI chatbot modules.
            </Typography>
            
            {Object.keys(apiKeys).length === 0 ? (
              <Alert severity="info" sx={{ mb: 2 }}>
                No API keys configured. Add an API key to use in AI chatbot modules.
              </Alert>
            ) : (
              <Paper variant="outlined" sx={{ p: 0 }}>
                <List disablePadding>
                  {Object.entries(apiKeys).map(([name, key], index) => (
                    <React.Fragment key={name}>
                      <ListItem>
                        <ListItemText
                          primary={name}
                          secondary={
                            <Typography variant="body2" color="text.secondary">
                              {maskApiKey(key)}
                            </Typography>
                          }
                        />
                        <ListItemSecondaryAction>
                          <Tooltip title="Delete API key">
                            <IconButton
                              edge="end"
                              onClick={() => handleDeleteApiKey(name)}
                              color="error"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Tooltip>
                        </ListItemSecondaryAction>
                      </ListItem>
                      {index < Object.keys(apiKeys).length - 1 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              </Paper>
            )}
            
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => setAddDialogOpen(true)}
              sx={{ alignSelf: 'flex-start' }}
            >
              Add API Key
            </Button>
          </Stack>
        </AccordionDetails>
      </Accordion>

      <Dialog open={addDialogOpen} onClose={handleCloseAddDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Add API Key</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && (
              <Alert severity="error">{error}</Alert>
            )}
            <TextField
              fullWidth
              label="Key Name"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g., OpenAI Production"
              helperText="A descriptive name for this API key"
            />
            <TextField
              fullWidth
              label="API Key"
              type="password"
              value={newKeyValue}
              onChange={(e) => setNewKeyValue(e.target.value)}
              placeholder="sk-..."
              helperText="The actual API key value"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseAddDialog}>Cancel</Button>
          <Button onClick={handleAddApiKey} variant="contained">
            Add Key
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog 
        open={deleteDialogOpen} 
        onClose={handleCancelDelete} 
        maxWidth="sm" 
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningIcon color="warning" />
          Delete API Key
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="warning">
              <Typography variant="body2">
                The API key <strong>"{keyToDelete}"</strong> is currently being used by {modulesUsingKey.length} AI chatbot module{modulesUsingKey.length !== 1 ? 's' : ''}.
              </Typography>
            </Alert>
            
            <Typography variant="body2">
              The following modules are using this API key:
            </Typography>
            
            <Paper variant="outlined" sx={{ p: 1, maxHeight: 200, overflow: 'auto' }}>
              <List dense>
                {modulesUsingKey.map((module, index) => (
                  <ListItem key={module.id} disablePadding>
                    <ListItemText
                      primary={module.title || module.id}
                      secondary={`Module ID: ${module.id} (Page ${(module.pageIndex || 0) + 1})`}
                    />
                  </ListItem>
                ))}
              </List>
            </Paper>
            
            <Typography variant="body2" color="text.secondary">
              If you continue, these modules will be reset to use custom API keys, and you'll need to configure them again before the deliberation can be updated successfully.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDelete}>Cancel</Button>
          <Button 
            onClick={() => confirmDeleteApiKey(keyToDelete)} 
            variant="contained" 
            color="error"
          >
            Delete Anyway
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ApiKeyManager; 