import React, { useState, useRef, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  Chip,
  List,
  ListItem,
  ListItemText,
  Divider,
  IconButton,
  Tooltip,
  Alert,
  Collapse,
  Paper,
  useTheme,
  alpha,
  Popper,
  ClickAwayListener
} from '@mui/material';
import {
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  InfoOutlined as InfoIcon,
  Code as CodeIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon
} from '@mui/icons-material';
import { ModuleOption } from './ModuleReferenceInput';

// Define known property suggestions for different module types
const moduleTypeProperties: Record<string, string[]> = {
  'text': ['value', 'title'],
  'likert': ['value', 'title'],
  'select': ['value', 'title', '0', '1', '2'], // For array access in multiple select
  'distribution': ['value', 'title'],
  'plaintext': ['title', 'content'],
  'vote': ['title', 'value'],
  'ai_chatbot': ['messages', 'messages.0', 'messages.0.content', 'title'],
};

interface PopupTextEditorProps {
  open: boolean;
  onClose: () => void;
  onSave: (value: string) => void;
  title: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  moduleOptions?: ModuleOption[];
  helperText?: string;
  required?: boolean;
  supportHtml?: boolean;
  supportModuleReferences?: boolean;
}

const PopupTextEditor: React.FC<PopupTextEditorProps> = ({
  open,
  onClose,
  onSave,
  title,
  value,
  placeholder,
  multiline = true,
  rows = 30,
  maxLength,
  moduleOptions = [],
  helperText,
  required = false,
  supportHtml = false,
  supportModuleReferences = true
}) => {
  const theme = useTheme();
  const [editValue, setEditValue] = useState(value);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const textFieldRef = useRef<HTMLTextAreaElement>(null);
  
  // State for inline module referencing dropdown
  const [isPopperOpen, setIsPopperOpen] = useState(false);
  const [cursorPosition, setCursorPosition] = useState<number | null>(null);
  const [filterText, setFilterText] = useState('');
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
  const [showingProperties, setShowingProperties] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const popperRef = useRef<HTMLDivElement>(null);

  // Filter module options for suggestions
  const filteredModuleOptions = moduleOptions
    .filter(option => 
      !filterText || 
      option.id.toLowerCase().includes(filterText.toLowerCase()) || 
      option.title.toLowerCase().includes(filterText.toLowerCase())
    );

  // Get property suggestions for a selected module
  const getPropertySuggestions = (moduleId: string): string[] => {
    const moduleType = moduleOptions.find(m => m.id === moduleId)?.type;
    if (!moduleType) return [];
    return moduleTypeProperties[moduleType] || [];
  };

  // Generate a list of property suggestions for the selected module
  const propertySuggestions = selectedModuleId
    ? getPropertySuggestions(selectedModuleId).filter(prop => 
        !filterText || prop.toLowerCase().includes(filterText.toLowerCase())
      )
    : [];

  // Reset edit value when dialog opens
  useEffect(() => {
    if (open) {
      setEditValue(value);
    }
  }, [open, value]);

  const handleSave = () => {
    if (required && !editValue.trim()) {
      return;
    }
    onSave(editValue);
    onClose();
  };

  const handleCancel = () => {
    setEditValue(value);
    onClose();
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  // Check if cursor is in a position where module suggestions should be shown
  const checkCursorForModuleSuggestion = (cursorPos: number, text: string): boolean => {
    // Look for the last opening brace before cursor
    let lastOpenBrace = -1;
    let lastCloseBrace = -1;
    
    for (let i = cursorPos - 1; i >= 0; i--) {
      if (text[i] === '{' && lastOpenBrace === -1) {
        lastOpenBrace = i;
      }
      if (text[i] === '}' && lastCloseBrace === -1) {
        lastCloseBrace = i;
      }
      
      // If we found both, break
      if (lastOpenBrace !== -1 && lastCloseBrace !== -1) {
        break;
      }
    }
    
    // Only show suggestions if we have an open brace and no close brace after it (or close brace is after cursor)
    if (lastOpenBrace !== -1 && (lastCloseBrace === -1 || lastCloseBrace < lastOpenBrace)) {
      // Extract text between brace and cursor for filtering
      const partialText = text.substring(lastOpenBrace + 1, cursorPos);
      
      // Check if we're in property selection mode (contains a dot)
      if (partialText.includes('.')) {
        const parts = partialText.split('.');
        const moduleId = parts[0];
        const propertyPart = parts.slice(1).join('.');
        
        if (moduleOptions.find(m => m.id === moduleId)) {
          setSelectedModuleId(moduleId);
          setShowingProperties(true);
          setFilterText(propertyPart);
          return true;
        }
      } else {
        // Regular module selection
        setShowingProperties(false);
        setSelectedModuleId(null);
        setFilterText(partialText);
        return true;
      }
    }
    
    return false;
  };

  // Insert module reference from dropdown
  const insertModuleReferenceFromDropdown = (moduleId: string) => {
    if (cursorPosition === null || !textFieldRef.current) return;
    
    // Find the position of the last opened brace before cursor
    let lastOpenBrace = -1;
    for (let i = cursorPosition - 1; i >= 0; i--) {
      if (editValue[i] === '{') {
        lastOpenBrace = i;
        break;
      }
    }
    
    if (lastOpenBrace === -1) return;
    
    // Check if there's already a closing brace after the cursor position
    let nextCloseBrace = -1;
    for (let i = cursorPosition; i < editValue.length; i++) {
      if (editValue[i] === '}') {
        nextCloseBrace = i;
        break;
      }
      // Stop searching if we encounter another opening brace or significant content
      if (editValue[i] === '{' || (editValue[i].trim() !== '' && editValue[i] !== '}')) {
        break;
      }
    }
    
    // Create the new value with the module reference inserted
    let newValue;
    let newCursorPosition;
    
    if (nextCloseBrace !== -1 && nextCloseBrace <= cursorPosition + 10) {
      // If there's a close brace nearby, use it instead of adding a new one
      newValue = 
        editValue.substring(0, lastOpenBrace + 1) + 
        moduleId + 
        editValue.substring(nextCloseBrace);
      newCursorPosition = lastOpenBrace + moduleId.length + 2; // +1 for opening brace, +1 for closing brace
    } else {
      // No close brace found, add one
      newValue = 
        editValue.substring(0, lastOpenBrace + 1) + 
        moduleId + 
        '}' + 
        editValue.substring(cursorPosition);
      newCursorPosition = lastOpenBrace + moduleId.length + 2; // +2 for the braces
    }
    
    setEditValue(newValue);
    
    // Close the popper
    setIsPopperOpen(false);
    
    // Set focus back to textarea and place cursor after inserted reference
    setTimeout(() => {
      if (textFieldRef.current) {
        textFieldRef.current.focus();
        textFieldRef.current.setSelectionRange(newCursorPosition, newCursorPosition);
      }
    }, 0);
  };

  // Insert module reference with dot for property access
  const insertModuleReferenceWithDot = (moduleId: string) => {
    if (cursorPosition === null || !textFieldRef.current) return;
    
    // Find the position of the last opened brace before cursor
    let lastOpenBrace = -1;
    for (let i = cursorPosition - 1; i >= 0; i--) {
      if (editValue[i] === '{') {
        lastOpenBrace = i;
        break;
      }
    }
    
    if (lastOpenBrace === -1) return;
    
    // Create the new value with the module reference inserted, followed by a dot
    const newValue = 
      editValue.substring(0, lastOpenBrace + 1) + 
      moduleId + 
      '.' + 
      editValue.substring(cursorPosition);
    
    setEditValue(newValue);
    
    // Change state to show property suggestions
    setSelectedModuleId(moduleId);
    setShowingProperties(true);
    setFilterText('');
    
    // Set focus back to textarea and place cursor after the dot
    const newCursorPosition = lastOpenBrace + moduleId.length + 2; // +1 for the brace, +1 for the dot
    setTimeout(() => {
      if (textFieldRef.current) {
        textFieldRef.current.focus();
        textFieldRef.current.setSelectionRange(newCursorPosition, newCursorPosition);
      }
    }, 0);
  };

  // Insert property reference
  const insertPropertyReference = (property: string) => {
    if (cursorPosition === null || !textFieldRef.current || !selectedModuleId) return;
    
    // Find the position of the dot before cursor
    let lastDot = -1;
    let lastOpenBrace = -1;
    
    for (let i = cursorPosition - 1; i >= 0; i--) {
      if (editValue[i] === '.') {
        lastDot = i;
        break;
      }
    }
    
    if (lastDot === -1) return;
    
    for (let i = lastDot - 1; i >= 0; i--) {
      if (editValue[i] === '{') {
        lastOpenBrace = i;
        break;
      }
    }
    
    if (lastOpenBrace === -1) return;
    
    // Check if there's already a closing brace after the cursor position
    let nextCloseBrace = -1;
    for (let i = cursorPosition; i < editValue.length; i++) {
      if (editValue[i] === '}') {
        nextCloseBrace = i;
        break;
      }
      // Stop searching if we encounter another opening brace or significant content
      if (editValue[i] === '{' || (editValue[i].trim() !== '' && editValue[i] !== '}')) {
        break;
      }
    }
    
    // Create the new value with the property reference inserted
    let newValue;
    let newCursorPosition;
    
    if (nextCloseBrace !== -1 && nextCloseBrace <= cursorPosition + 10) {
      // If there's a close brace nearby, use it instead of adding a new one
      newValue = 
        editValue.substring(0, lastDot + 1) + 
        property + 
        editValue.substring(nextCloseBrace);
      newCursorPosition = lastDot + property.length + 2; // +1 for the dot, +1 for the closing brace
    } else {
      // No close brace found, add one
      newValue = 
        editValue.substring(0, lastDot + 1) + 
        property + 
        '}' + 
        editValue.substring(cursorPosition);
      newCursorPosition = lastDot + property.length + 2; // +1 for the dot, +1 for the closing brace
    }
    
    setEditValue(newValue);
    
    // Close the popper
    setIsPopperOpen(false);
    
    // Set focus back to textarea and place cursor after inserted reference
    setTimeout(() => {
      if (textFieldRef.current) {
        textFieldRef.current.focus();
        textFieldRef.current.setSelectionRange(newCursorPosition, newCursorPosition);
      }
    }, 0);
  };

  // Insert module reference from chip click (original function)
  const insertModuleReference = (moduleId: string) => {
    if (!textFieldRef.current) return;

    const textarea = textFieldRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newValue = editValue.substring(0, start) + `{${moduleId}}` + editValue.substring(end);
    
    setEditValue(newValue);
    
    // Set cursor position after the inserted reference
    setTimeout(() => {
      if (textarea) {
        const newPosition = start + moduleId.length + 2;
        textarea.setSelectionRange(newPosition, newPosition);
        textarea.focus();
      }
    }, 0);
  };

  const getModuleReferenceHelp = () => {
    if (!supportModuleReferences || moduleOptions.length === 0) return null;

    return (
      <Box sx={{ mt: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <CodeIcon sx={{ mr: 1, fontSize: '1rem' }} />
          <Typography variant="subtitle2">Available Module References</Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {moduleOptions.map((module) => (
            <Chip
              key={module.id}
              label={`{${module.id}}`}
              size="small"
              variant="outlined"
              clickable
              onClick={() => insertModuleReference(module.id)}
              sx={{
                fontSize: '0.75rem',
                '&:hover': {
                  backgroundColor: alpha(theme.palette.primary.main, 0.1)
                }
              }}
            />
          ))}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          Click on a module reference to insert it at the cursor position
        </Typography>
      </Box>
    );
  };

  const getHtmlHelp = () => {
    if (!supportHtml) return null;

    return (
      <Box sx={{ mt: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <CodeIcon sx={{ mr: 1, fontSize: '1rem' }} />
          <Typography variant="subtitle2">HTML Tags Support</Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {['<p>', '<br>', '<strong>', '<em>', '<u>', '<h1>', '<h2>', '<h3>', '<ul>', '<ol>', '<li>'].map((tag) => (
            <Chip
              key={tag}
              label={tag}
              size="small"
              variant="outlined"
              sx={{ fontSize: '0.75rem' }}
            />
          ))}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          Basic HTML tags are supported for formatting
        </Typography>
      </Box>
    );
  };

  // Handle input change with cursor tracking
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    setEditValue(newValue);
    
    // Check cursor position for module suggestions
    const cursorPos = e.target.selectionStart;
    if (cursorPos !== null) {
      setCursorPosition(cursorPos);
      if (supportModuleReferences && checkCursorForModuleSuggestion(cursorPos, newValue)) {
        setIsPopperOpen(true);
        setSelectedOptionIndex(0);
      } else {
        setIsPopperOpen(false);
      }
    }
  };

  // Handle key events for dropdown navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLDivElement>) => {
    if (!isPopperOpen) return;
    
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (showingProperties) {
          setSelectedOptionIndex(prev => 
            prev < propertySuggestions.length - 1 ? prev + 1 : prev
          );
        } else {
          setSelectedOptionIndex(prev => 
            prev < filteredModuleOptions.length - 1 ? prev + 1 : prev
          );
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedOptionIndex(prev => prev > 0 ? prev - 1 : 0);
        break;
      case 'Enter':
        e.preventDefault();
        if (showingProperties) {
          if (propertySuggestions.length > 0) {
            insertPropertyReference(propertySuggestions[selectedOptionIndex]);
          }
        } else {
          if (filteredModuleOptions.length > 0) {
            insertModuleReferenceFromDropdown(filteredModuleOptions[selectedOptionIndex].id);
          }
        }
        break;
      case '.':
        // If we're typing a dot after a module ID, switch to property suggestion mode
        if (!showingProperties && filteredModuleOptions.length > 0 && selectedOptionIndex >= 0) {
          e.preventDefault();
          const moduleId = filteredModuleOptions[selectedOptionIndex].id;
          insertModuleReferenceWithDot(moduleId);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setIsPopperOpen(false);
        break;
    }
  };

  // Handle click away from dropdown
  const handleClickAway = () => {
    setIsPopperOpen(false);
  };

  const characterCount = editValue.length;
  const isOverLimit = Boolean(maxLength && characterCount > maxLength);

  return (
    <Dialog
      open={open}
      onClose={handleCancel}
      maxWidth={isFullscreen ? false : 'md'}
      fullWidth
      fullScreen={isFullscreen}
      PaperProps={{
        sx: {
          minHeight: isFullscreen ? '100vh' : '60vh',
          maxHeight: isFullscreen ? '100vh' : '90vh'
        }
      }}
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6">{title}</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title="Toggle Help">
              <IconButton size="small" onClick={() => setShowHelp(!showHelp)}>
                <InfoIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}>
              <IconButton size="small" onClick={toggleFullscreen}>
                {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {helperText && (
          <Typography variant="body2" color="text.secondary">
            {helperText}
          </Typography>
        )}

        <ClickAwayListener onClickAway={handleClickAway}>
          <Box sx={{ position: 'relative' }}>
            <TextField
              fullWidth
              multiline={multiline}
              rows={isFullscreen ? 35 : rows}
              value={editValue}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              variant="outlined"
              inputRef={textFieldRef}
              error={isOverLimit}
              helperText={
                maxLength ? (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{helperText}</span>
                    <span style={{ color: isOverLimit ? theme.palette.error.main : 'inherit' }}>
                      {characterCount}/{maxLength}
                    </span>
                  </Box>
                ) : (
                  helperText
                )
              }
              sx={{
                '& .MuiInputBase-root': {
                  fontFamily: 'monospace',
                  fontSize: '0.9rem',
                  lineHeight: 1.5
                }
              }}
            />
            
            {/* Module reference dropdown */}
            {supportModuleReferences && (
              <Popper
                open={isPopperOpen && (filteredModuleOptions.length > 0 || propertySuggestions.length > 0)}
                anchorEl={textFieldRef.current}
                placement="bottom-start"
                sx={{ zIndex: 1400 }}
                modifiers={[
                  {
                    name: 'offset',
                    options: {
                      offset: [0, 8],
                    },
                  },
                ]}
              >
                <Paper 
                  ref={popperRef}
                  elevation={8}
                  sx={{ 
                    maxHeight: 200, 
                    overflow: 'auto',
                    minWidth: 250,
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <List dense>
                    {showingProperties ? (
                      // Show property suggestions
                      propertySuggestions.map((property, index) => (
                        <ListItem
                          key={property}
                          button
                          selected={index === selectedOptionIndex}
                          onClick={() => insertPropertyReference(property)}
                          sx={{
                            backgroundColor: index === selectedOptionIndex 
                              ? alpha(theme.palette.primary.main, 0.1) 
                              : 'transparent',
                            '&:hover': {
                              backgroundColor: alpha(theme.palette.primary.main, 0.05)
                            }
                          }}
                        >
                          <ListItemText 
                            primary={property}
                            secondary={`Property of ${selectedModuleId}`}
                            primaryTypographyProps={{
                              fontFamily: 'monospace',
                              fontSize: '0.9rem'
                            }}
                          />
                        </ListItem>
                      ))
                    ) : (
                      // Show module suggestions
                      filteredModuleOptions.map((option, index) => (
                        <ListItem
                          key={option.id}
                          button
                          selected={index === selectedOptionIndex}
                          onClick={() => insertModuleReferenceFromDropdown(option.id)}
                          sx={{
                            backgroundColor: index === selectedOptionIndex 
                              ? alpha(theme.palette.primary.main, 0.1) 
                              : 'transparent',
                            '&:hover': {
                              backgroundColor: alpha(theme.palette.primary.main, 0.05)
                            }
                          }}
                        >
                          <ListItemText 
                            primary={option.id}
                            secondary={option.title}
                            primaryTypographyProps={{
                              fontFamily: 'monospace',
                              fontSize: '0.9rem'
                            }}
                          />
                        </ListItem>
                      ))
                    )}
                  </List>
                </Paper>
              </Popper>
            )}
          </Box>
        </ClickAwayListener>

        <Collapse in={showHelp}>
          <Paper 
            elevation={0} 
            sx={{ 
              p: 2, 
              bgcolor: alpha(theme.palette.info.main, 0.05),
              border: `1px solid ${alpha(theme.palette.info.main, 0.2)}`
            }}
          >
            <Typography variant="subtitle2" sx={{ mb: 2, color: 'info.main' }}>
              Editing Help
            </Typography>
            
            {getModuleReferenceHelp()}
            {getHtmlHelp()}
            
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary">
                • Use line breaks to create paragraphs
                {supportModuleReferences && " • Module references will be replaced with actual values when displayed"}
                {supportHtml && " • HTML tags will be rendered in the final output"}
              </Typography>
            </Box>
          </Paper>
        </Collapse>

        {required && !editValue.trim() && (
          <Alert severity="error" sx={{ mt: 1 }}>
            This field is required and cannot be empty.
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={handleCancel} variant="outlined">
          Cancel
        </Button>
        <Button 
          onClick={handleSave} 
          variant="contained"
          disabled={required && !editValue.trim()}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PopupTextEditor; 