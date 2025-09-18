import React, { useState } from 'react';
import { Paper, Typography, Box, IconButton, Stack, useTheme, alpha, Divider, Tooltip, TextField, Chip, Button } from '@mui/material';
import { Delete as DeleteIcon, DragIndicator as DragIcon, Edit as EditIcon, Check as CheckIcon, Close as CloseIcon, ContentCopy as CopyIcon } from '@mui/icons-material';
import { ModuleBase, Module } from '../../types/modules';
import { processModuleReferencesPlainText, processModuleReferences } from '../../utils/moduleReferences';
import ModuleConfigEditor from './ModuleConfigEditor';

interface BaseModuleProps {
  module: ModuleBase;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  children: React.ReactNode;
  isDragging?: boolean;
  existingModuleIds?: string[];
  moduleValues?: Record<string, any>;
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

const BaseModule: React.FC<BaseModuleProps> = ({ 
  module, 
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  children,
  isDragging = false,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  const [configEditorOpen, setConfigEditorOpen] = useState(false);
  
  // Determine if the module is required
  const isRequired = module.required;

  // Process module references in title and description (always resolve references)
  const processedTitle = isEditing ? module.title : processModuleReferencesPlainText(module.title, moduleValues, module.id);
  const processedDescription = module.description && !isEditing 
    ? processModuleReferences(module.description, moduleValues, module.id) 
    : module.description;

  // Ensure we're not passing raw objects as React children
  const safeGetString = (value: any): string => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    
    // Handle arrays and complex objects by JSON stringifying them
    try {
      return JSON.stringify(value);
    } catch (e) {
      return '[Complex Object]';
    }
  };

  // Ensure module values are safely rendered
  const safeModuleValues = Object.fromEntries(
    Object.entries(moduleValues).map(([key, value]) => {
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        return [key, `[Object]`];
      }
      return [key, value];
    })
  );

  const handleSaveModuleConfig = (updatedModule: Module) => {
    if (onUpdateModule) {
      // Pass the updated module back to the parent component
      // We need to preserve the original module's type
      onUpdateModule(updatedModule as any as ModuleBase);
    }
    setConfigEditorOpen(false);
  };

  return (
    <Paper
      id={`module-${module.id}`}
      elevation={isDragging ? 4 : 1}
      sx={{ 
        position: 'relative',
        transition: 'all 0.2s ease',
        transform: isDragging ? 'scale(1.02)' : 'scale(1)',
        borderRadius: 2,
        overflow: 'hidden',
        border: `1px solid ${isDragging ? theme.palette.primary.main : theme.palette.divider}`,
        '&:hover': isEditing ? {
          boxShadow: theme.shadows[3],
          borderColor: theme.palette.primary.light,
          '& .module-actions': {
            opacity: 1,
          },
          '& .drag-handle': {
            opacity: 0.8,
          }
        } : {}
      }}
    >
      {/* Drag handle on the left */}
      {isEditing && (
        <Box 
          className="drag-handle"
          sx={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 32,
            zIndex: 10,
            opacity: isDragging ? 1 : 0.4,
            '&:hover': {
              opacity: 1,
              bgcolor: alpha(theme.palette.primary.main, 0.05)
            },
            transition: 'all 0.2s',
            cursor: 'grab',
            color: theme.palette.primary.main,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRight: `1px dashed ${alpha(theme.palette.primary.main, 0.2)}`
          }}
        >
          <DragIcon />
        </Box>
      )}
      
