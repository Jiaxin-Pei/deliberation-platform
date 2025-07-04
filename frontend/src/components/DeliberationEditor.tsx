import React, { useState, useCallback, useEffect } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  IconButton,
  Stack,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Snackbar,
  Grid,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Chip,
  Card,
  CardContent,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Tabs,
  Tab,
  useTheme,
  alpha,
  Tooltip,
  Switch,
  FormControlLabel,
  Menu,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  DragIndicator as DragIcon,
  ExpandMore as ExpandMoreIcon,
  Visibility as PreviewIcon,
  Settings as SettingsIcon,
  ArrowUpward as MoveUpIcon,
  ArrowDownward as MoveDownIcon,
  ContentCopy as CopyIcon,
  ViewModule as ModuleIcon,
  Article as PageIcon,
  Save as SaveIcon,
  PlayArrow as PlayIcon,
  Pause as PauseIcon,
  Menu as MenuIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { Module, ModuleBase, ModuleType } from '../types/modules';
import ModuleFactory from './modules/ModuleFactory';
import ModuleEditor from './modules/ModuleEditor';
import ModuleConfigPanel from './ModuleConfigPanel';
import { v4 as uuidv4 } from 'uuid';

interface Page {
  id: string;
  title: string;
  order: number;
}

interface DeliberationData {
  title: string;
  description: string;
  modules: Module[];
  pages: Page[];
  totalPages: number;
}

interface DeliberationEditorProps {
  initialData?: DeliberationData;
  onSave: (data: DeliberationData) => void;
  onCancel: () => void;
  isEditMode?: boolean;
  isLoading?: boolean;
}

