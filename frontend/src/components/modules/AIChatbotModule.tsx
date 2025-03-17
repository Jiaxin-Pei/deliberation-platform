import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Typography, 
  TextField, 
  Button, 
  Paper, 
  Stack,
  Chip,
  CircularProgress,
  Divider,
  useTheme,
  alpha,
  List,
  ListItem,
  Avatar,
  ListItemText,
  ListItemAvatar
} from '@mui/material';
import { 
  Send as SendIcon,
  SmartToy as BotIcon,
  Person as UserIcon
} from '@mui/icons-material';
import BaseModule from './BaseModule';
import { AIChatbotModule as AIChatbotModuleType, ModuleBase } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';

interface AIChatbotModuleProps {
  module: AIChatbotModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  value?: any;
  onChange?: (value: any) => void;
  moduleValues?: Record<string, any>;
  existingModuleIds?: string[];
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

const AIChatbotModule: React.FC<AIChatbotModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  value = [],
  onChange,
  moduleValues = {},
  existingModuleIds = [],
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [round, setRound] = useState(1);
  const [apiKey, setApiKey] = useState(localStorage.getItem('openai_api_key') || '');
  const isPreviewMode = !isEditing && moduleValues && Object.keys(moduleValues).length > 0;

  // Function to process system prompt and replace {module_id} placeholders
  const processSystemPrompt = (systemPrompt: string): string => {
    return processModuleReferences(systemPrompt, moduleValues, module.id);
  };

  // Initialize with system message
  useEffect(() => {
    // Only reset messages in non-editing mode or if value doesn't exist
    if (!isEditing) {
      if (value?.messages && Array.isArray(value.messages) && value.messages.length > 0) {
        // If we have existing messages, use those
        setMessages(value.messages);
        setRound(value.round || 1);
      } else {
        // Process the system prompt for module references
        const processedSystemPrompt = processSystemPrompt(module.systemPrompt);
        
        // Start with system message and optional welcome message
        const initialMessages: Message[] = [
          { role: 'system', content: processedSystemPrompt },
          { role: 'assistant', content: 'Hello! I\'m your AI assistant. How can I help you today?' }
        ];
        setMessages(initialMessages);
        // Save initial state to the value
        if (onChange) {
          onChange({ messages: initialMessages, round: 1 });
        }
      }
    }
  }, [isEditing, module.systemPrompt, value, onChange, moduleValues, processSystemPrompt]);

  const handleSend = async () => {
    if (!input.trim()) return;
    
    const userMessage: Message = { role: 'user', content: input };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);
    
