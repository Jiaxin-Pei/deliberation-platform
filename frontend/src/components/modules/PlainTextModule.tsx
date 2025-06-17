import React from 'react';
import { 
  Box, 
  Typography, 
  Paper,
  useTheme,
  alpha,
  Alert,
  AlertTitle,
  Tooltip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip
} from '@mui/material';
import { 
  Info as InfoIcon,
  Warning as WarningIcon, 
  CheckCircle as SuccessIcon,
  ExpandMore as ExpandMoreIcon,
  Code as CodeIcon
} from '@mui/icons-material';
import BaseModule from './BaseModule';
import { PlainTextModule as PlainTextModuleType, ModuleBase } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';

interface PlainTextModuleProps {
  module: PlainTextModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  existingModuleIds?: string[];
  moduleValues?: Record<string, any>;
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

const getModuleStructure = (module: any, moduleValues: any) => {
  // Get the module's current value
  const currentValue = moduleValues[module.id];

  // Return the complete module structure
  return {
    // Module configuration
    ...module,
    
    // Current module state/value
    ...(currentValue || {}),
    
    // Ensure value is always included even if undefined
    value: currentValue?.value
  };
};

const PlainTextModule: React.FC<PlainTextModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  const isPreviewMode = !isEditing && moduleValues && Object.keys(moduleValues).length > 0;
  
  // Function to preprocess content with newlines before processing references
  const processContent = (content: string): string => {
    // Replace newlines with <br /> tags
    content = content.replace(/\n/g, '<br />');
    
    // Process module references, passing the current module ID for self-references
    return processModuleReferences(content, moduleValues, module.id);
  };