const DeliberationEditor: React.FC<DeliberationEditorProps> = ({
  initialData,
  onSave,
  onCancel,
  isEditMode = false,
  isLoading = false,
}) => {
  const theme = useTheme();
  
  // State management
  const initialDeliberationData = initialData || {
    title: '',
    description: '',
    modules: [],
    pages: [{ id: uuidv4(), title: 'Page 1', order: 0 }],
    totalPages: 1,
  };

  const [deliberationData, setDeliberationData] = useState<DeliberationData>(initialDeliberationData);
  const [originalData, setOriginalData] = useState<DeliberationData>(
    // Deep clone the initial data to ensure proper comparison
    JSON.parse(JSON.stringify(initialDeliberationData))
  );

  const [selectedPageIndex, setSelectedPageIndex] = useState(0);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [moduleEditorOpen, setModuleEditorOpen] = useState(false);
  const [previewModuleValues, setPreviewModuleValues] = useState<Record<string, any>>({});

  const [leftPanelWidth, setLeftPanelWidth] = useState(400);
  const [feedback, setFeedback] = useState<{
    open: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({ open: false, message: '', type: 'success' });
  const [showLeaveConfirmation, setShowLeaveConfirmation] = useState(false);
  const [deliberationSettingsExpanded, setDeliberationSettingsExpanded] = useState(true);

  // Deep comparison function to check if deliberation data has changed
  const deepEqual = (obj1: any, obj2: any): boolean => {
    // Handle identical references
    if (obj1 === obj2) return true;
    
    // Handle null/undefined
    if (obj1 == null || obj2 == null) return obj1 === obj2;
    
    // Handle different types
    if (typeof obj1 !== typeof obj2) return false;
    
    // Handle primitives
    if (typeof obj1 !== 'object') return obj1 === obj2;
    
    // Handle Date objects
    if (obj1 instanceof Date && obj2 instanceof Date) {
      return obj1.getTime() === obj2.getTime();
    }
    
    // Handle Arrays vs Objects
    if (Array.isArray(obj1) !== Array.isArray(obj2)) return false;
    
    // Handle Arrays
    if (Array.isArray(obj1)) {
      if (obj1.length !== obj2.length) return false;
      for (let i = 0; i < obj1.length; i++) {
        if (!deepEqual(obj1[i], obj2[i])) return false;
      }
      return true;
    }
    
    // Handle Objects
    const keys1 = Object.keys(obj1).sort();
    const keys2 = Object.keys(obj2).sort();
    
    if (keys1.length !== keys2.length) return false;
    
    for (let i = 0; i < keys1.length; i++) {
      if (keys1[i] !== keys2[i]) return false;
      if (!deepEqual(obj1[keys1[i]], obj2[keys2[i]])) return false;
    }
    
    return true;
  };

  // Compute whether there are unsaved changes by comparing current data with original
  // This automatically detects changes and resets to false if user changes something back
  const hasUnsavedChanges = !deepEqual(deliberationData, originalData);
  


  // Warn user about unsaved changes when leaving the page
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
        return 'You have unsaved changes. Are you sure you want to leave?';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Helper functions
  const getCurrentPageModules = () => {
    return deliberationData.modules.filter(m => m.pageIndex === selectedPageIndex);
  };

  const getSelectedModule = () => {
    return deliberationData.modules.find(m => m.id === selectedModuleId) || null;
  };

  // Page management
  const handleAddPage = () => {
    const newPageOrder = deliberationData.totalPages;
    const newPage: Page = {
      id: uuidv4(),
      title: `Page ${newPageOrder + 1}`,
      order: newPageOrder,
    };

    setDeliberationData(prev => ({
      ...prev,
      pages: [...prev.pages, newPage],
      totalPages: prev.totalPages + 1,
    }));
    
    // Automatically focus on the newly created page
    setSelectedPageIndex(newPageOrder);
    setSelectedModuleId(null); // Clear module selection when switching pages
  };

  const handleDeletePage = (pageIndex: number) => {
    if (deliberationData.totalPages <= 1) return;

    // Remove modules from the deleted page
    const updatedModules = deliberationData.modules.filter(m => m.pageIndex !== pageIndex);
    
    // Update page indices for modules on later pages
    const adjustedModules = updatedModules.map(m => ({
      ...m,
      pageIndex: m.pageIndex > pageIndex ? m.pageIndex - 1 : m.pageIndex,
    }));

    // Remove the page and adjust page orders
    const updatedPages = deliberationData.pages
      .filter(p => p.order !== pageIndex)
      .map(p => ({
        ...p,
        order: p.order > pageIndex ? p.order - 1 : p.order,
        title: p.order > pageIndex ? `Page ${p.order}` : p.title,
      }));

    setDeliberationData(prev => ({
      ...prev,
      modules: adjustedModules,
      pages: updatedPages,
      totalPages: prev.totalPages - 1,
    }));

    // Adjust selected page if necessary
    if (selectedPageIndex >= deliberationData.totalPages - 1) {
      setSelectedPageIndex(Math.max(0, selectedPageIndex - 1));
    }
    setSelectedModuleId(null);
  };

  const handlePageTitleChange = (pageId: string, newTitle: string) => {
    setDeliberationData(prev => ({
      ...prev,
      pages: prev.pages.map(p => 
        p.id === pageId ? { ...p, title: newTitle } : p
      ),
    }));
  };

  // Module management
  const handleAddModule = (module: Module) => {
    const newModule = {
      ...module,
      pageIndex: selectedPageIndex,
    };

    setDeliberationData(prev => ({
      ...prev,
      modules: [...prev.modules, newModule],
    }));

    setSelectedModuleId(newModule.id);
    setModuleEditorOpen(false);
    
    setFeedback({
      open: true,
      message: `Module "${module.title}" added successfully`,
      type: 'success',
    });
  };

  const handleDeleteModule = (moduleId: string) => {
    setDeliberationData(prev => ({
      ...prev,
      modules: prev.modules.filter(m => m.id !== moduleId),
    }));

    if (selectedModuleId === moduleId) {
      setSelectedModuleId(null);
    }

    setFeedback({
      open: true,
      message: 'Module deleted successfully',
      type: 'success',
    });
  };

  const handleUpdateModule = (updatedModule: Module) => {
    setDeliberationData(prev => ({
      ...prev,
      modules: prev.modules.map(m => {
        // Find the module by selectedModuleId since the ID might have changed
        if (selectedModuleId && (m.id === selectedModuleId || m.id === updatedModule.id)) {
          return { ...m, ...updatedModule } as Module;
        }
        return m;
      }),
    }));

    // If the module ID changed, update the selectedModuleId
    if (selectedModuleId && selectedModuleId !== updatedModule.id) {
      setSelectedModuleId(updatedModule.id);
    }

    setFeedback({
      open: true,
      message: `Module "${updatedModule.title}" updated successfully`,
      type: 'success',
    });
  };

  const handleDuplicateModule = (moduleId: string) => {
    const moduleToClone = deliberationData.modules.find(m => m.id === moduleId);
    if (!moduleToClone) return;

    // Generate a new ID following the pattern: original_id_2, original_id_3, etc.
    const existingModuleIds = deliberationData.modules.map(m => m.id);
    const baseId = moduleToClone.id;
    let newId = `${baseId}_2`;
    let counter = 2;
    
    // Find the next available number
    while (existingModuleIds.includes(newId)) {
      counter++;
      newId = `${baseId}_${counter}`;
    }

    const duplicatedModule = {
      ...moduleToClone,
      id: newId,
      title: `${moduleToClone.title} (Copy)`,
    };

    setDeliberationData(prev => ({
      ...prev,
      modules: [...prev.modules, duplicatedModule],
    }));

    setSelectedModuleId(duplicatedModule.id);
  };

  // Drag and drop
  const handleModuleDragEnd = (result: DropResult) => {
    const { source, destination } = result;
    
    if (!destination) return;

    const currentPageModules = getCurrentPageModules();
    const otherModules = deliberationData.modules.filter(m => m.pageIndex !== selectedPageIndex);
    
    const [movedModule] = currentPageModules.splice(source.index, 1);
    currentPageModules.splice(destination.index, 0, movedModule);
    
    const updatedModules = [...otherModules, ...currentPageModules];
    
    setDeliberationData(prev => ({
      ...prev,
      modules: updatedModules,
    }));
  };

  const handlePageDragEnd = (result: DropResult) => {
    const { source, destination } = result;
    
    if (!destination) return;

    const updatedPages = Array.from(deliberationData.pages);
    const [movedPage] = updatedPages.splice(source.index, 1);
    updatedPages.splice(destination.index, 0, movedPage);

    // Update page orders
    const reorderedPages = updatedPages.map((page, index) => ({
      ...page,
      order: index,
    }));

    // Update module page indices
    const updatedModules = deliberationData.modules.map(module => {
      const oldPageIndex = module.pageIndex;
      const newPageIndex = reorderedPages.findIndex(p => p.order === oldPageIndex);
      return { ...module, pageIndex: newPageIndex >= 0 ? newPageIndex : oldPageIndex };
    });

    setDeliberationData(prev => ({
      ...prev,
      pages: reorderedPages,
      modules: updatedModules,
    }));
  };

  // Preview handlers
  const handlePreviewValueChange = (moduleId: string, value: any) => {
    setPreviewModuleValues(prev => ({
      ...prev,
      [moduleId]: {
        ...prev[moduleId],
        value: value,
      },
    }));
  };

  // Create complete module values for preview (includes module config + values)
  const getCompleteModuleValues = () => {
    const completeValues: Record<string, any> = {};
    
    deliberationData.modules.forEach(module => {
      completeValues[module.id] = {
        // Module configuration
        ...module,
        
        // Current value from preview
        value: previewModuleValues[module.id]?.value || getDefaultValueForModule(module)
      };
    });
    
    return completeValues;
  };

  // Helper function to get default value for a module type
  const getDefaultValueForModule = (module: Module): any => {
    switch (module.type) {
      case 'text':
        return '';
      case 'likert':
        return 0;
      case 'select':
        return (module as any).multiple ? [] : '';
      case 'distribution':
        return {};
      case 'ai_chatbot':
        return { messages: [], round: 1 };
      case 'face_of_crowd':
        return {};
      case 'comment_voting':
        return {};
      default:
        return null;
    }
  };

  // Cancel handler with unsaved changes check
  const handleCancel = () => {
    if (hasUnsavedChanges) {
      setShowLeaveConfirmation(true);
    } else {
      onCancel();
    }
  };

  const handleConfirmLeave = () => {
    setShowLeaveConfirmation(false);
    onCancel();
  };

  const handleCancelLeave = () => {
    setShowLeaveConfirmation(false);
  };

  // Save handler
  const handleSave = () => {
    if (!deliberationData.title.trim()) {
      setFeedback({
        open: true,
        message: 'Please enter a title for the deliberation',
        type: 'error',
      });
      return;
    }

    // Debug: Log the deliberation data being saved
    console.log('💾 Saving deliberation data:', deliberationData);
    
    // Debug: Check if any comment voting modules have seed comments
    const commentVotingModules = deliberationData.modules.filter(m => m.type === 'comment_voting');
    commentVotingModules.forEach(module => {
      console.log(`📝 Comment voting module "${module.id}" seed comments:`, (module as any).seedComments);
    });

    // Update the original data to match current data (clears unsaved changes)
    setOriginalData({ ...deliberationData });
    onSave(deliberationData);
  };

  return (
    <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper 
        elevation={2} 
        sx={{ 
          p: 2, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          borderRadius: 0,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Typography variant="h5" sx={{ fontWeight: 600, mr: 2 }}>
            {isEditMode ? 'Edit Deliberation' : 'Create Deliberation'}
          </Typography>
          <Chip 
            label={`${deliberationData.totalPages} ${deliberationData.totalPages === 1 ? 'Page' : 'Pages'}`}
            size="small"
            color="primary"
            variant="outlined"
          />
          <Chip 
            label={`${deliberationData.modules.length} ${deliberationData.modules.length === 1 ? 'Module' : 'Modules'}`}
            size="small"
            color="secondary"
            variant="outlined"
            sx={{ ml: 1 }}
          />
          {hasUnsavedChanges && (
            <Chip 
              label="Unsaved Changes"
              size="small"
              color="warning"
              variant="filled"
              sx={{ ml: 1 }}
            />
          )}
        </Box>
        
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button 
            variant="outlined" 
            onClick={handleCancel}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Tooltip title="Save all changes to the database permanently">
            <Button 
              variant="contained" 
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={isLoading}
            >
              {isEditMode ? 'Update Deliberation' : 'Create Deliberation'}
            </Button>
          </Tooltip>
        </Box>
      </Paper>

      {/* Main Content */}
      <Box sx={{ flex: 1, display: 'flex' }}>
        {/* Left Sidebar - Pages and Modules */}
        <Paper
          elevation={1}
          sx={{
            width: 350,
            minWidth: 300,
            height: 'calc(100vh - 60px)', // Increased height for better module selection
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 0,
            borderRight: `1px solid ${theme.palette.divider}`,
            overflow: 'hidden', // Prevent outer scrolling
          }}
        >
          {/* Deliberation Info Section - Fixed Height */}
          <Box sx={{ 
            borderBottom: `1px solid ${theme.palette.divider}`,
            flexShrink: 0 // Don't shrink this section
          }}>
            <Accordion 
              expanded={deliberationSettingsExpanded}
              onChange={() => setDeliberationSettingsExpanded(!deliberationSettingsExpanded)}
              sx={{ 
                boxShadow: 'none',
                '&:before': { display: 'none' },
                '& .MuiAccordionSummary-root': {
                  minHeight: 48,
                  '&.Mui-expanded': {
                    minHeight: 48,
                  },
                },
              }}
            >
              <AccordionSummary 
                expandIcon={<ExpandMoreIcon />}
                sx={{ 
                  px: 2,
                  borderBottom: deliberationSettingsExpanded ? `1px solid ${theme.palette.divider}` : 'none'
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  Deliberation Settings
                </Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ p: 2 }}>
                <Stack spacing={2}>
                  <TextField
                    fullWidth
                    label="Title"
                    value={deliberationData.title}
                    onChange={(e) => {
                      setDeliberationData(prev => ({ ...prev, title: e.target.value }));
                    }}
                    size="small"
                  />
                  
                  <TextField
                    fullWidth
                    label="Description"
                    value={deliberationData.description}
                    onChange={(e) => {
                      setDeliberationData(prev => ({ ...prev, description: e.target.value }));
                    }}
                    multiline
                    rows={3}
                    size="small"
                  />
                </Stack>
              </AccordionDetails>
            </Accordion>
          </Box>

          {/* Pages Section - Flexible but constrained */}
          <Box sx={{ 
            borderBottom: `1px solid ${theme.palette.divider}`,
            flexShrink: 0,
            maxHeight: '45vh',
            overflow: 'auto'
          }}>
            <Box sx={{ p: 2, pb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  Pages
                </Typography>
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={handleAddPage}
                  variant="text"
                >
                  Add Page
                </Button>
              </Box>
            </Box>

            <DragDropContext onDragEnd={handlePageDragEnd}>
              <Droppable droppableId="pages">
                {(provided) => (
                  <List
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    dense
                    sx={{ py: 0 }}
                  >
                    {deliberationData.pages
                      .sort((a, b) => a.order - b.order)
                      .map((page, index) => (
                        <Draggable key={page.id} draggableId={page.id} index={index}>
                          {(provided, snapshot) => (
                            <ListItem
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              selected={selectedPageIndex === page.order}
                              onClick={() => {
                                setSelectedPageIndex(page.order);
                                setSelectedModuleId(null);
                              }}
                              sx={{
                                cursor: 'pointer',
                                backgroundColor: snapshot.isDragging ? alpha(theme.palette.primary.main, 0.1) : 'inherit',
                                '&.Mui-selected': {
                                  backgroundColor: alpha(theme.palette.primary.main, 0.1),
                                  '&:hover': {
                                    backgroundColor: alpha(theme.palette.primary.main, 0.15),
                                  },
                                },
                              }}
                            >
                              <ListItemIcon
                                {...provided.dragHandleProps}
                                sx={{ minWidth: 32 }}
                              >
                                <DragIcon fontSize="small" />
                              </ListItemIcon>
                              <ListItemIcon sx={{ minWidth: 32 }}>
                                <PageIcon color={selectedPageIndex === page.order ? 'primary' : 'inherit'} />
                              </ListItemIcon>
                              <ListItemText
                                primary={page.title}
                                secondary={`${deliberationData.modules.filter(m => m.pageIndex === page.order).length} modules`}
                              />
                              <ListItemSecondaryAction>
                                <IconButton
                                  size="small"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeletePage(page.order);
                                  }}
                                  disabled={deliberationData.totalPages <= 1}
                                >
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </ListItemSecondaryAction>
                            </ListItem>
                          )}
                        </Draggable>
                      ))}
                    {provided.placeholder}
                  </List>
                )}
              </Droppable>
            </DragDropContext>
          </Box>

          {/* Modules Section Header - Fixed */}
          <Box sx={{ 
            p: 2, 
            pb: 1, 
            borderBottom: `1px solid ${theme.palette.divider}`,
            flexShrink: 0
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Modules - Page {selectedPageIndex + 1}
              </Typography>
              <Button
                size="small"
                startIcon={<AddIcon />}
                onClick={() => setModuleEditorOpen(true)}
                variant="contained"
              >
                Add Module
              </Button>
            </Box>
          </Box>

          {/* Modules List - Takes remaining space */}
          <Box sx={{ 
            flex: 1, 
            overflow: 'auto',
            minHeight: 0
          }}>
              <DragDropContext onDragEnd={handleModuleDragEnd}>
                <Droppable droppableId={`modules-page-${selectedPageIndex}`}>
                  {(provided) => (
                    <List
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      dense
                      sx={{ py: 0 }}
                    >
                      {getCurrentPageModules().map((module, index) => (
                        <Draggable key={module.id} draggableId={module.id} index={index}>
                          {(provided, snapshot) => (
                            <ListItem
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              selected={selectedModuleId === module.id}
                              onClick={() => setSelectedModuleId(module.id)}
                              sx={{
                                cursor: 'pointer',
                                backgroundColor: snapshot.isDragging ? alpha(theme.palette.secondary.main, 0.1) : 'inherit',
                                '&.Mui-selected': {
                                  backgroundColor: alpha(theme.palette.secondary.main, 0.1),
                                  '&:hover': {
                                    backgroundColor: alpha(theme.palette.secondary.main, 0.15),
                                  },
                                },
                                flexDirection: 'column',
                                alignItems: 'stretch',
                              }}
                            >
                              <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                                <Box
                                  {...provided.dragHandleProps}
                                  sx={{ minWidth: 32, display: 'flex', justifyContent: 'center' }}
                                >
                                  <DragIcon fontSize="small" />
                                </Box>
                                <Box sx={{ minWidth: 32, display: 'flex', justifyContent: 'center' }}>
                                  <ModuleIcon color={selectedModuleId === module.id ? 'secondary' : 'inherit'} />
                                </Box>
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                  <Typography variant="subtitle2" noWrap>
                                    {module.title}
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary">
                                    {module.type}
                                  </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', gap: 0.5 }}>
                                  <IconButton
                                    size="small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDuplicateModule(module.id);
                                    }}
                                  >
                                    <CopyIcon fontSize="small" />
                                  </IconButton>
                                  <IconButton
                                    size="small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteModule(module.id);
                                    }}
                                  >
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </Box>
                              </Box>
                            </ListItem>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </List>
                  )}
                </Droppable>
              </DragDropContext>
              
              {getCurrentPageModules().length === 0 && (
                <Box sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}>
                  <ModuleIcon sx={{ fontSize: 48, mb: 1, opacity: 0.5 }} />
                  <Typography variant="body2">
                    No modules on this page yet.
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<AddIcon />}
                    onClick={() => setModuleEditorOpen(true)}
                    sx={{ mt: 1 }}
                  >
                    Add First Module
                  </Button>
                </Box>
              )}
            </Box>
        </Paper>

        {/* Middle Column - Preview Area */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: `1px solid ${theme.palette.divider}` }}>
            <Box sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Preview - Page {selectedPageIndex + 1}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {deliberationData.pages.find(p => p.order === selectedPageIndex)?.title}
              </Typography>
            </Box>

            <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
              {getCurrentPageModules().length === 0 ? (
                <Box sx={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  height: '100%',
                  color: 'text.secondary',
                }}>
                  <PreviewIcon sx={{ fontSize: 64, mb: 2, opacity: 0.5 }} />
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    No Modules to Preview
                  </Typography>
                  <Typography variant="body2" textAlign="center">
                    Add modules to this page to see them previewed here.
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={3}>
                  {getCurrentPageModules().map((module) => (
                    <Box 
                      key={module.id}
                      sx={{
                        border: selectedModuleId === module.id 
                          ? `2px solid ${theme.palette.secondary.main}` 
                          : `1px solid ${theme.palette.divider}`,
                        borderRadius: 2,
                        transition: 'border-color 0.2s ease',
                      }}
                    >
                      <ModuleFactory
                        module={module}
                        onDelete={() => {}}
                        isEditing={false}
                        value={previewModuleValues[module.id]?.value || getDefaultValueForModule(module)}
                        onChange={(value) => handlePreviewValueChange(module.id, value)}
                        moduleValues={getCompleteModuleValues()}
                        moduleReferences={getCompleteModuleValues()}
                        existingModules={deliberationData.modules}
                        showDebug={false}
                      />
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          </Box>

        {/* Right Column - Module Configuration */}
        <Paper
          elevation={1}
          sx={{
            width: 400,
            minWidth: 350,
            height: 'calc(100vh - 80px)',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 0,
            overflow: 'hidden',
          }}
        >
          <Box sx={{ 
            p: 2, 
            borderBottom: `1px solid ${theme.palette.divider}`,
            flexShrink: 0
          }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Configure Module
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {selectedModuleId && getSelectedModule() 
                ? getSelectedModule()?.title 
                : 'No module selected'
              }
            </Typography>
          </Box>
          <Box sx={{ 
            flex: 1, 
            overflow: 'auto',
            minHeight: 0
          }}>
            {selectedModuleId && getSelectedModule() ? (
              <ModuleConfigPanel
                module={getSelectedModule()!}
                onUpdate={handleUpdateModule}
                existingModules={deliberationData.modules}
                pageIndex={selectedPageIndex}
              />
            ) : (
              <Box sx={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                justifyContent: 'center',
                height: '100%',
                p: 3,
                color: 'text.secondary',
              }}>
                <Typography variant="body1" textAlign="center">
                  Select a module from the left panel to configure its settings
                </Typography>
              </Box>
            )}
          </Box>
        </Paper>
      </Box>

      {/* Module Editor Dialog */}
      <ModuleEditor
        open={moduleEditorOpen}
        onClose={() => setModuleEditorOpen(false)}
        onAdd={handleAddModule}
        pageIndex={selectedPageIndex}
        existingModuleIds={deliberationData.modules.map(m => m.id)}
        existingModules={deliberationData.modules}
      />

      {/* Feedback Snackbar */}
      <Snackbar
        open={feedback.open}
        autoHideDuration={4000}
        onClose={() => setFeedback(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert 
          onClose={() => setFeedback(prev => ({ ...prev, open: false }))} 
          severity={feedback.type}
          variant="filled"
        >
          {feedback.message}
        </Alert>
      </Snackbar>

      {/* Leave Confirmation Dialog */}
      <Dialog
        open={showLeaveConfirmation}
        onClose={handleCancelLeave}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6" component="span">
              ⚠️ Unsaved Changes
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body1" sx={{ mb: 2 }}>
            You have unsaved changes that will be lost if you leave this page.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Are you sure you want to leave without saving your deliberation?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button 
            onClick={handleCancelLeave}
            variant="outlined"
          >
            Stay and Continue Editing
          </Button>
          <Button 
            onClick={handleConfirmLeave}
            variant="contained"
            color="error"
            startIcon={<CloseIcon />}
          >
            Leave Without Saving
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DeliberationEditor; 