    try {
      // Skip actual API call in editing or preview mode
      if (isEditing || isPreviewMode) {
        // Simulate response in edit/preview mode
        setTimeout(() => {
          // Create a more contextual response based on the input and system prompt
          let responseContent = '';
          
          if (isPreviewMode) {
            // In preview mode, create a more realistic response that references other module values
            const matchingModuleIds = Object.keys(moduleValues).filter(id => 
              id !== module.id && input.toLowerCase().includes(id)
            );
            
            if (matchingModuleIds.length > 0) {
              // The user mentioned a module ID in their message
              const mentionedModuleId = matchingModuleIds[0];
              responseContent = `I see you mentioned ${mentionedModuleId}. Based on the value "${formatModuleValue(moduleValues[mentionedModuleId])}", I can provide a relevant response.
              
              This is a simulated AI response in preview mode showing how the AI would reference other module values.`;
            } else if (input.toLowerCase().includes("reference") || input.toLowerCase().includes("module")) {
              // The user is asking about references
              responseContent = `Module references allow dynamic content based on user responses. For example:
              
              ${
                Object.keys(moduleValues)
                  .filter(id => id !== module.id)
                  .slice(0, 2)
                  .map(id => `- Module ${id} has value: ${formatModuleValue(moduleValues[id])}`)
                  .join('\n')
              }
              
              This is how module references appear when replaced with actual values.`;
            } else {
              responseContent = `This is a simulated response in preview mode. Your system prompt:
              
              "${processSystemPrompt(module.systemPrompt)}"
              
              In the actual deliberation, users will get real AI responses based on this prompt.`;
            }
          } else {
            // Standard edit mode response
            responseContent = `This is a simulated response in preview mode. 
            In the actual module, this would be a response from the ${module.modelType} model.
            
            Note: In the actual deliberation, your system prompt will have any {module_id.property} placeholders replaced with the participant's previous responses.`;
          }
          
          const assistantMessage: Message = { 
            role: 'assistant', 
            content: responseContent
          };
          const newMessages = [...updatedMessages, assistantMessage];
          setMessages(newMessages);
          setRound(prev => prev + 1);
          setIsLoading(false);
          
          // If in participate mode, save to the response value
          if (onChange) {
            onChange({ messages: newMessages, round: round + 1 });
          }
        }, 1000);
      } else {
        // Real API call in participate mode
        if (!apiKey && !module.apiKeyField) {
          setIsLoading(false);
          const errorMessage: Message = { 
            role: 'assistant', 
            content: 'Error: No API key provided. Please contact the administrator.' 
          };
          const newMessages = [...updatedMessages, errorMessage];
          setMessages(newMessages);
          return;
        }
        
        // Make API request to OpenAI
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey || module.apiKeyField}`
          },
          body: JSON.stringify({
            model: module.modelType,
            messages: updatedMessages.filter(msg => msg.role !== 'system'),
            temperature: 0.7,
          })
        });
        
        if (!response.ok) {
          throw new Error(`API request failed: ${response.statusText}`);
        }
        
        const data = await response.json();
        const assistantMessage: Message = data.choices[0].message;
        const newMessages = [...updatedMessages, assistantMessage];
        setMessages(newMessages);
        setRound(prev => prev + 1);
        
        // Save to the response value
        if (onChange) {
          onChange({ messages: newMessages, round: round + 1 });
        }
      }
    } catch (error) {
      console.error('Error calling OpenAI API:', error);
      const errorMessage: Message = { 
        role: 'assistant', 
        content: `Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}` 
      };
      setMessages([...updatedMessages, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper function to format module values for display
  const formatModuleValue = (value: any): string => {
    if (value === null || value === undefined) {
      return 'not provided';
    }
    
    if (typeof value === 'object') {
      if (Array.isArray(value)) {
        return value.join(', ');
      }
      
      // For AI chatbot messages, extract the last user message
      if (value.messages && Array.isArray(value.messages)) {
        const userMessages = value.messages.filter((m: any) => m.role === 'user');
        if (userMessages.length > 0) {
          return `"${userMessages[userMessages.length - 1].content.substring(0, 30)}..."`;
        }
      }
      
      return JSON.stringify(value).substring(0, 30) + '...';
    }
    
    return String(value);
  };

  const renderContent = () => {
    // If in editing mode, show available module IDs helper
    if (isEditing) {
      return (
        <Box sx={{ width: '100%' }}>
          <Paper 
            elevation={2}
            sx={{ 
              p: 2, 
              minHeight: 300,
              maxHeight: 400,
              overflowY: 'auto',
              mb: 2,
              bgcolor: alpha(theme.palette.background.paper, 0.8)
            }}
          >
            <List sx={{ width: '100%' }}>
              {messages.filter(msg => msg.role !== 'system').map((message, index) => (
                <ListItem 
                  key={index}
                  alignItems="flex-start" 
                  sx={{ 
                    flexDirection: message.role === 'user' ? 'row-reverse' : 'row',
                    px: 1
                  }}
                >
                  <ListItemAvatar sx={{ minWidth: 40 }}>
                    <Avatar 
                      sx={{ 
                        bgcolor: message.role === 'user' 
                          ? theme.palette.primary.main 
                          : theme.palette.secondary.main,
                        width: 32,
                        height: 32
                      }}
                    >
                      {message.role === 'user' ? <UserIcon fontSize="small" /> : <BotIcon fontSize="small" />}
                    </Avatar>
                  </ListItemAvatar>
                  <Paper
                    sx={{
                      p: 2,
                      maxWidth: '75%',
                      backgroundColor: message.role === 'user' 
                        ? alpha(theme.palette.primary.light, 0.1)
                        : alpha(theme.palette.secondary.light, 0.1),
                      borderRadius: theme.shape.borderRadius,
                      '& .MuiTypography-root': {
                        color: theme.palette.text.primary,
                      }
                    }}
                  >
                    <Typography variant="body1" component="div">
                      {message.content.split('\n').map((line, i) => (
                        <React.Fragment key={i}>
                          {line}
                          {i < message.content.split('\n').length - 1 && <br />}
                        </React.Fragment>
                      ))}
                    </Typography>
                  </Paper>
                </ListItem>
              ))}
              {isLoading && (
                <ListItem alignItems="flex-start">
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: theme.palette.secondary.main, width: 32, height: 32 }}>
                      <BotIcon fontSize="small" />
                    </Avatar>
                  </ListItemAvatar>
                  <Box sx={{ display: 'flex', alignItems: 'center', pl: 1 }}>
                    <CircularProgress size={20} />
                    <Typography variant="body2" sx={{ ml: 1 }}>Thinking...</Typography>
                  </Box>
                </ListItem>
              )}
            </List>
          </Paper>
          
          {/* Input box */}
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth
              placeholder="Type your message..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
              disabled={isLoading || (round > module.maxRounds && !isEditing)}
              multiline
              maxRows={3}
              sx={{ flex: 1 }}
            />
            <Button 
              variant="contained" 
              color="primary"
              onClick={handleSend}
              disabled={!input.trim() || isLoading || (round > module.maxRounds && !isEditing)}
              sx={{ alignSelf: 'flex-start', mt: 1 }}
            >
              <SendIcon />
            </Button>
          </Stack>
          
          {/* Round info or API key input */}
          {!isEditing && (
            <Box sx={{ mt: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                {round > module.maxRounds 
                  ? "Maximum rounds reached" 
                  : `Round ${round}/${module.maxRounds}`}
              </Typography>
              <Chip 
                label={`Model: ${module.modelType}`} 
                size="small" 
                variant="outlined" 
                color="primary"
              />
            </Box>
          )}
          
          {isEditing && (
            <Box sx={{ mt: 4 }}>
              {!apiKey && (
                <TextField
                  fullWidth
                  label="OpenAI API Key (saved locally in your browser)"
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    localStorage.setItem('openai_api_key', e.target.value);
                  }}
                  type="password"
                  size="small"
                  helperText="Your API key is stored only in your browser and is not sent to our servers"
                  sx={{ mb: 3 }}
                />
              )}
            </Box>
          )}
        </Box>
      );
    }

    // Non-editing mode display
    return (
      <Box sx={{ width: '100%' }}>
        {/* Existing chat UI for participate mode */}
        <Paper 
          elevation={2}
          sx={{ 
            p: 2, 
            minHeight: 300,
            maxHeight: 400,
            overflowY: 'auto',
            mb: 2,
            bgcolor: alpha(theme.palette.background.paper, 0.8)
          }}
        >
          <List sx={{ width: '100%' }}>
            {messages.filter(msg => msg.role !== 'system').map((message, index) => (
              <ListItem 
                key={index}
                alignItems="flex-start" 
                sx={{ 
                  flexDirection: message.role === 'user' ? 'row-reverse' : 'row',
                  px: 1
                }}
              >
                <ListItemAvatar sx={{ minWidth: 40 }}>
                  <Avatar 
                    sx={{ 
                      bgcolor: message.role === 'user' 
                        ? theme.palette.primary.main 
                        : theme.palette.secondary.main,
                      width: 32,
                      height: 32
                    }}
                  >
                    {message.role === 'user' ? <UserIcon fontSize="small" /> : <BotIcon fontSize="small" />}
                  </Avatar>
                </ListItemAvatar>
                <Paper
                  sx={{
                    p: 2,
                    maxWidth: '75%',
                    backgroundColor: message.role === 'user' 
                      ? alpha(theme.palette.primary.light, 0.1)
                      : alpha(theme.palette.secondary.light, 0.1),
                    borderRadius: theme.shape.borderRadius,
                    '& .MuiTypography-root': {
                      color: theme.palette.text.primary,
                    }
                  }}
                >
                  <Typography variant="body1" component="div">
                    {message.content.split('\n').map((line, i) => (
                      <React.Fragment key={i}>
                        {line}
                        {i < message.content.split('\n').length - 1 && <br />}
                      </React.Fragment>
                    ))}
                  </Typography>
                </Paper>
              </ListItem>
            ))}
            {isLoading && (
              <ListItem alignItems="flex-start">
                <ListItemAvatar>
                  <Avatar sx={{ bgcolor: theme.palette.secondary.main, width: 32, height: 32 }}>
                    <BotIcon fontSize="small" />
                  </Avatar>
                </ListItemAvatar>
                <Box sx={{ display: 'flex', alignItems: 'center', pl: 1 }}>
                  <CircularProgress size={20} />
                  <Typography variant="body2" sx={{ ml: 1 }}>Thinking...</Typography>
                </Box>
              </ListItem>
            )}
          </List>
        </Paper>
        
        {/* Input box */}
        <Stack direction="row" spacing={1}>
          <TextField
            fullWidth
            placeholder="Type your message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
            disabled={isLoading || (round > module.maxRounds && !isEditing)}
            multiline
            maxRows={3}
            sx={{ flex: 1 }}
          />
          <Button 
            variant="contained" 
            color="primary"
            onClick={handleSend}
            disabled={!input.trim() || isLoading || (round > module.maxRounds && !isEditing)}
            sx={{ alignSelf: 'flex-start', mt: 1 }}
          >
            <SendIcon />
          </Button>
        </Stack>
        
        {!isEditing && (
          <Box sx={{ mt: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              {round > module.maxRounds 
                ? "Maximum rounds reached" 
                : `Round ${round}/${module.maxRounds}`}
            </Typography>
            <Chip 
              label={`Model: ${module.modelType}`} 
              size="small" 
              variant="outlined" 
              color="primary"
            />
          </Box>
        )}
      </Box>
    );
  };

  if (isEditing) {
    return (
      <BaseModule
        module={module}
        onDelete={onDelete}
        onUpdateId={onUpdateId}
        onUpdateModule={onUpdateModule}
        isEditing={isEditing}
        isDragging={isDragging}
        existingModuleIds={existingModuleIds}
        existingModules={existingModules}
        moduleValues={moduleValues}
        showDebug={showDebug}
      >
        {renderContent()}
      </BaseModule>
    );
  }

  return renderContent();
};

export default AIChatbotModule; 