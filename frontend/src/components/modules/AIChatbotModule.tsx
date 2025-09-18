import React, { useState, useEffect, useRef } from 'react';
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
  apiKeys?: Record<string, string>;
}

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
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
  showDebug = false,
  apiKeys = {}
}) => {
  const theme = useTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [round, setRound] = useState(1);
  const [apiKey, setApiKey] = useState(localStorage.getItem('openai_api_key') || '');
  const isPreviewMode = !isEditing && moduleValues && Object.keys(moduleValues).length > 0;
  const [initializedChat, setInitializedChat] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null); // Reference for the end of messages

  // Function to process system prompt and replace {module_id} placeholders
  const processSystemPrompt = (systemPrompt: string): string => {
    return processModuleReferences(systemPrompt, moduleValues, module.id);
  };

  // Helper function to get the appropriate temperature for the model
  const getModelTemperature = (modelType: string): number => {
    // GPT-5 series models only support temperature of 1 (default)
    if (modelType.startsWith('gpt-5')) {
      return 1;
    }
    // For other models (GPT-3.5, GPT-4, etc.), use 0.7
    return 0.7;
  };

  // Generate AI response based on messages
  const generateAIResponse = async (messagesForAPI: Message[]): Promise<Message | null> => {
    try {
      // Resolve API key: first try global key by name, then custom key, then fallback to saved key
      let effectiveApiKey = '';
      
      if (module.useGlobalApiKey && apiKeys[module.useGlobalApiKey]) {
        // Use global API key from configuration
        effectiveApiKey = apiKeys[module.useGlobalApiKey];
      } else if (module.apiKeyField) {
        // Use custom API key set directly on module
        effectiveApiKey = module.apiKeyField;
      } else {
        // Fallback to saved API key in localStorage
        effectiveApiKey = apiKey;
      }
      
      if (!effectiveApiKey) {
        return { 
          role: 'assistant', 
          content: 'Error: No API key provided. Please ensure an API key is set for this module.' 
        };
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${effectiveApiKey}`
        },
        body: JSON.stringify({
          model: module.modelType,
          messages: messagesForAPI,
          temperature: getModelTemperature(module.modelType),
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const errorMessage = errorData?.error?.message || `API request failed: ${response.statusText}`;
        throw new Error(errorMessage);
      }
      
      const data = await response.json();
      return data.choices[0].message;
    } catch (error) {
      console.error('Error generating initial response:', error);
      return {
        role: 'assistant',
        content: `Error initializing AI assistant: ${error instanceof Error ? error.message : 'Unknown error occurred'}`
      };
    }
  };

  // Function to initialize chat with first message from API
  const initializeChat = async () => {
    if (initializedChat || isEditing) return;
    
    // Set loading state
    setIsLoading(true);
    
    // Process the system prompt for module references
    const processedSystemPrompt = processSystemPrompt(module.systemPrompt);
    
    // Start with just the system message
    const initialMessages: Message[] = [
      { role: 'system', content: processedSystemPrompt, timestamp: new Date().toISOString() }
    ];
    
    setMessages(initialMessages);
    
    // Generate initial AI greeting based on the system prompt
    const assistantMessage = await generateAIResponse(initialMessages);
    if (assistantMessage) {
      // Add timestamp to assistant message
      assistantMessage.timestamp = new Date().toISOString();
      const newMessages = [...initialMessages, assistantMessage];
      setMessages(newMessages);
      if (onChange) {
        onChange({ messages: newMessages, round: 1 });
      }
    }
    
    setIsLoading(false);
    setInitializedChat(true);
  };

  // Function to check if element is in viewport
  const isInViewport = (element: HTMLElement): boolean => {
    const rect = element.getBoundingClientRect();
    return (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
  };

  // Set up intersection observer to detect when component is visible
  useEffect(() => {
    if (isEditing || initializedChat || !chatRef.current) return;
    
    // Create intersection observer
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !initializedChat) {
        initializeChat();
      }
    }, { threshold: 0.1 });
    
    // Start observing the chatbot component
    observer.observe(chatRef.current);
    
    // Cleanup
    return () => {
      if (chatRef.current) {
        observer.unobserve(chatRef.current);
      }
    };
  }, [isEditing, initializedChat, module.maxRounds]);

  // Handle existing messages separately to avoid dependency loop
  useEffect(() => {
    if (isEditing || initializedChat) return;
    
    if (value?.messages && Array.isArray(value.messages) && value.messages.length > 0) {
      // If we have existing messages, use those
      setMessages(value.messages);
      setRound(value.round || 1);
      setInitializedChat(true);
      
      // If this module has a completion message already, make sure it stays marked as completed
      if (value.completed || (value.round > module.maxRounds)) {
        if (onChange && !value.completed) {
          onChange({
            ...value,
            completed: true
          });
        }
      }
    }
  }, [value?.messages?.length, value?.completed, value?.round, isEditing, initializedChat, module.maxRounds, onChange]);

  // Initialize in editing mode
  useEffect(() => {
    if (isEditing && !initializedChat) {
      // In editing mode, just set a simple template response
      const processedSystemPrompt = processSystemPrompt(module.systemPrompt);
      const initialMessages: Message[] = [
        { role: 'system', content: processedSystemPrompt, timestamp: new Date().toISOString() },
        { role: 'assistant', content: 'This is a preview of the AI assistant. In the actual deliberation, the first message will be generated based on your system prompt.', timestamp: new Date().toISOString() }
      ];
      setMessages(initialMessages);
      setInitializedChat(true);
    }
  }, [isEditing]);

  // Add scroll to bottom effect when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]); // Scroll when messages change

  const handleSend = async () => {
    if (!input.trim()) return;
    
    // Don't allow sending messages if already completed
    if (value && value.completed) return;
    
    // Don't allow more messages if max rounds exceeded
    if (round > module.maxRounds) return;
    
    const userMessage: Message = { role: 'user', content: input, timestamp: new Date().toISOString() };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);
    
    try {
      // Calculate current user message count to determine if this is the final round
      const userMessageCount = updatedMessages.filter(msg => msg.role === 'user').length;
      
      // Check if this user message is the last one allowed (reaching max rounds)
      if (!isEditing && userMessageCount >= module.maxRounds) {
        setIsLoading(false);
        
        // Add completion message
        const completionMessage: Message = {
          role: 'assistant',
          content: 'Your required conversation rounds are now complete. You may proceed to the next page.',
          timestamp: new Date().toISOString()
        };
        
        const newMessages = [...updatedMessages, completionMessage];
        setMessages(newMessages);
        setRound(userMessageCount + 1); // Set round based on user message count
        
        // Set completed flag to prevent further messages
        if (onChange) {
          onChange({ 
            messages: newMessages, 
            round: userMessageCount + 1,
            completed: true
          });
        }
        
        return;
      }
      
      // Only simulate response in editing mode, not in preview mode
      if (isEditing) {
        // Simulate response in edit mode only
        setTimeout(() => {
          // Create a more contextual response based on the input and system prompt
          const responseContent = `This is a simulated response in editor mode. 
          In the actual module, this would be a response from the ${module.modelType} model.
          
          Note: In the actual deliberation, your system prompt will have any {module_id.property} placeholders replaced with the participant's previous responses.`;
          
          const assistantMessage: Message = { 
            role: 'assistant', 
            content: responseContent,
            timestamp: new Date().toISOString()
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
        // Real API call in participate and preview mode
        // Resolve API key: first try global key by name, then custom key, then fallback to saved key
        let effectiveApiKey = '';
        
        if (module.useGlobalApiKey && apiKeys[module.useGlobalApiKey]) {
          // Use global API key from configuration
          effectiveApiKey = apiKeys[module.useGlobalApiKey];
        } else if (module.apiKeyField) {
          // Use custom API key set directly on module
          effectiveApiKey = module.apiKeyField;
        } else {
          // Fallback to saved API key in localStorage
          effectiveApiKey = apiKey;
        }
        
        if (!effectiveApiKey) {
          setIsLoading(false);
          const errorMessage: Message = { 
            role: 'assistant', 
            content: 'Error: No API key provided. Please ensure an API key is set for this module.',
            timestamp: new Date().toISOString()
          };
          const newMessages = [...updatedMessages, errorMessage];
          setMessages(newMessages);
          if (onChange) {
            onChange({ messages: newMessages, round: round });
          }
          return;
        }
        
        // Add system message for OpenAI API
        const processedSystemPrompt = processSystemPrompt(module.systemPrompt);
        const messagesForAPI = [
          { role: 'system', content: processedSystemPrompt },
          ...updatedMessages.filter(msg => msg.role !== 'system')
        ];
        
        // Make API request to OpenAI
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${effectiveApiKey}`
          },
          body: JSON.stringify({
            model: module.modelType,
            messages: messagesForAPI,
            temperature: getModelTemperature(module.modelType),
          })
        });
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          const errorMessage = errorData?.error?.message || `API request failed: ${response.statusText}`;
          throw new Error(errorMessage);
        }
        
        const data = await response.json();
        const assistantMessage: Message = {
          ...data.choices[0].message,
          timestamp: new Date().toISOString()
        };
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
        content: `Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}`,
        timestamp: new Date().toISOString()
      };
      const newMessages = [...updatedMessages, errorMessage];
      setMessages(newMessages);
      if (onChange) {
        onChange({ messages: newMessages, round: round });
      }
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
        <Box sx={{ width: '100%' }} ref={chatRef}>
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
              {/* Invisible element to scroll to */}
              <div ref={messagesEndRef} />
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
              disabled={isLoading || (round > module.maxRounds && !isEditing) || (value && value.completed)}
              multiline
              maxRows={3}
              sx={{ flex: 1 }}
            />
            <Button 
              variant="contained" 
              color="primary"
              onClick={handleSend}
              disabled={!input.trim() || isLoading || round > module.maxRounds || (value && value.completed)}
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
          
          {/* Add message when max rounds are reached in editing mode */}
          {isEditing && (round > module.maxRounds || (value && value.completed)) && (
            <Typography 
              variant="body2" 
              color="success.main" 
              sx={{ 
                mt: 2, 
                p: 2, 
                bgcolor: (theme) => alpha(theme.palette.success.light, 0.1),
                borderRadius: 1,
                fontWeight: 'medium'
              }}
            >
              You have finished the required conversation rounds, you may proceed now.
            </Typography>
          )}
        </Box>
      );
    }

    // Non-editing mode display
    return (
      <Box sx={{ width: '100%' }} ref={chatRef}>
        {/* Display title and description */}
        <Box sx={{ mb: 2 }}>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 'bold' }}>
            {module.title}
          </Typography>
          {module.description && (
            <Typography 
              variant="body1" 
              color="text.secondary"
              component="div"
              sx={{ 
                mt: 1,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                lineHeight: 1.4
              }}
              dangerouslySetInnerHTML={{ __html: module.description }}
            />
          )}
          <Divider sx={{ my: 2 }} />
        </Box>
        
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
            {/* Invisible element to scroll to */}
            <div ref={messagesEndRef} />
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
            disabled={isLoading || (round > module.maxRounds && !isEditing) || (value && value.completed)}
            multiline
            maxRows={3}
            sx={{ flex: 1 }}
          />
          <Button 
            variant="contained" 
            color="primary"
            onClick={handleSend}
            disabled={!input.trim() || isLoading || round > module.maxRounds || (value && value.completed)}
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
        
        {/* Add message when max rounds are reached */}
        {!isEditing && (round > module.maxRounds || (value && value.completed)) && (
          <Typography 
            variant="body2" 
            color="success.main" 
            sx={{ 
              mt: 2, 
              p: 2, 
              bgcolor: (theme) => alpha(theme.palette.success.light, 0.1),
              borderRadius: 1,
              fontWeight: 'medium'
            }}
          >
            You have finished the required conversation rounds, you may proceed now.
          </Typography>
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