      {/* Action buttons at the top right */}
      {isEditing && (
        <Stack 
          direction="row" 
          spacing={1} 
          className="module-actions"
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            zIndex: 20,
            opacity: isDragging ? 1 : 0,
            transition: 'opacity 0.2s',
            padding: 0.5,
            borderRadius: 1,
            backgroundColor: alpha(theme.palette.background.paper, 0.8),
            backdropFilter: 'blur(4px)',
            // Add a subtle shadow to help distinguish the buttons from the background
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}
        >
          {onUpdateModule && (
            <IconButton 
              size="small"
              color="primary"
              sx={{
                bgcolor: alpha(theme.palette.primary.main, 0.1),
                '&:hover': {
                  bgcolor: alpha(theme.palette.primary.main, 0.2),
                },
                width: 32,
                height: 32
              }}
              onClick={() => setConfigEditorOpen(true)}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          )}
          <IconButton 
            size="small" 
            sx={{
              bgcolor: alpha(theme.palette.error.main, 0.1),
              color: theme.palette.error.main,
              '&:hover': {
                bgcolor: alpha(theme.palette.error.main, 0.2),
              },
              width: 32,
              height: 32
            }}
            onClick={() => onDelete(module.id)}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Stack>
      )}
      
      {/* Module header section with increased right padding to avoid overlap with buttons */}
      <Box sx={{ 
        p: 3, 
        pl: isEditing ? 4 : 3,
        pr: isEditing ? 6 : 3, // Extra space on the right when editing to avoid button overlap
        borderBottom: `1px solid ${theme.palette.divider}`,
        position: 'relative'
      }}>
        {/* Normal display mode */}
        <Box sx={{ 
          display: 'flex', 
          alignItems: 'flex-start', // Changed from 'center' to 'flex-start' for better alignment
          justifyContent: 'space-between', 
          mb: 1,
          flexWrap: 'wrap' // Allow wrapping on narrow screens
        }}>
          <Typography 
            variant="h6" 
            sx={{ 
              fontWeight: 500,
              maxWidth: isEditing ? 'calc(100% - 100px)' : '100%', // Limit width to avoid overlap
              mr: 2 // Add margin for spacing
            }}
          >
            {safeGetString(processedTitle)}
            {isRequired && (
              <Box 
                component="span" 
                sx={{ 
                  ml: 0.5, 
                  color: theme.palette.error.main,
                  fontSize: '0.8em',
                  fontWeight: 'bold'
                }}
              >
                *
              </Box>
            )}
          </Typography>
          
          {isEditing && (
            <Typography 
              variant="caption" 
              color="text.secondary" 
              component="div"
              sx={{ 
                fontFamily: 'monospace',
                px: 1,
                py: 0.5,
                bgcolor: alpha(theme.palette.grey[100], 0.5),
                borderRadius: 1,
                border: '1px solid',
                borderColor: 'divider',
                whiteSpace: 'nowrap',
                marginTop: 0.5, // Add space from title
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              ID: {safeGetString(module.id)}
            </Typography>
          )}
        </Box>
            
        {processedDescription && (
          <Typography 
            variant="body2" 
            color="text.secondary" 
            sx={{ 
              mt: 1,
              // Ensure the description doesn't run into the buttons
              maxWidth: isEditing ? 'calc(100% - 80px)' : '100%',
              // Allow multi-line descriptions with proper wrapping
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              lineHeight: 1.5
            }}
            {...(!isEditing && {
              component: 'div',
              dangerouslySetInnerHTML: { __html: processedDescription }
            })}
          >
            {isEditing ? safeGetString(processedDescription) : undefined}
          </Typography>
        )}
      </Box>
      
      {/* This is where the module-specific content is rendered */}
      <Box sx={{ p: 3 }}>
        {React.Children.map(children, child => {
          // Pass through React elements untouched
          if (React.isValidElement(child)) {
            return child;
          }
          
          // Handle null/undefined
          if (child === null || child === undefined) {
            return null;
          }
          
          // Handle primitive types and objects
          return safeGetString(child);
        })}
      </Box>

      {/* Configuration Editor Dialog */}
      {onUpdateModule && configEditorOpen && (
        <ModuleConfigEditor 
          open={configEditorOpen}
          onClose={() => setConfigEditorOpen(false)}
          onSave={handleSaveModuleConfig}
          module={module as any as Module}
          existingModuleIds={existingModuleIds}
          existingModules={existingModules as any as Module[]}
          pageIndex={module.pageIndex || 0}
        />
      )}
    </Paper>
  );
};

export default BaseModule; 