  // Helper function to format the moduleValues for debugging
  const formatDebugValue = (value: any): React.ReactNode => {
    if (value === null || value === undefined) {
      return <span style={{ color: '#999' }}>null</span>;
    }
    
    if (typeof value === 'object') {
      if (Array.isArray(value)) {
        return (
          <Box>
            <Typography variant="caption" color="text.secondary">Array [{value.length}]</Typography>
            <Box sx={{ pl: 2 }}>
              {value.map((item, index) => (
                <Box key={index} sx={{ mb: 0.5 }}>
                  <Typography variant="caption" color="primary" component="span">[{index}]: </Typography>
                  {formatDebugValue(item)}
                </Box>
              ))}
            </Box>
          </Box>
        );
      }
      
      return (
        <Box>
          <Typography variant="caption" color="text.secondary">Object</Typography>
          <Box sx={{ pl: 2 }}>
            {Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, val]) => (
              <Box key={key} sx={{ mb: 0.5 }}>
                <Typography variant="caption" color="primary" component="span">{key}: </Typography>
                {formatDebugValue(val)}
              </Box>
            ))}
          </Box>
        </Box>
      );
    }
    
    if (typeof value === 'string') {
      return <span style={{ color: '#22863a' }}>"{value}"</span>;
    }
    
    if (typeof value === 'number') {
      return <span style={{ color: '#005cc5' }}>{value}</span>;
    }
    
    if (typeof value === 'boolean') {
      return <span style={{ color: '#d73a49' }}>{value.toString()}</span>;
    }
    
    return String(value);
  };

  // Render debugging info for available modules
  const renderDebugInfo = () => {
    if (!isPreviewMode || !showDebug) return null;
    
    // Get all available modules data
    const allModulesData = Object.keys(moduleValues).reduce((acc, moduleId) => {
      acc[moduleId] = {
        // Get the complete module structure for each module
        ...(moduleValues[moduleId] || {}),
        value: moduleValues[moduleId]?.value
      };
      return acc;
    }, {} as Record<string, any>);
    
    return (
      <Accordion 
        elevation={0}
        defaultExpanded
        sx={{ 
          mt: 2, 
          border: `1px solid ${theme.palette.divider}`,
          '&:before': { display: 'none' }
        }}
      >
        <AccordionSummary 
          expandIcon={<ExpandMoreIcon />}
          sx={{ backgroundColor: alpha(theme.palette.primary.main, 0.05) }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <CodeIcon sx={{ mr: 1, fontSize: '1rem', color: 'text.secondary' }} />
            <Typography variant="caption" fontWeight={500}>
              Module Data Structure
            </Typography>
            <Chip 
              label={module.id} 
              size="small" 
              sx={{ ml: 1, fontSize: '0.7rem' }} 
              color="primary" 
              variant="outlined"
            />
          </Box>
        </AccordionSummary>
        <AccordionDetails sx={{ p: 2, backgroundColor: alpha(theme.palette.background.default, 0.5) }}>
          <Typography variant="caption" component="div" sx={{ mb: 1 }}>
            Current module structure:
          </Typography>
          
          <Box sx={{ 
            fontFamily: 'monospace', 
            fontSize: '0.75rem',
            backgroundColor: alpha(theme.palette.background.paper, 0.7),
            p: 1.5,
            borderRadius: 1,
            maxHeight: 400,
            overflow: 'auto'
          }}>
            {formatDebugValue(getModuleStructure(module, moduleValues))}
          </Box>
          
          <Typography variant="caption" component="div" sx={{ mt: 2, mb: 1 }}>
            Other modules data:
          </Typography>
          
          <Box sx={{ 
            display: 'flex', 
            flexDirection: 'column',
            gap: 2
          }}>
            {Object.entries(allModulesData)
              .filter(([id]) => id !== module.id)
              .map(([id, data]) => (
                <Box key={id}>
                  <Typography variant="caption" sx={{ mb: 0.5, display: 'block', color: 'primary.main' }}>
                    Module: {id}
                  </Typography>
                  <Box sx={{ 
                    pl: 2,
                    fontFamily: 'monospace', 
                    fontSize: '0.75rem',
                    backgroundColor: alpha(theme.palette.background.paper, 0.7),
                    p: 1.5,
                    borderRadius: 1,
                    maxHeight: 300,
                    overflow: 'auto'
                  }}>
                    {formatDebugValue(data)}
                  </Box>
                </Box>
              ))}
          </Box>
        </AccordionDetails>
      </Accordion>
    );
  };

  // Process content for module references and HTML
  const processedContent = processModuleReferences(module.content, moduleValues, module.id);
  
  return (
    <BaseModule 
      module={module} 
      onDelete={onDelete}
      onUpdateId={onUpdateId}
      onUpdateModule={onUpdateModule}
      isEditing={isEditing}
      isDragging={isDragging}
      existingModuleIds={existingModuleIds}
      moduleValues={moduleValues}
      existingModules={existingModules}
    >
      <Paper
        elevation={0}
        sx={{
          p: 3,
          borderRadius: 0,
          fontSize: '1rem',
          lineHeight: 1.6,
          fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
          ...(module.variant === 'info' && {
            backgroundColor: alpha(theme.palette.info.light, 0.1),
            borderLeft: `4px solid ${theme.palette.info.main}`,
          }),
          ...(module.variant === 'warning' && {
            backgroundColor: alpha(theme.palette.warning.light, 0.1),
            borderLeft: `4px solid ${theme.palette.warning.main}`,
          }),
          ...(module.variant === 'success' && {
            backgroundColor: alpha(theme.palette.success.light, 0.1),
            borderLeft: `4px solid ${theme.palette.success.main}`,
          }),
          ...(module.variant === 'default' && {
            bgcolor: 'transparent',
            p: 0
          })
        }}
      >
        <div dangerouslySetInnerHTML={{ __html: processedContent }} />
      </Paper>
      
      {showDebug && !isEditing && (
        <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
          <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
          <Typography variant="body2">Variant: {module.variant || 'default'}</Typography>
          <Typography variant="body2">Content Length: {module.content.length} characters</Typography>
          <Typography variant="body2">References: {module.content.match(/\{[^}]+\}/g)?.length || 0}</Typography>
        </Box>
      )}
    </BaseModule>
  );
};

export default PlainTextModule; 