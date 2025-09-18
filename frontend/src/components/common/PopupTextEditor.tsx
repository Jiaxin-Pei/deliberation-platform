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
  alpha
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

        <TextField
          fullWidth
          multiline={multiline}
          rows={isFullscreen ? 35 : rows}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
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