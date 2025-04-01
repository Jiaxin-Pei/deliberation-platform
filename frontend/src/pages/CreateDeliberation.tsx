import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Typography,
  TextField,
  Button,
  Stepper,
  Step,
  StepLabel,
  Paper,
  IconButton,
  Stack,
  Divider,
  Fab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Snackbar,
  Grid,
  Container,
  Menu,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  SelectChangeEvent,
  List,
  ListItem,
  Tooltip,
  CircularProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  ArrowForward as ArrowForwardIcon,
  ArrowBack as ArrowBackIcon,
  AddCircle as AddCircleIcon,
  Delete as DeleteIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { useAuth } from '../hooks/useAuth';
import axios from 'axios';
import { Module, ModuleBase } from '../types/modules';
import ModuleFactory from '../components/modules/ModuleFactory';
import ModuleEditor from '../components/modules/ModuleEditor';
import { alpha } from '@mui/material/styles';
import { useTheme } from '@mui/material/styles';
import { v4 as uuidv4 } from 'uuid';

const steps = ['Basic Information', 'Design Survey', 'Review'];

interface Page {
  id: string;
  title: string;
  order: number;
}

const CreateDeliberation: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEditMode);
  const [error, setError] = useState('');
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [deliberationId, setDeliberationId] = useState<string>(id || '');
  const [moduleEditorOpen, setModuleEditorOpen] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const navigate = useNavigate();
  const { user } = useAuth();
  const theme = useTheme();
  const [previewModuleValues, setPreviewModuleValues] = useState<Record<string, any>>({});
  const [moduleData, setModuleData] = useState<Record<string, any>>({});
  const [showDebugMode, setShowDebugMode] = useState(false);
  const [feedback, setFeedback] = useState<{
    open: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({
    open: false,
    message: '',
    type: 'success'
  });
  const [isDragging, setIsDragging] = useState(false);
  const [stableDroppableId, setStableDroppableId] = useState(`modules-page-0`);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    modules: [] as Module[],
    pages: [{ id: uuidv4(), title: 'Page 1', order: 0 }] as Page[],
    totalPages: 1,
  });

  const handleNext = () => {
    setActiveStep((prevStep) => prevStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevStep) => prevStep - 1);
  };

  const handleChange = (field: string) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [field]: event.target.value,
    });
  };

  const handleAddModule = (module: Module) => {
    setFormData(prev => ({
      ...prev,
      modules: [...prev.modules, module]
    }));
  };

  const handleDeleteModule = (moduleId: string) => {
    setFormData(prev => ({
      ...prev,
      modules: prev.modules.filter(m => m.id !== moduleId)
    }));
  };

  const handleAddPage = () => {
    // Prevent adding a page during drag operations
    if (isDragging) {
      setFeedback({
        open: true,
        message: 'Cannot add page during drag operation',
        type: 'error'
      });
      setTimeout(() => {
        setFeedback(prev => ({ ...prev, open: false }));
      }, 3000);
      return;
    }

    const newPageOrder = formData.totalPages;
    const newPageId = uuidv4();
    
    setFormData(prev => ({
      ...prev,
      pages: [
        ...prev.pages,
        { 
          id: newPageId, 
          title: `Page ${newPageOrder + 1}`, 
          order: newPageOrder 
        }
      ],
      totalPages: prev.totalPages + 1
    }));
    
    // Show feedback
    setFeedback({
      open: true,
      message: `Page ${newPageOrder + 1} added successfully`,
      type: 'success'
    });
    
    setTimeout(() => {
      setFeedback(prev => ({ ...prev, open: false }));
    }, 3000);
  };

  const handlePageChange = (newIndex: number) => {
    // Prevent page navigation during drag operations
    if (isDragging) {
      setFeedback({
        open: true,
        message: 'Cannot change page during drag operation',
        type: 'error'
      });
      setTimeout(() => {
        setFeedback(prev => ({ ...prev, open: false }));
      }, 3000);
      return;
    }

    if (newIndex >= 0 && newIndex < formData.totalPages) {
      setCurrentPageIndex(newIndex);
    }
  };

  const handlePageTitleChange = (pageId: string, newTitle: string) => {
    // If the new title is empty, set it to the default "Page X" format
    const page = formData.pages.find(p => p.id === pageId);
    if (!page) return;

    // If new title is empty, set it to default page title
    const effectiveTitle = newTitle.trim() === '' ? `Page ${page.order + 1}` : newTitle;
    
    setFormData(prev => ({
      ...prev,
      pages: prev.pages.map(page => 
        page.id === pageId ? { ...page, title: effectiveTitle } : page
      )
    }));

    // Add a success feedback when page title is changed
    setFeedback({
      open: true,
      message: `Page title updated to "${effectiveTitle}"`,
      type: 'success'
    });
    
    setTimeout(() => {
      setFeedback(prev => ({ ...prev, open: false }));
    }, 3000);
  };

  const handleDeletePage = () => {
    if (isDragging) {
      setFeedback({
        open: true,
        message: 'Cannot delete page during drag operation',
        type: 'error'
      });
      setTimeout(() => {
        setFeedback(prev => ({ ...prev, open: false }));
      }, 3000);
      return;
    }
    
    if (formData.totalPages <= 1) {
      return;
    }

    // Find the current page by its order
    const currentPage = formData.pages.find(p => p.order === currentPageIndex);
    if (!currentPage) return;

    // Remove modules for this page
    const updatedModules = formData.modules.filter(m => m.pageIndex !== currentPageIndex);
    
    // Adjust pageIndex for modules on pages after the deleted one
    const adjustedModules = updatedModules.map(module => {
      if (module.pageIndex > currentPageIndex) {
        return { ...module, pageIndex: module.pageIndex - 1 };
      }
      return module;
    });

    // Remove the page and adjust orders for remaining pages
    const updatedPages = formData.pages
      .filter(page => page.id !== currentPage.id)
      .map(page => {
        if (page.order > currentPageIndex) {
          return { ...page, order: page.order - 1 };
        }
        return page;
      });

    setFormData(prev => ({
      ...prev,
      modules: adjustedModules,
      pages: updatedPages,
      totalPages: prev.totalPages - 1
    }));

    // Adjust current page index if needed
    if (currentPageIndex >= formData.totalPages - 1) {
      setCurrentPageIndex(formData.totalPages - 2);
    }
  };

  const handleDragStart = () => {
    try {
      setIsDragging(true);
    } catch (error) {
      console.error("Error in drag start:", error);
      // Reset the dragging state if an error occurs
      setIsDragging(false);
    }
  };

  const handleDragEnd = (result: DropResult) => {
    try {
      setIsDragging(false);
      const { source, destination } = result;
      
      // Exit if dropped outside a droppable area or dropped in same position
      if (!destination || 
          (source.droppableId === destination.droppableId && 
           source.index === destination.index)) {
        return;
      }
      
      // Get all modules for the current page
      const currentPageModules = formData.modules
        .filter(m => m.pageIndex === currentPageIndex);
      
      // Get all other modules
      const otherModules = formData.modules
        .filter(m => m.pageIndex !== currentPageIndex);
      
      // Get the module being moved
      const [movedModule] = currentPageModules.splice(source.index, 1);
      
      // Insert the module at the new position
      currentPageModules.splice(destination.index, 0, movedModule);
      
      // Combine all modules back together
      const updatedModules = [
        ...otherModules,
        ...currentPageModules
      ];
      
      // Update the form data with the new module order
      setFormData(prev => ({
        ...prev,
        modules: updatedModules
      }));
    } catch (error) {
      console.error("Error in drag end:", error);
      setIsDragging(false);
    }
  };

  const handleCloseSuccessDialog = () => {
    setSuccessDialogOpen(false);
    navigate(`/deliberation/${deliberationId}`);
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      
      if (!formData.title) {
        setError('Title is required');
        setLoading(false);
        return;
      }

      // Validate that each page has at least one module
      const pageIndices = new Set(formData.modules.map(module => module.pageIndex));
      if (pageIndices.size < formData.totalPages) {
        setError('Each page must have at least one module');
        setLoading(false);
        return;
      }

      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      // Prepare the modules data - serialize all modules to plain objects
      const serializedModules = formData.modules.map(module => {
        // Create a clean copy of the module without any potential circular references
        const serializedModule: Record<string, any> = {
          ...module,
          // Ensure all enum values are converted to strings
          type: module.type.toString()
        };
        
        // Remove any undefined or null values that might cause issues
        Object.keys(serializedModule).forEach(key => {
          if (serializedModule[key] === undefined || serializedModule[key] === null) {
            delete serializedModule[key];
          }
        });
        
        return serializedModule;
      });

      // Prepare the pages data
      const serializedPages = formData.pages.map(page => ({
        id: page.id,
        title: page.title,
        order: page.order
      }));

      // Structure the request data differently for create vs update
      let requestData;
      
      if (isEditMode) {
        // For update: structure with config object containing modules and pages
        requestData = {
          title: formData.title,
          description: formData.description || '', // Ensure description is not null
          config: {
            modules: serializedModules,
            pages: serializedPages,
            totalPages: formData.totalPages
          }
        };
      } else {
        // For create: keep original structure as it's handled differently by the API
        requestData = {
          title: formData.title,
          description: formData.description || '', // Ensure description is not null
          modules: serializedModules,
          pages: serializedPages,
          totalPages: formData.totalPages
        };
      }

      console.log(`${isEditMode ? 'Updating' : 'Creating'} deliberation data:`, JSON.stringify(requestData, null, 2));

      let response;
      try {
        if (isEditMode) {
          // Update existing deliberation
          console.log(`Sending PUT request to: http://localhost:8000/api/deliberations/${id}`);
          response = await axios.put(
            `http://localhost:8000/api/deliberations/${id}`,
            requestData,
            {
              headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            }
          );
          console.log('Update response:', response.data);
        } else {
          // Create new deliberation
          console.log('Sending POST request to: http://localhost:8000/api/deliberations/');
          response = await axios.post(
            'http://localhost:8000/api/deliberations/',
            requestData,
            {
              headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            }
          );
          console.log('Create response:', response.data);
        }
        
        setDeliberationId(response.data.id);
        setSuccessDialogOpen(true);
      } catch (err) {
        console.error(`Error ${isEditMode ? 'updating' : 'creating'} deliberation:`, err);
        if (axios.isAxiosError(err)) {
          console.error('API Error Response:', err.response?.data);
          if (err.response?.status === 401) {
            setError('Your session has expired. Please log in again.');
          } else {
            setError(`Failed to ${isEditMode ? 'update' : 'create'} deliberation: ${err.response?.data?.detail || err.message}`);
          }
        } else {
          setError(`Failed to ${isEditMode ? 'update' : 'create'} deliberation. Please try again.`);
        }
        throw err; // Re-throw to be caught by the outer catch
      } finally {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error in handleSubmit:', err);
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401) {
          setError('Your session has expired. Please log in again.');
        } else {
          setError(`Failed to ${isEditMode ? 'update' : 'create'} deliberation: ${err.response?.data?.detail || err.message}`);
        }
      } else {
        setError(`Failed to ${isEditMode ? 'update' : 'create'} deliberation. Please try again.`);
      }
    }
  };

  // Function to get all existing module IDs
  const getExistingModuleIds = useCallback(() => {
    return formData.modules.map(module => module.id);
  }, [formData.modules]);

  // Add function to update module ID
  const handleUpdateModuleId = (oldId: string, newId: string) => {
    // Check if the new ID already exists
    if (formData.modules.some(module => module.id === newId && module.id !== oldId)) {
      return false;
    }

    // Update the module ID
    setFormData(prev => ({
      ...prev,
      modules: prev.modules.map(module => 
        module.id === oldId ? { ...module, id: newId } : module
      )
    }));
    
    return true;
  };

  // Update or add the handleUpdateModule function
  const handleUpdateModule = (updatedModule: ModuleBase) => {
    console.log('Updating module:', updatedModule);
    
    // Get the existing module to merge with the updates
    const existingModule = formData.modules.find(m => m.id === updatedModule.id);
    
    if (!existingModule) {
      console.error('Module not found:', updatedModule.id);
      return;
    }
    
    // Create a deep copy of the modules array, merging the updated base properties
    const updatedModules = formData.modules.map(m => 
      m.id === updatedModule.id ? { ...m, ...updatedModule } as Module : m
    );
    
    // Update the form data with the new modules array
    setFormData(prev => ({
      ...prev,
      modules: updatedModules
    }));

    // Show success feedback
    setFeedback({
      open: true,
      message: `Module "${updatedModule.title}" updated successfully`,
      type: 'success'
    });
    
    // Automatically close the feedback after 3 seconds
    setTimeout(() => {
      setFeedback(prev => ({ ...prev, open: false }));
    }, 3000);
  };

  // Initialize default values for modules in preview mode
  useEffect(() => {
    if (activeStep === 2) {
      // Create default values for all modules
      const defaultValues: Record<string, any> = {};
      const fullModuleData: Record<string, any> = {};
      
      formData.modules.forEach(module => {
        // Set the default value
        const defaultValue = getDefaultValueForModule(module);
        defaultValues[module.id] = defaultValue;
        
        // Create comprehensive module data structure
        fullModuleData[module.id] = {
          // Module configuration
          ...module,
          
          // Module value
          value: defaultValue,
          
          // Additional module state (will be updated as user interacts)
          // For chatbot modules, messages are stored
          // etc.
        };
      });
      
      setPreviewModuleValues(defaultValues);
      setModuleData(fullModuleData);
      
      // Handle Face of Crowd modules - fetch data if we're in edit mode with an existing deliberation
      if (isEditMode && deliberationId) {
        const faceOfCrowdModules = formData.modules.filter(
          module => module.type === 'face_of_crowd'
        );
        
        if (faceOfCrowdModules.length > 0) {
          // Prepare _responses object for module data
          const fetchModuleResponses = async (moduleId: string): Promise<any[]> => {
            try {
              const token = localStorage.getItem('token');
              if (!token) return [];
              
              const response = await axios.get(
                `http://localhost:8000/api/responses/deliberation/${deliberationId}/module/${moduleId}`,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              
              if (Array.isArray(response.data)) {
                console.log(`Preview: Fetched ${response.data.length} responses for module ${moduleId}`);
                return response.data;
              }
              return [];
            } catch (err) {
              console.error(`Preview: Failed to load responses for module ${moduleId}:`, err);
              return [];
            }
          };
          
          // For each Face of Crowd module, fetch responses for its source Likert module
          const modulesWithResponses: Record<string, any[]> = {};
          const responsePromises: Promise<void>[] = [];
          
          for (const faceModule of faceOfCrowdModules) {
            const sourceLikertId = (faceModule as any).sourceLikertModule;
            if (sourceLikertId) {
              const responsePromise = fetchModuleResponses(sourceLikertId).then(responses => {
                if (responses.length > 0) {
                  // Process the responses to ensure they're in the format expected by FaceOfCrowdModule
                  const processedResponses = responses.map(response => {
                    // If it's already a simple number, use it directly
                    if (typeof response === 'number') {
                      return response;
                    }
                    // If it's an object with a value property, extract that
                    else if (typeof response === 'object' && response !== null) {
                      if ('value' in response) {
                        return response.value;
                      }
                    }
                    // If it's a string that can be converted to a number, do that
                    else if (typeof response === 'string') {
                      const numValue = Number(response);
                      if (!isNaN(numValue)) {
                        return numValue;
                      }
                    }
                    // Default fallback
                    return response;
                  });
                  
                  modulesWithResponses[sourceLikertId] = processedResponses;
                  console.log(`Preview: Processed responses for module ${sourceLikertId}:`, processedResponses);
                } else {
                  modulesWithResponses[sourceLikertId] = [];
                }
              });
              responsePromises.push(responsePromise);
            }
          }
          
          // After all responses are fetched, update the module data
          if (responsePromises.length > 0) {
            Promise.all(responsePromises).then(() => {
              console.log('Preview: All module responses processed and ready:', modulesWithResponses);
              // Add the responses to the module data
              setModuleData(prev => ({
                ...prev,
                _responses: modulesWithResponses
              }));
            });
          }
        }
      }
    }
  }, [activeStep, formData.modules, isEditMode, deliberationId]);

  // Returns a default value based on module type
  const getDefaultValueForModule = (module: Module): any => {
    switch (module.type) {
      case 'text':
        return '';
      case 'likert':
        return 0;
      case 'select':
        return module.multiple ? [] : '';
      case 'distribution':
        // Distribution module no longer uses options, return empty object
        return {};
      case 'plaintext':
        return null; // Plain text modules don't need user input
      case 'ai_chatbot':
        return { 
          messages: [
            { role: 'system', content: module.systemPrompt },
            { role: 'assistant', content: 'Hello! I\'m your AI assistant. How can I help you today?' }
          ],
          round: 1,
          completed: false,
          minRounds: (module as any).minRounds || 0,
          maxRounds: (module as any).maxRounds || 5
        };
      case 'comment_voting':
        // For comment voting, return an empty object to store votes
        return {};
      default:
        return null;
    }
  };

  // Handle preview module value changes
  const handlePreviewValueChange = (moduleId: string, value: any) => {
    // Update the individual value
    setPreviewModuleValues(prev => ({
      ...prev,
      [moduleId]: value
    }));
    
    // Update the comprehensive module data
    setModuleData(prev => ({
      ...prev,
      [moduleId]: {
        ...prev[moduleId],
        value
      }
    }));
  };

  // Update the stable ID when page changes (but not during drag)
  useEffect(() => {
    if (!isDragging) {
      setStableDroppableId(`modules-page-${currentPageIndex}`);
    }
  }, [currentPageIndex, isDragging]);

  // Function to handle loading an existing deliberation for editing
  useEffect(() => {
    // Only fetch deliberation data when in edit mode
    if (isEditMode && id) {
      const fetchDeliberation = async () => {
        setInitialLoading(true);
        try {
          const token = localStorage.getItem('token');
          if (!token) {
            throw new Error('No authentication token found');
          }
          
          const response = await axios.get(
            `http://localhost:8000/api/deliberations/${id}`,
            {
              headers: { 
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            }
          );
          
          const deliberationData = response.data;
          
          console.log('Loaded deliberation data:', deliberationData);
          
          // Check if config exists and contains necessary data
          if (!deliberationData.config) {
            console.warn('Deliberation data does not contain config field:', deliberationData);
            deliberationData.config = { modules: [], pages: [{ id: uuidv4(), title: 'Page 1', order: 0 }], totalPages: 1 };
          }
          
          // Get totalPages value - if it doesn't exist, calculate from modules
          const totalPages = deliberationData.config.totalPages || 
            Math.max(...deliberationData.config.modules.map((m: any) => m.pageIndex || 0), 0) + 1 || 1;
          
          // Ensure pages array is properly formed
          let pages = [];
          
          // If pages exist in config, use them
          if (deliberationData.config.pages && deliberationData.config.pages.length) {
            pages = deliberationData.config.pages;
          } else {
            // Create pages array from scratch based on totalPages
            pages = Array.from({ length: totalPages }, (_, i) => ({
              id: uuidv4(),
              title: `Page ${i + 1}`,
              order: i
            }));
          }
          
          // Verify that we have a page object for every page index
          const existingPageOrders = new Set(pages.map((p: {order: number}) => p.order));
          for (let i = 0; i < totalPages; i++) {
            if (!existingPageOrders.has(i)) {
              pages.push({
                id: uuidv4(),
                title: `Page ${i + 1}`,
                order: i
              });
            }
          }
          
          // Convert modules data
          const modules = deliberationData.config.modules && deliberationData.config.modules.length 
            ? deliberationData.config.modules.map((module: any) => {
                // Ensure the module has all required fields and correct types
                return {
                  ...module,
                  // Convert string type to enum if needed
                  type: module.type || 'plaintext',
                  // Ensure ID exists
                  id: module.id || uuidv4(),
                  // Ensure pageIndex is a number
                  pageIndex: typeof module.pageIndex === 'number' ? module.pageIndex : 0
                };
              })
            : [];
          
          // Update form data with the loaded deliberation
          setFormData({
            title: deliberationData.title || '',
            description: deliberationData.description || '',
            modules: modules,
            pages: pages,
            totalPages: totalPages
          });
          
          // Set deliberation ID
          setDeliberationId(id);
          
          setFeedback({
            open: true,
            message: 'Deliberation loaded successfully for editing',
            type: 'success'
          });
          
          setTimeout(() => {
            setFeedback(prev => ({ ...prev, open: false }));
          }, 3000);
        } catch (err) {
          console.error('Error loading deliberation for editing:', err);
          if (axios.isAxiosError(err)) {
            if (err.response?.status === 401) {
              setError('Your session has expired. Please log in again.');
            } else {
              setError(`Failed to load deliberation: ${err.response?.data?.detail || err.message}`);
            }
          } else {
            setError('Failed to load deliberation. Please try again.');
          }
          
          // Navigate back to dashboard if we can't load the deliberation
          navigate('/dashboard');
        } finally {
          setInitialLoading(false);
        }
      };
      
      fetchDeliberation();
    }
  }, [id, isEditMode, navigate]);

  const getStepContent = (step: number) => {
    switch (step) {
      case 0:
        return (
          <Box sx={{ mt: 2 }}>
            <TextField
              fullWidth
              label="Title"
              value={formData.title}
              onChange={handleChange('title')}
              margin="normal"
              required
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                },
              }}
            />
            <TextField
              fullWidth
              label="Description"
              value={formData.description}
              onChange={handleChange('description')}
              margin="normal"
              multiline
              rows={4}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                },
              }}
            />
          </Box>
        );
      case 1:
        return (
          <Box>
            <Typography variant="h6" gutterBottom>
              Design Your Deliberation
            </Typography>
            
            <Box sx={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              mb: 2,
              borderBottom: '1px solid',
              borderColor: 'divider',
              pb: 2
            }}>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mr: 2 }}>
                  Page {currentPageIndex + 1}{formData.pages.find(p => p.order === currentPageIndex)?.title && formData.pages.find(p => p.order === currentPageIndex)?.title !== `Page ${currentPageIndex + 1}` ? `: ${formData.pages.find(p => p.order === currentPageIndex)?.title}` : ''}
                </Typography>
                <TextField 
                  label="Page Title"
                  size="small"
                  value={formData.pages.find(p => p.order === currentPageIndex)?.title || `Page ${currentPageIndex + 1}`}
                  onChange={(e) => {
                    const currentPage = formData.pages.find(p => p.order === currentPageIndex);
                    if (currentPage) {
                      handlePageTitleChange(currentPage.id, e.target.value);
                    }
                  }}
                  sx={{ width: 200, ml: 2 }}
                />
              </Box>
              
              <Box>
                <Button
                  disabled={currentPageIndex === 0}
                  onClick={() => handlePageChange(currentPageIndex - 1)}
                  startIcon={<ArrowBackIcon />}
                >
                  Previous
                </Button>
                <Button
                  disabled={currentPageIndex === formData.totalPages - 1}
                  onClick={() => handlePageChange(currentPageIndex + 1)}
                  endIcon={<ArrowForwardIcon />}
                  sx={{ ml: 1 }}
                >
                  Next
                </Button>
              </Box>
            </Box>
            
            <Box sx={{ 
              display: 'flex', 
              justifyContent: 'center',
              mb: 3
            }}>
              {Array.from({ length: formData.totalPages }).map((_, index) => {
                const pageData = formData.pages.find(p => p.order === index);
                return (
                  <Button
                    key={index}
                    variant={currentPageIndex === index ? 'contained' : 'outlined'}
                    onClick={() => handlePageChange(index)}
                    sx={{ 
                      minWidth: 'auto', 
                      m: 0.5,
                      borderRadius: '50%',
                      width: 40,
                      height: 40,
                      p: 0
                    }}
                    color={currentPageIndex === index ? 'primary' : 'inherit'}
                  >
                    {index + 1}
                  </Button>
                );
              })}
              <Button 
                onClick={handleAddPage}
                sx={{ 
                  minWidth: 'auto', 
                  m: 0.5,
                  borderRadius: '50%',
                  width: 40,
                  height: 40,
                  p: 0
                }}
              >
                <AddIcon />
              </Button>
              <Tooltip title="Delete current page">
                <span>
                  <IconButton 
                    onClick={handleDeletePage}
                    disabled={formData.totalPages <= 1}
                    color="error"
                    sx={{ 
                      m: 0.5
                    }}
                  >
                    <DeleteIcon />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
            
            <Box sx={{ mb: 4 }}>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setModuleEditorOpen(true)}
                color="primary"
                size="large"
                fullWidth
                sx={{ 
                  py: 1.5,
                  borderRadius: 2,
                  boxShadow: 2,
                  '&:hover': {
                    boxShadow: 4
                  }
                }}
              >
                Add New Module
              </Button>
            </Box>

            <Typography 
              variant="h6" 
              sx={{ 
                mb: 2,
                display: 'flex',
                alignItems: 'center',
                '&::after': {
                  content: '""',
                  flex: 1,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  ml: 2
                }
              }}
            >
              Module List
            </Typography>

            <DragDropContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
              <Droppable 
                droppableId={`modules-page-${currentPageIndex}`}
                key={`modules-page-${currentPageIndex}`}
              >
                {(provided) => (
                  <Box
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    sx={{ 
                      minHeight: 100,
                      transition: 'background-color 0.2s ease',
                      '&[data-rbd-droppable-state="hover"]': {
                        backgroundColor: 'rgba(0, 0, 0, 0.04)',
                      }
                    }}
                  >
                    {formData.modules
                      .filter(module => module.pageIndex === currentPageIndex)
                      .map((module, index) => (
                        <Draggable 
                          key={module.id} 
                          draggableId={module.id} 
                          index={index}
                        >
                          {(provided, snapshot) => (
                            <Box
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              sx={{
                                mb: 3,
                                transform: 'translate(0, 0)', // Ensure proper drag positioning
                                ...(snapshot.isDragging ? {
                                  '& > *': {
                                    boxShadow: '0 10px 20px rgba(0,0,0,0.19), 0 6px 6px rgba(0,0,0,0.23)',
                                    opacity: 0.9,
                                    background: 'white',
                                  }
                                } : {})
                              }}
                            >
                              <ModuleFactory
                                key={module.id}
                                module={module}
                                onDelete={handleDeleteModule}
                                onUpdateId={handleUpdateModuleId}
                                onUpdateModule={handleUpdateModule}
                                isEditing={true}
                                isDragging={snapshot.isDragging}
                                existingModuleIds={getExistingModuleIds()}
                                moduleValues={previewModuleValues}
                                existingModules={formData.modules}
                              />
                            </Box>
                          )}
                        </Draggable>
                      ))}
                    {provided.placeholder}
                    {formData.modules.filter(module => module.pageIndex === currentPageIndex).length === 0 && (
                      <Paper
                        elevation={0}
                        variant="outlined"
                        sx={{
                          p: 4,
                          textAlign: 'center',
                          borderRadius: 2,
                          borderStyle: 'dashed',
                          borderWidth: 2,
                          borderColor: 'primary.light',
                          bgcolor: alpha(theme.palette.background.paper, 0.7),
                          mb: 3
                        }}
                      >
                        <Typography variant="h6" color="primary" gutterBottom>
                          No modules on this page yet
                        </Typography>
                        <Typography variant="body1" color="text.secondary" paragraph>
                          Click the "Add New Module" button above to add your first module.
                        </Typography>
                        <Button
                          variant="contained"
                          startIcon={<AddIcon />}
                          onClick={() => setModuleEditorOpen(true)}
                          size="large"
                        >
                          Add Module
                        </Button>
                      </Paper>
                    )}
                  </Box>
                )}
              </Droppable>
            </DragDropContext>

            <Fab
              color="primary"
              sx={{ 
                position: 'fixed', 
                bottom: 32, 
                right: 32,
                width: 64,
                height: 64,
                boxShadow: '0 8px 16px rgba(0,0,0,0.3)'
              }}
              onClick={() => setModuleEditorOpen(true)}
            >
              <AddCircleIcon sx={{ fontSize: 32 }} />
            </Fab>
          </Box>
        );
      case 2:
        return (
          <Box sx={{ mt: 2 }}>
            <Paper
              elevation={0}
              variant="outlined"
              sx={{ 
                p: 4, 
                mb: 4, 
                borderRadius: 2,
                bgcolor: alpha(theme.palette.success.light, 0.05),
                borderColor: alpha(theme.palette.success.main, 0.2)
              }}
            >
              <Typography variant="h5" gutterBottom color="success.main">
                Review Your Deliberation
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                Please review your deliberation details before creating. You can go back to make changes if needed. 
                <strong> Try out the interactive modules below with live reference previewing.</strong>
              </Typography>
            </Paper>

            <Paper
              elevation={1}
              sx={{ 
                p: 3, 
                mb: 4, 
                borderRadius: 2
              }}
            >
              <Typography variant="h6" sx={{ mb: 2, color: 'primary.main', fontWeight: 500 }}>
                Basic Information
              </Typography>
              
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={12} sm={3}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Title
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={9}>
                  <Typography variant="body1" sx={{ fontWeight: 500 }}>
                    {formData.title}
                  </Typography>
                </Grid>
                
                <Grid item xs={12} sm={3}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Description
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={9}>
                  <Typography variant="body1">
                    {formData.description || <span style={{ color: 'text.disabled', fontStyle: 'italic' }}>No description provided</span>}
                  </Typography>
                </Grid>
                
                <Grid item xs={12} sm={3}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Pages
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={9}>
                  <Typography variant="body1">
                    {formData.totalPages} {formData.totalPages === 1 ? 'page' : 'pages'}
                  </Typography>
                </Grid>
                
                <Grid item xs={12} sm={3}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Modules
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={9}>
                  <Typography variant="body1">
                    {formData.modules.length} {formData.modules.length === 1 ? 'module' : 'modules'} total
                  </Typography>
                </Grid>
              </Grid>
            </Paper>

            <Paper
              elevation={1}
              sx={{ 
                p: 3, 
                mb: 4, 
                borderRadius: 2,
                bgcolor: alpha(theme.palette.info.light, 0.05),
                borderColor: alpha(theme.palette.info.main, 0.2),
                border: '1px solid',
              }}
            >
              <Typography variant="h6" sx={{ color: 'info.main', display: 'flex', alignItems: 'center' }}>
                <InfoIcon sx={{ mr: 1 }} /> Module ID Reference System
              </Typography>
              <Typography variant="body1" sx={{ mt: 1 }}>
                Each module has a unique ID that can be referenced in any text-based field using the <code>{'{module_id}'}</code> syntax. 
                This powerful feature allows dynamic content that adapts based on participant responses.
              </Typography>
              
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Where to use module references:</Typography>
                <List dense sx={{ pl: 2 }}>
                  <ListItem sx={{ display: 'list-item', listStyleType: 'disc' }}>
                    <Typography variant="body2">Module titles and descriptions</Typography>
                  </ListItem>
                  <ListItem sx={{ display: 'list-item', listStyleType: 'disc' }}>
                    <Typography variant="body2">AI Chatbot system prompts</Typography>
                  </ListItem>
                  <ListItem sx={{ display: 'list-item', listStyleType: 'disc' }}>
                    <Typography variant="body2">Plain text module content</Typography>
                  </ListItem>
                  <ListItem sx={{ display: 'list-item', listStyleType: 'disc' }}>
                    <Typography variant="body2">Likert scale min/max labels</Typography>
                  </ListItem>
                  <ListItem sx={{ display: 'list-item', listStyleType: 'disc' }}>
                    <Typography variant="body2">Select option texts</Typography>
                  </ListItem>
                </List>
              </Box>
              
              <Box sx={{ mt: 2, p: 2, bgcolor: 'background.paper', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Example usages:
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: alpha(theme.palette.grey[100], 0.5), p: 1, borderRadius: 1 }}>
                      "You rated your experience as {'{satisfaction_likert}'}/5"
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Display a participant's rating from a Likert module
                    </Typography>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: alpha(theme.palette.grey[100], 0.5), p: 1, borderRadius: 1 }}>
                      "Based on your interests in {'{interests_select}'}"
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Reference selections from a select module
                    </Typography>
                  </Grid>
                </Grid>
              </Box>
              
              <Box sx={{ mt: 2, p: 2, bgcolor: alpha(theme.palette.info.light, 0.1), borderRadius: 1, border: '1px solid', borderColor: alpha(theme.palette.info.main, 0.3) }}>
                <Typography variant="subtitle2" sx={{ color: 'info.main', mb: 1 }}>
                  NEW: Property Access with Dot Notation
                </Typography>
                <Typography variant="body2">
                  You can now access specific properties of a module using dot notation:
                </Typography>
                <Grid container spacing={2} sx={{ mt: 1 }}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: alpha(theme.palette.info.light, 0.2), p: 1, borderRadius: 1 }}>
                      "You said your name is {'{personal_info.name}'}"
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Access a specific property of a text module
                    </Typography>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: alpha(theme.palette.info.light, 0.2), p: 1, borderRadius: 1 }}>
                      "You selected {'{preferences_select.0}'} as your first choice"
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Access array elements (for multiple select modules)
                    </Typography>
                  </Grid>
                </Grid>
              </Box>
              
              <Box sx={{ mt: 2, p: 2, bgcolor: alpha(theme.palette.warning.light, 0.1), borderRadius: 1, border: '1px solid', borderColor: alpha(theme.palette.warning.main, 0.3) }}>
                <Typography variant="subtitle2" sx={{ color: 'warning.dark', mb: 1 }}>
                  NEW: Self-References with {'{module_id}'}
                </Typography>
                <Typography variant="body2">
                  You can now use <code>{'{module_id}'}</code> as a special reference that refers to the current module itself:
                </Typography>
                <Grid container spacing={2} sx={{ mt: 1 }}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: alpha(theme.palette.warning.light, 0.2), p: 1, borderRadius: 1 }}>
                      "Your answer in this module: {'{module_id}'}"
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Reference the current module's own value
                    </Typography>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: alpha(theme.palette.warning.light, 0.2), p: 1, borderRadius: 1 }}>
                      "Previous value: {'{module_id}'}"
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Useful for showing previous responses in the same module
                    </Typography>
                  </Grid>
                </Grid>
              </Box>
              
              <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
                <strong>How it works:</strong> When participants view these fields, the references will be automatically replaced with their actual responses from previous modules.
              </Typography>
              
              <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', p: 2, bgcolor: alpha(theme.palette.grey[50], 0.7), borderRadius: 1, border: '1px dashed', borderColor: 'divider' }}>
                <Typography variant="body2">
                  <strong>Reference Visualization:</strong> In the preview mode, references are highlighted differently based on availability:
                  {' '}
                  <span style={{ backgroundColor: alpha(theme.palette.success.light, 0.2), color: theme.palette.success.dark, padding: '0 4px', borderRadius: '4px', border: `1px dashed ${theme.palette.success.main}` }}>
                    Valid references
                  </span>
                  {' '}appear in green, while{' '}
                  <span style={{ backgroundColor: alpha(theme.palette.warning.light, 0.2), color: theme.palette.warning.dark, padding: '0 4px', borderRadius: '4px', border: `1px dashed ${theme.palette.warning.main}` }}>
                    unavailable references
                  </span>
                  {' '}appear in orange.
                </Typography>
              </Box>
            </Paper>

            <Typography variant="h6" gutterBottom sx={{ mt: 4, mb: 3, fontWeight: 500 }}>
              Survey Structure Preview
            </Typography>

            <Alert 
              severity="info" 
              sx={{ mb: 3, borderRadius: 2 }}
            >
              <Typography variant="body1">
                <strong>Interactive Preview:</strong> All modules are fully functional. Try filling in values and see how module references update in real-time.
              </Typography>
            </Alert>

            {/* Debug information to verify all pages */}
            {showDebugMode && (
              <Box sx={{ mb: 2, p: 2, bgcolor: alpha(theme.palette.info.light, 0.1), borderRadius: 2 }}>
                <Typography variant="subtitle2" color="info.main" gutterBottom>
                  Page Debug Information
                </Typography>
                <Typography variant="body2">
                  Total pages in config: {formData.totalPages}
                </Typography>
                <Typography variant="body2">
                  Number of page objects: {formData.pages.length}
                </Typography>
                <Typography variant="body2">
                  Page orders: {formData.pages.map(p => p.order).sort((a, b) => a - b).join(', ')}
                </Typography>
              </Box>
            )}

            {/* All pages preview */}
            {formData.pages
              .slice() // Create a copy of the array to avoid mutating the original
              .sort((a, b) => a.order - b.order) // Sort by page order
              .map((page) => {
                // Get modules for this page
                const pageModules = formData.modules.filter(m => m.pageIndex === page.order);
                
                return (
                  <Paper
                    key={page.id}
                    elevation={1}
                    sx={{ 
                      mb: 4, 
                      borderRadius: 2,
                      overflow: 'hidden',
                      border: '1px solid',
                      borderColor: 'divider'
                    }}
                  >
                    <Box sx={{ 
                      p: 2, 
                      bgcolor: 'primary.main', 
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <Box>
                        <Typography variant="subtitle1" fontWeight={500}>
                          Page {page.order + 1}{page.title && page.title !== `Page ${page.order + 1}` ? `: ${page.title}` : ''}
                        </Typography>
                      </Box>
                      <Typography variant="body2">
                        {pageModules.length} {pageModules.length === 1 ? 'module' : 'modules'}
                      </Typography>
                    </Box>
                    
                    <Box sx={{ p: 3 }}>
                      {pageModules.length === 0 ? (
                        <Typography color="text.secondary" fontStyle="italic" align="center">
                          This page has no modules
                        </Typography>
                      ) : (
                        pageModules
                          .sort((a, b) => {
                            // Get the index of each module in the original array to maintain correct order
                            const indexA = formData.modules.findIndex(m => m.id === a.id);
                            const indexB = formData.modules.findIndex(m => m.id === b.id);
                            return indexA - indexB;
                          })
                          .map((module) => (
                            <Box key={module.id} sx={{ mb: 3, px: 1, py: 2, '&:last-child': { mb: 0 } }}>
                              <ModuleFactory
                                key={module.id}
                                module={module}
                                onDelete={() => {}}
                                isEditing={true} 
                                value={previewModuleValues[module.id]}
                                onChange={(value) => handlePreviewValueChange(module.id, value)}
                                moduleValues={moduleData}
                                moduleReferences={moduleData}
                                showDebug={showDebugMode}
                                existingModules={formData.modules}
                              />
                            </Box>
                          ))
                      )}
                    </Box>
                  </Paper>
                );
              })
            }

            {/* Page validation */}
            {formData.pages.length < formData.totalPages && (
              <Alert 
                severity="warning" 
                sx={{ mb: 3, borderRadius: 2 }}
              >
                <Typography variant="body1">
                  <strong>Warning:</strong> Some page data appears to be missing. There are {formData.totalPages} pages configured but only {formData.pages.length} page objects found.
                </Typography>
              </Alert>
            )}

            <Typography variant="h6" gutterBottom sx={{ mt: 4, mb: 3, fontWeight: 500 }}>
              Module Data Structure
            </Typography>

            <Paper
              elevation={1}
              sx={{ 
                p: 3, 
                borderRadius: 2,
                bgcolor: alpha(theme.palette.warning.light, 0.05),
                borderColor: alpha(theme.palette.warning.main, 0.2),
                border: '1px solid',
              }}
            >
              <Typography variant="h6" color="warning.dark" gutterBottom>
                Module Data Structure
              </Typography>
              <Typography variant="body2" paragraph>
                Here's the complete data structure of your modules, including configuration and current values. This is what's used for module references.
              </Typography>
              <Box
                sx={{
                  p: 2,
                  borderRadius: 1,
                  bgcolor: 'background.paper',
                  border: '1px solid',
                  borderColor: 'divider',
                  fontFamily: 'monospace',
                  fontSize: '0.75rem',
                  maxHeight: '400px',
                  overflow: 'auto'
                }}
              >
                <pre style={{ margin: 0 }}>
                  {JSON.stringify(moduleData, null, 2)}
                </pre>
              </Box>
            </Paper>
          </Box>
        );
      default:
        return null;
    }
  };

  if (initialLoading) {
    return (
      <Container maxWidth="md">
        <Box 
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '60vh'
          }}
        >
          <CircularProgress size={60} thickness={4} />
          <Typography variant="h6" mt={3} color="text.secondary">
            Loading deliberation for editing...
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Paper
        elevation={2}
        sx={{ p: 3, borderRadius: 3, position: 'relative', mb: 4 }}
      >
        <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 700 }}>
          {isEditMode ? 'Edit Deliberation' : 'Create New Deliberation'}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          {isEditMode 
            ? 'Update your deliberation design and settings below.' 
            : 'Create a new deliberation by filling out the information below.'}
        </Typography>
        
        <Stepper activeStep={activeStep} alternativeLabel sx={{ mb: 4 }}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
        
        {getStepContent(activeStep)}
        
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3 }}>
          <Button
            onClick={handleBack}
            disabled={activeStep === 0}
            sx={{ 
              px: 4,
              visibility: activeStep === 0 ? 'hidden' : 'visible'
            }}
          >
            Back
          </Button>
          <Button
            variant="contained"
            onClick={activeStep === steps.length - 1 ? handleSubmit : handleNext}
            disabled={loading || (activeStep === 0 && !formData.title)}
            sx={{ 
              px: 4,
              boxShadow: 2
            }}
          >
            {activeStep === steps.length - 1 
              ? (isEditMode ? 'Update' : 'Create') 
              : 'Next'}
          </Button>
        </Box>
      </Paper>

      <ModuleEditor
        open={moduleEditorOpen}
        onClose={() => setModuleEditorOpen(false)}
        onAdd={handleAddModule}
        pageIndex={currentPageIndex}
        existingModuleIds={getExistingModuleIds()}
        existingModules={formData.modules}
      />

      <Dialog 
        open={successDialogOpen} 
        onClose={handleCloseSuccessDialog}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            p: 1
          }
        }}
      >
        <DialogTitle 
          sx={{ 
            pb: 1, 
            color: 'success.main',
            fontWeight: 600
          }}
        >
          {isEditMode ? 'Deliberation Updated Successfully' : 'Deliberation Created Successfully'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ 
            display: 'flex', 
            alignItems: 'center', 
            bgcolor: alpha(theme.palette.success.light, 0.1),
            p: 2,
            borderRadius: 2,
            mb: 2
          }}>
            <Typography>
              {isEditMode
                ? 'Your deliberation has been updated. You can continue managing it and sharing it with participants.'
                : 'Your deliberation has been created. You can now manage it and share it with participants.'}
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button 
            onClick={handleCloseSuccessDialog} 
            variant="contained"
            color="primary"
            sx={{ borderRadius: 2, px: 3 }}
          >
            Go to Dashboard
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={() => setError('')}
      >
        <Alert 
          severity="error" 
          onClose={() => setError('')}
          sx={{ 
            width: '100%',
            boxShadow: theme.shadows[6] 
          }}
        >
          {error}
        </Alert>
      </Snackbar>

      <Snackbar
        open={feedback.open}
        autoHideDuration={3000}
        onClose={() => setFeedback(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={() => setFeedback(prev => ({ ...prev, open: false }))} 
          severity={feedback.type}
          elevation={6}
          variant="filled"
        >
          {feedback.message}
        </Alert>
      </Snackbar>

      {/* Debug mode toggle */}
      {activeStep === 2 && (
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
              <InfoIcon />
            </Fab>
          </Tooltip>
        </Box>
      )}
    </Container>
  );
};

export default CreateDeliberation; 