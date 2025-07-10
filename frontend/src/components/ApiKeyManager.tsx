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
} from '@mui/icons-material';

interface ApiKeyManagerProps {
  apiKeys: Record<string, string>;
  onUpdateApiKeys: (apiKeys: Record<string, string>) => void;
  expanded: boolean;
  onToggleExpanded: () => void;
}

const ApiKeyManager: React.FC<ApiKeyManagerProps> = ({
  apiKeys,
  onUpdateApiKeys,
  expanded,
  onToggleExpanded,
}) => {
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyValue, setNewKeyValue] = useState('');
  const [error, setError] = useState('');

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
    const updatedApiKeys = { ...apiKeys };
    delete updatedApiKeys[keyName];
    onUpdateApiKeys(updatedApiKeys);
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
    </>
  );
};

export default ApiKeyManager; 