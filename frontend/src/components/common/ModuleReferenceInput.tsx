import React, { useState, useRef, useEffect } from 'react';
import { 
  TextField, 
  Popper, 
  Paper, 
  List, 
  ListItem, 
  ListItemText, 
  Chip,
  Typography,
  Box,
  useTheme,
  alpha,
  ClickAwayListener,
  Divider,
  InputAdornment,
  Tooltip,
  IconButton,
  ListSubheader
} from '@mui/material';
import { TextFieldProps } from '@mui/material/TextField';
import { InfoOutlined as InfoIcon, Code as CodeIcon, Edit as EditIcon } from '@mui/icons-material';
import PopupTextEditor from './PopupTextEditor';

export interface ModuleOption {
  id: string;
  title: string;
  type: string;
  pageIndex?: number;
}

interface ModuleReferenceInputProps extends Omit<TextFieldProps, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  moduleOptions?: ModuleOption[];
  currentModuleId?: string; // To exclude current module from suggestions
}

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

const ModuleReferenceInput: React.FC<ModuleReferenceInputProps> = ({
  value,
  onChange,
  moduleOptions = [],
  currentModuleId,
  ...textFieldProps
}) => {
  const theme = useTheme();
  const [isPopperOpen, setIsPopperOpen] = useState(false);
  const [cursorPosition, setCursorPosition] = useState<number | null>(null);
  const [filterText, setFilterText] = useState('');
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
  const [showingProperties, setShowingProperties] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [isPopupEditorOpen, setIsPopupEditorOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const popperRef = useRef<HTMLDivElement>(null);

  // Filter module options to exclude current module
  const filteredModuleOptions = moduleOptions
    .filter(option => option.id !== currentModuleId)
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
    ? getPropertySuggestions(selectedModuleId)
      .filter(prop => !filterText || prop.includes(filterText))
    : [];

  // Check if cursor is in a position where we should show module suggestions
  const checkCursorForModuleSuggestion = (cursorPos: number, text: string) => {
    if (cursorPos <= 0) return false;
    
    // Find the position of the last opened brace before cursor
    let lastOpenBrace = -1;
    for (let i = cursorPos - 1; i >= 0; i--) {
      if (text[i] === '{') {
        lastOpenBrace = i;
        break;
      } else if (text[i] === '}') {
        // If we encounter a closing brace before an opening one, no need to show suggestions
        break;
      }
    }
    
    if (lastOpenBrace === -1) return false;
    
    // Check if there's a closing brace after the last opening brace and before cursor
    for (let i = lastOpenBrace + 1; i < cursorPos; i++) {
      if (text[i] === '}') {
        return false;
      }
    }
    
    // Extract the text between the last opening brace and cursor for filtering
    const partialText = text.substring(lastOpenBrace + 1, cursorPos);
    
    // Check if we're in property selection mode (after a dot)
    const dotIndex = partialText.lastIndexOf('.');
    if (dotIndex !== -1) {
      const moduleId = partialText.substring(0, dotIndex);
      setSelectedModuleId(moduleId);
      setShowingProperties(true);
      setFilterText(partialText.substring(dotIndex + 1));
    } else {
      setShowingProperties(false);
      setSelectedModuleId(null);
      setFilterText(partialText);
    }
    
    return true;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    
    // Check cursor position for module suggestions
    const cursorPos = e.target.selectionStart;
    if (cursorPos !== null) {
      setCursorPosition(cursorPos);
      if (checkCursorForModuleSuggestion(cursorPos, newValue)) {
        setIsPopperOpen(true);
        setSelectedOptionIndex(0);
      } else {
        setIsPopperOpen(false);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
            insertModuleReference(filteredModuleOptions[selectedOptionIndex].id);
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
      case '}':
        // Auto-complete the reference when typing the closing brace
        if (cursorPosition !== null && value.charAt(cursorPosition - 1) !== '}') {
          setIsPopperOpen(false);
        }
        break;
    }
  };

  const insertModuleReference = (moduleId: string) => {
    if (cursorPosition === null || inputRef.current === null) return;
    
    // Find the position of the last opened brace before cursor
    let lastOpenBrace = -1;
    for (let i = cursorPosition - 1; i >= 0; i--) {
      if (value[i] === '{') {
        lastOpenBrace = i;
        break;
      }
    }
    
    if (lastOpenBrace === -1) return;
    
    // Check if there's already a closing brace after the cursor position
    let nextCloseBrace = -1;
    for (let i = cursorPosition; i < value.length; i++) {
      if (value[i] === '}') {
        nextCloseBrace = i;
        break;
      }
      // Stop searching if we encounter another opening brace or significant content
      if (value[i] === '{' || (value[i].trim() !== '' && value[i] !== '}')) {
        break;
      }
    }
    
    // Create the new value with the module reference inserted
    let newValue;
    let newCursorPosition;
    
    if (nextCloseBrace !== -1 && nextCloseBrace <= cursorPosition + 10) {
      // If there's a close brace nearby, use it instead of adding a new one
      newValue = 
        value.substring(0, lastOpenBrace + 1) + 
        moduleId + 
        value.substring(nextCloseBrace);
      newCursorPosition = lastOpenBrace + moduleId.length + 2; // +1 for opening brace, +1 for closing brace
    } else {
      // No close brace found, add one
      newValue = 
        value.substring(0, lastOpenBrace + 1) + 
        moduleId + 
        '}' + 
        value.substring(cursorPosition);
      newCursorPosition = lastOpenBrace + moduleId.length + 2; // +2 for the braces
    }
    
    onChange(newValue);
    
    // Close the popper
    setIsPopperOpen(false);
    
    // Set focus back to input and place cursor after inserted reference
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(newCursorPosition, newCursorPosition);
      }
    }, 0);
  };

  const insertModuleReferenceWithDot = (moduleId: string) => {
    if (cursorPosition === null || inputRef.current === null) return;
    
    // Find the position of the last opened brace before cursor
    let lastOpenBrace = -1;
    for (let i = cursorPosition - 1; i >= 0; i--) {
      if (value[i] === '{') {
        lastOpenBrace = i;
        break;
      }
    }
    
    if (lastOpenBrace === -1) return;
    
    // Create the new value with the module reference inserted, followed by a dot
    const newValue = 
      value.substring(0, lastOpenBrace + 1) + 
      moduleId + 
      '.' + 
      value.substring(cursorPosition);
    
    onChange(newValue);
    
    // Change state to show property suggestions
    setSelectedModuleId(moduleId);
    setShowingProperties(true);
    setFilterText('');
    
    // Set focus back to input and place cursor after the dot
    const newCursorPosition = lastOpenBrace + moduleId.length + 2; // +1 for the brace, +1 for the dot
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(newCursorPosition, newCursorPosition);
      }
    }, 0);
  };

  const insertPropertyReference = (property: string) => {
    if (cursorPosition === null || inputRef.current === null || !selectedModuleId) return;
    
    // Find the position of the dot before cursor
    let lastDot = -1;
    let lastOpenBrace = -1;
    
    for (let i = cursorPosition - 1; i >= 0; i--) {
      if (value[i] === '.') {
        lastDot = i;
        break;
      }
    }
    
    if (lastDot === -1) return;
    
    for (let i = lastDot - 1; i >= 0; i--) {
      if (value[i] === '{') {
        lastOpenBrace = i;
        break;
      }
    }
    
    if (lastOpenBrace === -1) return;
    
    // Check if there's already a closing brace after the cursor position
    let nextCloseBrace = -1;
    for (let i = cursorPosition; i < value.length; i++) {
      if (value[i] === '}') {
        nextCloseBrace = i;
        break;
      }
      // Stop searching if we encounter another opening brace or significant content
      if (value[i] === '{' || (value[i].trim() !== '' && value[i] !== '}')) {
        break;
      }
    }
    
    // Create the new value with the property reference inserted
    let newValue;
    let newCursorPosition;
    
    if (nextCloseBrace !== -1 && nextCloseBrace <= cursorPosition + 10) {
      // If there's a close brace nearby, use it instead of adding a new one
      newValue = 
        value.substring(0, lastDot + 1) + 
        property + 
        value.substring(nextCloseBrace);
      newCursorPosition = lastDot + property.length + 2; // +1 for the dot, +1 for the closing brace
    } else {
      // No close brace found, add one
      newValue = 
        value.substring(0, lastDot + 1) + 
        property + 
        '}' + 
        value.substring(cursorPosition);
      newCursorPosition = lastDot + property.length + 2; // +1 for the dot, +1 for the closing brace
    }
    
    onChange(newValue);
    
    // Close the popper
    setIsPopperOpen(false);
    
    // Set focus back to input and place cursor after inserted reference
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(newCursorPosition, newCursorPosition);
      }
    }, 0);
  };

  const handleClickAway = () => {
    setIsPopperOpen(false);
  };

  const handleOptionClick = (moduleId: string) => {
    insertModuleReference(moduleId);
  };

  const handlePropertyClick = (property: string) => {
    insertPropertyReference(property);
  };

  const handleOpenPopupEditor = () => {
    setIsPopupEditorOpen(true);
    setIsPopperOpen(false);
  };

  const handleSavePopupEditor = (newValue: string) => {
    onChange(newValue);
    setIsPopupEditorOpen(false);
  };

  return (
    <ClickAwayListener onClickAway={handleClickAway}>
      <Box sx={{ position: 'relative', width: '100%' }}>
        <TextField
          {...textFieldProps}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          inputRef={inputRef}
          fullWidth
          InputLabelProps={{
            shrink: true,
            ...(textFieldProps.InputLabelProps || {})
          }}
          InputProps={{
            ...textFieldProps.InputProps,
            endAdornment: (
              <>
                {textFieldProps.InputProps?.endAdornment}
                <InputAdornment position="end">
                  <Tooltip title="Open popup editor">
                    <IconButton 
                      size="small" 
                      onClick={handleOpenPopupEditor}
                      sx={{ mr: 0.5 }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Type { to reference another module. Use dot notation for properties (e.g. {module_id.property})">
                    <InfoIcon fontSize="small" sx={{ color: 'primary.main', cursor: 'help' }} />
                  </Tooltip>
                </InputAdornment>
              </>
            )
          }}
          sx={{
            '& .MuiInputBase-root': {
              fontFamily: textFieldProps.multiline ? 'inherit' : 'monospace',
              fontSize: textFieldProps.multiline ? 'inherit' : '0.9rem',
            },
            ...(textFieldProps.sx || {})
          }}
        />
        
        <Popper
          open={isPopperOpen && (filteredModuleOptions.length > 0 || propertySuggestions.length > 0)}
          anchorEl={inputRef.current}
          placement="bottom-start"
          style={{ zIndex: 1300, width: inputRef.current?.offsetWidth || 'auto', maxWidth: '100%' }}
          ref={popperRef}
        >
          <Paper 
            elevation={3} 
            sx={{ 
              mt: 0.5, 
              maxHeight: 300, 
              overflow: 'auto',
              border: `1px solid ${theme.palette.divider}`
            }}
          >
            <Typography 
              variant="caption" 
              sx={{ 
                display: 'block', 
                p: 1, 
                bgcolor: alpha(theme.palette.primary.light, 0.1), 
                borderBottom: `1px solid ${theme.palette.divider}` 
              }}
            >
              {showingProperties 
                ? `Select a property for ${selectedModuleId}`
                : 'Select a module to reference'}
            </Typography>
            
            <List dense disablePadding>
              {showingProperties ? (
                // Property suggestions
                propertySuggestions.length > 0 ? (
                  propertySuggestions.map((property, index) => (
                    <ListItem 
                      key={property}
                      button
                      selected={index === selectedOptionIndex}
                      onClick={() => handlePropertyClick(property)}
                      sx={{ 
                        py: 0.75,
                        bgcolor: index === selectedOptionIndex ? 
                          alpha(theme.palette.primary.light, 0.1) : 'transparent',
                        '&:hover': {
                          bgcolor: alpha(theme.palette.primary.light, 0.05)
                        }
                      }}
                    >
                      <ListItemText
                        primary={
                          <Typography 
                            variant="body2" 
                            component="span" 
                            sx={{ 
                              fontFamily: 'monospace',
                              fontWeight: 500
                            }}
                          >
                            {property}
                          </Typography>
                        }
                      />
                    </ListItem>
                  ))
                ) : (
                  <ListItem sx={{ py: 1 }}>
                    <ListItemText 
                      primary={
                        <Typography variant="body2" color="text.secondary">
                          No property matches found
                        </Typography>
                      } 
                    />
                  </ListItem>
                )
              ) : (
                // Module suggestions
                filteredModuleOptions.map((option, index) => (
                  <ListItem 
                    key={option.id}
                    button
                    selected={index === selectedOptionIndex}
                    onClick={() => handleOptionClick(option.id)}
                    sx={{ 
                      py: 0.75,
                      bgcolor: index === selectedOptionIndex ? 
                        alpha(theme.palette.primary.light, 0.1) : 'transparent',
                      '&:hover': {
                        bgcolor: alpha(theme.palette.primary.light, 0.05)
                      }
                    }}
                  >
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Typography 
                            variant="body2" 
                            component="span" 
                            sx={{ fontWeight: 500, mr: 1 }}
                          >
                            {option.title.length > 20 
                              ? option.title.substring(0, 20) + '...' 
                              : option.title}
                          </Typography>
                          <Chip 
                            label={option.type} 
                            size="small" 
                            variant="outlined" 
                            color="primary"
                            sx={{ 
                              height: 20, 
                              '& .MuiChip-label': { px: 0.7, fontSize: '0.7rem' } 
                            }} 
                          />
                        </Box>
                      }
                      secondary={
                        <Typography 
                          variant="caption" 
                          component="span" 
                          sx={{ 
                            fontFamily: 'monospace',
                            display: 'block'
                          }}
                        >
                          {option.id}
                        </Typography>
                      }
                    />
                  </ListItem>
                ))
              )}
            </List>
            
            {!showingProperties && filteredModuleOptions.length > 0 && (
              <Box 
                sx={{ 
                  borderTop: `1px solid ${theme.palette.divider}`,
                  p: 1,
                  bgcolor: alpha(theme.palette.info.light, 0.05)
                }}
              >
                <Typography variant="caption" color="text.secondary">
                  Tip: Press <b>.</b> after selecting a module to access specific properties
                </Typography>
              </Box>
            )}
          </Paper>
        </Popper>
        
        <PopupTextEditor
          open={isPopupEditorOpen}
          onClose={() => setIsPopupEditorOpen(false)}
          onSave={handleSavePopupEditor}
          title={`Edit ${textFieldProps.label || 'Text'}`}
          value={value}
          placeholder={textFieldProps.placeholder}
          multiline={textFieldProps.multiline}
          rows={
            textFieldProps.label?.toString().toLowerCase().includes('description') ? 30 :
            typeof textFieldProps.rows === 'number' ? textFieldProps.rows : undefined
          }
          maxLength={typeof textFieldProps.inputProps?.maxLength === 'number' ? textFieldProps.inputProps.maxLength : undefined}
          moduleOptions={moduleOptions}
          helperText={typeof textFieldProps.helperText === 'string' ? textFieldProps.helperText : undefined}
          required={textFieldProps.required}
          supportModuleReferences={true}
          supportHtml={textFieldProps.label?.toString().toLowerCase().includes('content')}
        />
      </Box>
    </ClickAwayListener>
  );
};

export default ModuleReferenceInput; 