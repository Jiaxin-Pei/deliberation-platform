import React, { useState, useEffect, useContext } from 'react';
import { 
  Container, 
  Typography, 
  Box, 
  Paper, 
  Button, 
  Stack, 
  CircularProgress,
  useTheme,
  alpha,
  Fab,
  Tooltip,
  FormControlLabel,
  Switch
} from '@mui/material';
import { 
  ChevronLeft as PrevIcon, 
  ChevronRight as NextIcon,
  BugReport as BugIcon
} from '@mui/icons-material';

// Import module components
import PlainTextModule from './modules/PlainTextModule';
import TextModule from './modules/TextModule';
import LikertModule from './modules/LikertModule';
import SelectModule from './modules/SelectModule';
import DistributionModule from './modules/DistributionModule';
import AIChatbotModule from './modules/AIChatbotModule';
import FaceOfCrowdModule from './modules/FaceOfCrowdModule';

// Import types
import { 
  ModuleBase,
  PlainTextModule as PlainTextModuleType,
  TextModule as TextModuleType,
  LikertModule as LikertModuleType,
  SelectModule as SelectModuleType,
  DistributionModule as DistributionModuleType,
  AIChatbotModule as AIChatbotModuleType,
  FaceOfCrowdModule as FaceOfCrowdModuleType
} from '../types/modules';

interface ModuleFactoryProps {
  module: ModuleBase;
  moduleKey: string;
  moduleValues: Record<string, any>;
  handleModuleValueChange: (moduleId: string, value: any) => void;
  showDebug?: boolean;
}

const ModuleFactory: React.FC<ModuleFactoryProps> = ({ 
  module, 
  moduleKey, 
  moduleValues, 
  handleModuleValueChange,
  showDebug = false
}) => {
  const commonProps = {
    key: moduleKey,
    onDelete: () => {},
    isEditing: false,
    moduleValues,
    showDebug
  };

  switch (module.type) {
    case 'plaintext':
      return (
        <PlainTextModule 
          {...commonProps}
          module={module as PlainTextModuleType}
        />
      );
      
    case 'text':
      return (
        <TextModule 
          {...commonProps}
          module={module as TextModuleType}
          value={moduleValues[module.id]?.value || ''}
          onChange={(value: string) => handleModuleValueChange(module.id, value)}
        />
      );
      
    case 'likert':
      return (
        <LikertModule 
          {...commonProps}
          module={module as LikertModuleType}
          value={moduleValues[module.id]?.value || 0}
          onChange={(value: number) => handleModuleValueChange(module.id, value)}
        />
      );
      
    case 'select':
      const selectModule = module as SelectModuleType;
      return (
        <SelectModule 
          {...commonProps}
          module={selectModule}
          value={moduleValues[module.id]?.value || (selectModule.multiple ? [] : '')}
          onChange={(value: string | string[]) => handleModuleValueChange(module.id, value)}
        />
      );
      
    case 'distribution':
      return (
        <DistributionModule 
          {...commonProps}
          module={module as DistributionModuleType}
          value={moduleValues[module.id]?.value || {}}
          onChange={(value: Record<string, number>) => handleModuleValueChange(module.id, value)}
        />
      );
      
    case 'ai_chatbot':
      return (
        <AIChatbotModule 
          {...commonProps}
          module={module as AIChatbotModuleType}
          value={moduleValues[module.id]?.value || { messages: [] }}
          onChange={(value: { messages: any[] }) => handleModuleValueChange(module.id, value)}
        />
      );
      
    case 'face_of_crowd':
      return (
        <FaceOfCrowdModule 
          {...commonProps}
          module={module as FaceOfCrowdModuleType}
          value={moduleValues[module.id]?.value || {}}
          onChange={(value: Record<string, any>) => handleModuleValueChange(module.id, value)}
        />
      );
      
    default:
      return null;
  }
};

const Participate = () => {
  const theme = useTheme();
  const [showDebugMode, setShowDebugMode] = useState(false);

  return (
    <Container maxWidth="lg" sx={{ my: 4 }}>
      {/* existing content */}
      
      {/* Debug mode toggle */}
      <Box 
        sx={{ 
          position: 'fixed', 
          bottom: 20, 
          right: 20, 
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 1
        }}
      >
        {showDebugMode && (
          <Paper
            elevation={3}
            sx={{
              p: 1,
              mb: 1,
              width: 'auto',
              borderRadius: 2,
              backgroundColor: alpha(theme.palette.background.paper, 0.9),
              backdropFilter: 'blur(4px)'
            }}
          >
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={showDebugMode}
                  onChange={(e) => setShowDebugMode(e.target.checked)}
                />
              }
              label={
                <Typography variant="caption" sx={{ fontWeight: 500 }}>
                  Debug Mode
                </Typography>
              }
            />
          </Paper>
        )}
        <Tooltip title="Toggle Debug Mode" placement="left">
          <Fab
            size="small"
            color={showDebugMode ? "primary" : "default"}
            onClick={() => setShowDebugMode(!showDebugMode)}
            sx={{ 
              boxShadow: theme.shadows[3],
              '&:hover': {
                boxShadow: theme.shadows[6]
              }
            }}
          >
            <BugIcon />
          </Fab>
        </Tooltip>
      </Box>
    </Container>
  );
}

export default Participate; 