import React, { useState, useCallback, useEffect, useRef } from 'react';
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
  Container,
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
  Home as HomeIcon,
  ExitToApp as ExitToAppIcon,
  Assessment as AssessmentIcon,
  Info as InfoIcon,
  Public as PublicIcon,
  Group as GroupIcon,
  Person as PersonIcon,
  ContentCopy as ContentCopyIcon,

} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { Module, ModuleBase, ModuleType, SpaceModule, Page } from '../types/modules';
import ModuleFactory from './modules/ModuleFactory';
import ModuleEditor from './modules/ModuleEditor';
import ModuleConfigPanel from './ModuleConfigPanel';
import PageConfigPanel from './PageConfigPanel';
import LandingExitConfigPanel from './LandingExitConfigPanel';
import ApiKeyManager from './ApiKeyManager';
import SpaceModuleEditor from './SpaceModuleEditor';
import TextFieldWithPopupEditor from './common/TextFieldWithPopupEditor';
import SpaceModuleConfigPanel from './SpaceModuleConfigPanel';
import SpacePreview from './SpacePreview';
import { v4 as uuidv4 } from 'uuid';
import { applyConditionsToModules } from '../utils/conditionEvaluator';



interface UrlArgument {
  id: string;
  name: string;
  variable: string;
}

interface LandingExitPage {
  title: string;
  content: string;
  enabled: boolean;
  buttonText?: string;
  buttonUrl?: string;
  buttonEnabled?: boolean;
  buttonUrlArgs?: UrlArgument[];
}

interface AccessControlGroup {
  id: string;
  name: string;
  code: string;
}

interface AccessControl {
  type: 'public' | 'group_code' | 'individual_participation_code';
  groups: AccessControlGroup[];
}

interface DeliberationData {
  title: string;
  description: string;
  modules: Module[];
  pages: Page[];
  totalPages: number;
  showReview?: boolean;
  landingPage: LandingExitPage;
  exitPage: LandingExitPage;
  accessControl: AccessControl;
  apiKeys?: Record<string, string>;
  space?: {
    enabled: boolean;
    title: string;
    description: string;
    modules: SpaceModule[];
    accessControl: AccessControl;
  };
}

interface DeliberationEditorProps {
  initialData?: Partial<DeliberationData>;
  onSave: (data: DeliberationData) => Promise<void>;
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
  const defaultLandingPage = {
    title: 'Welcome to the Deliberation',
    content: 'Thank you for participating in this deliberation. Please read the following information carefully before proceeding.',
    enabled: true,
    buttonText: '',
    buttonUrl: '',
    buttonEnabled: false,
  };

  const defaultExitPage = {
    title: 'Thank You for Your Participation',
    content: 'Your responses have been recorded successfully. Thank you for taking part in this deliberation.',
    enabled: true,
    buttonText: '',
    buttonUrl: '',
    buttonEnabled: false,
    buttonUrlArgs: [],
  };

  const defaultAccessControl = {
    type: 'public' as const,
    groups: [],
  };

  const defaultSpaceConfig = {
    enabled: false,
    title: 'Deliberation Space',
    description: 'Live status and insights from the deliberation',
    modules: [],
    accessControl: defaultAccessControl,
  };

  const initialDeliberationData: DeliberationData = initialData ? {
    title: initialData.title || '',
    description: initialData.description || '',
    modules: initialData.modules || [],
    pages: initialData.pages || [{ id: uuidv4(), title: 'Page 1', order: 0, modules: [] }],
    totalPages: initialData.totalPages || 1,
    showReview: initialData.showReview !== undefined ? initialData.showReview : true,
    landingPage: initialData.landingPage || defaultLandingPage,
    exitPage: initialData.exitPage || defaultExitPage,
    accessControl: initialData.accessControl || defaultAccessControl,
    apiKeys: initialData.apiKeys || {},
    space: initialData.space || {
      ...defaultSpaceConfig,
      // Ensure space access control matches landing page access control
      accessControl: initialData.accessControl || defaultAccessControl,
    },
  } : {
    title: '',
    description: '',
    modules: [],
    pages: [{ id: uuidv4(), title: 'Page 1', order: 0, modules: [] }],
    totalPages: 1,
    showReview: true,
    landingPage: defaultLandingPage,
    exitPage: defaultExitPage,
    accessControl: defaultAccessControl,
    apiKeys: {},
    space: {
      ...defaultSpaceConfig,
      // Ensure space access control matches landing page access control
      accessControl: defaultAccessControl,
    },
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
  
  // State for module conditions
  const [moduleVisibility, setModuleVisibility] = useState<Record<string, boolean>>({});
  const [moduleDisabledState, setModuleDisabledState] = useState<Record<string, boolean>>({});

  const [leftPanelWidth, setLeftPanelWidth] = useState(400);
  const [feedback, setFeedback] = useState<{
    open: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({ open: false, message: '', type: 'success' });
  const [showLeaveConfirmation, setShowLeaveConfirmation] = useState(false);
  const [deliberationSettingsExpanded, setDeliberationSettingsExpanded] = useState(true);

  // New state for page/module tree structure
  const [expandedPages, setExpandedPages] = useState<Set<number>>(new Set()); // Start with no pages expanded
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null); // Track selected page ID
  const [selectedType, setSelectedType] = useState<'page' | 'module' | 'landing' | 'exit' | 'space_module' | null>(null); // Track what type is selected
  
  // New state for left panel tabs
  const [leftPanelTab, setLeftPanelTab] = useState<'basic' | 'pages-modules' | 'space'>('basic');

  // State for space module selection
  const [selectedSpaceModuleId, setSelectedSpaceModuleId] = useState<string | null>(null);

  // State for API key management
  const [apiKeysSectionExpanded, setApiKeysSectionExpanded] = useState(false);

  // Refs for scrolling to selected modules
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const moduleRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // State for space module editor
  const [spaceModuleEditorOpen, setSpaceModuleEditorOpen] = useState(false);
  const [editingSpaceModule, setEditingSpaceModule] = useState<SpaceModule | undefined>(undefined);

  // Validation state
  const [validationErrors, setValidationErrors] = useState<{
    title?: string;
    description?: string;
    modules?: string;
    pages?: string;
    accessControl?: string;
    landingPage?: {
      title?: string;
      content?: string;
    };
    exitPage?: {
      title?: string;
      content?: string;
      urlArgs?: string;
    };
  }>({});

  // Validation functions
  const validateDeliberationData = (): boolean => {
    const errors: typeof validationErrors = {};
    let isValid = true;

    // Title validation
    if (!deliberationData.title || !deliberationData.title.trim()) {
      errors.title = 'Title is required';
      isValid = false;
    } else if (deliberationData.title.trim().length < 3) {
      errors.title = 'Title must be at least 3 characters long';
      isValid = false;
    } else if (deliberationData.title.trim().length > 200) {
      errors.title = 'Title must not exceed 200 characters';
      isValid = false;
    }

    // Description validation (optional but if provided, should have reasonable length)
    if (deliberationData.description && deliberationData.description.trim().length > 1000) {
      errors.description = 'Description must not exceed 1000 characters';
      isValid = false;
    }

    // Pages validation - each page must have at least one module
    const pageIndices = new Set(deliberationData.modules.map(module => module.pageIndex));
    if (pageIndices.size < deliberationData.totalPages) {
      errors.pages = 'Each page must have at least one module';
      isValid = false;
    }

    // Page order validation - check for duplicate orders and ensure sequential ordering
    const pageOrders = deliberationData.pages.map(p => p.order).sort((a, b) => a - b);
    const expectedOrders = Array.from({ length: deliberationData.totalPages }, (_, i) => i);
    if (JSON.stringify(pageOrders) !== JSON.stringify(expectedOrders)) {
      errors.pages = errors.pages 
        ? `${errors.pages}. Page orders must be sequential starting from 0.`
        : 'Page orders must be sequential starting from 0 with no duplicates';
      isValid = false;
    }

    // Modules validation
    if (deliberationData.modules.length === 0) {
      errors.modules = 'At least one module is required';
      isValid = false;
    }

    // Check for duplicate module IDs
    const moduleIds = new Set<string>();
    const duplicateIds = new Set<string>();
    
    for (const module of deliberationData.modules) {
      if (module.id) {
        if (moduleIds.has(module.id)) {
          duplicateIds.add(module.id);
        } else {
          moduleIds.add(module.id);
        }
      }
    }
    
    if (duplicateIds.size > 0) {
      errors.modules = `Duplicate module IDs found: ${Array.from(duplicateIds).join(', ')}. Each module must have a unique ID.`;
      isValid = false;
    }

    // Validate individual modules
    for (const module of deliberationData.modules) {
      if (!module.title || !module.title.trim()) {
        errors.modules = 'All modules must have a title';
        isValid = false;
        break;
      }
      
      // Validate multiple choice modules have at least one option
      if (module.type === 'select') {
        const selectModule = module as any; // Type assertion since we know it's a select module
        if (!selectModule.options || selectModule.options.length === 0) {
          errors.modules = 'Multiple choice modules must have at least one option';
          isValid = false;
          break;
        }
      }
    }

    // Landing page validation
    if (deliberationData.landingPage.enabled) {
      if (!deliberationData.landingPage.title || !deliberationData.landingPage.title.trim()) {
        errors.landingPage = errors.landingPage || {};
        errors.landingPage.title = 'Landing page title is required when enabled';
        isValid = false;
      }
      if (!deliberationData.landingPage.content || !deliberationData.landingPage.content.trim()) {
        errors.landingPage = errors.landingPage || {};
        errors.landingPage.content = 'Landing page content is required when enabled';
        isValid = false;
      }
    }

    // Exit page validation
    if (deliberationData.exitPage.enabled) {
      if (!deliberationData.exitPage.title || !deliberationData.exitPage.title.trim()) {
        errors.exitPage = errors.exitPage || {};
        errors.exitPage.title = 'Exit page title is required when enabled';
        isValid = false;
      }
      if (!deliberationData.exitPage.content || !deliberationData.exitPage.content.trim()) {
        errors.exitPage = errors.exitPage || {};
        errors.exitPage.content = 'Exit page content is required when enabled';
        isValid = false;
      }
      
      // URL Arguments validation
      if (deliberationData.exitPage.buttonEnabled && deliberationData.exitPage.buttonUrlArgs) {
        const urlArgs = deliberationData.exitPage.buttonUrlArgs;
        const emptyNames = urlArgs.filter(arg => !arg.name || !arg.name.trim());
        
        if (emptyNames.length > 0) {
          errors.exitPage = errors.exitPage || {};
          errors.exitPage.urlArgs = 'All URL argument names must be provided';
          isValid = false;
        }
        
        // Check for invalid parameter names
        const invalidNames = urlArgs.filter(arg => 
          arg.name && !/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(arg.name)
        );
        
        if (invalidNames.length > 0) {
          errors.exitPage = errors.exitPage || {};
          errors.exitPage.urlArgs = 'URL argument names can only contain letters, numbers, underscores, and hyphens';
          isValid = false;
        }
        
        // Check for duplicate parameter names
        const names = urlArgs.map(arg => arg.name).filter(name => name);
        const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
        
        if (duplicates.length > 0) {
          errors.exitPage = errors.exitPage || {};
          errors.exitPage.urlArgs = 'URL argument names must be unique';
          isValid = false;
        }
      }
    }

    // Access control validation
    if (deliberationData.accessControl.type === 'group_code' && deliberationData.accessControl.groups.length === 0) {
      errors.accessControl = 'At least one group must be configured for group code access';
      isValid = false;
    }

    setValidationErrors(errors);
    return isValid;
  };

  const clearValidationErrors = () => {
    setValidationErrors({});
  };

  const getValidationErrorMessage = (): string => {
    const errors = Object.values(validationErrors).flat();
    if (errors.length === 0) return '';
    
    if (errors.length === 1) {
      return typeof errors[0] === 'string' ? errors[0] : '';
    }
    
    // For multiple errors, show the first few
    const errorMessages = errors.filter(err => typeof err === 'string').slice(0, 3);
    return errorMessages.join('; ');
  };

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
  


  // Clean up duplicate space module IDs on component mount
  useEffect(() => {
    if (deliberationData.space?.modules) {
      const seenIds = new Set<string>();
      const hasduplicates = deliberationData.space.modules.some(mod => {
        if (seenIds.has(mod.id)) {
          return true;
        }
        seenIds.add(mod.id);
        return false;
      });

      if (hasduplicates) {
        setDeliberationData(prev => {
          const currentModules = prev.space?.modules || [];
          const cleanedIds = new Set<string>();
          const cleanedModules = currentModules.map((mod, index) => {
            if (cleanedIds.has(mod.id)) {
              const newId = uuidv4();
              return { ...mod, id: newId, order: index };
            } else {
              cleanedIds.add(mod.id);
              return { ...mod, order: index };
            }
          });

          return {
            ...prev,
            space: {
              ...prev.space!,
              modules: cleanedModules,
            }
          };
        });
      }
    }
  }, []); // Run only once on mount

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

  // Auto-select first module when component mounts or when modules change
  useEffect(() => {
    // Only auto-select if no module is currently selected, we have modules, and no page/landing/exit is explicitly selected
    if (!selectedModuleId && deliberationData.modules.length > 0 && 
        selectedType !== 'page' && selectedType !== 'landing' && selectedType !== 'exit' && selectedType !== 'space_module') {
      const firstModule = deliberationData.modules
        .filter(m => m.pageIndex === selectedPageIndex)
        .sort((a, b) => (a.id || '').localeCompare(b.id || ''))[0]; // Sort by ID for consistency
      
      if (firstModule) {
        setSelectedModuleId(firstModule.id);
        setSelectedType('module');
        setSelectedPageId(null);
        setSelectedSpaceModuleId(null);
        
        // Don't auto-expand the page - let users manually expand pages as needed
        // setExpandedPages(prev => new Set([...Array.from(prev), selectedPageIndex]));
      }
    }
  }, [deliberationData.modules, selectedPageIndex, selectedModuleId, selectedType]);

  // Scroll to selected module in preview
  const scrollToSelectedModule = useCallback(() => {
    if (selectedModuleId && moduleRefs.current[selectedModuleId] && previewContainerRef.current) {
      const moduleElement = moduleRefs.current[selectedModuleId];
      const containerElement = previewContainerRef.current;
      
      // Calculate the position to scroll to
      const moduleTop = moduleElement.offsetTop;
      const containerTop = containerElement.offsetTop;
      const containerHeight = containerElement.clientHeight;
      const moduleHeight = moduleElement.clientHeight;
      
      // Center the module in the viewport if possible
      const scrollTop = moduleTop - containerTop - (containerHeight / 2) + (moduleHeight / 2);
      
      containerElement.scrollTo({
        top: Math.max(0, scrollTop),
        behavior: 'smooth'
      });
    }
  }, [selectedModuleId]);

  // Trigger scroll when module selection changes
  useEffect(() => {
    if (selectedModuleId && selectedType === 'module') {
      // Small delay to ensure the DOM has updated
      const timeoutId = setTimeout(scrollToSelectedModule, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [selectedModuleId, selectedType, scrollToSelectedModule]);

  // Handle tab changes to set appropriate default preview
  useEffect(() => {
    if (leftPanelTab === 'basic') {
      // When basic settings tab is selected, default to landing page preview
      setSelectedType('landing');
      setSelectedPageId(null);
      setSelectedModuleId(null);
      setSelectedSpaceModuleId(null);
    } else if (leftPanelTab === 'pages-modules') {
      // When pages-modules tab is selected, clear selection to show first page
      if (selectedType === 'landing' || selectedType === 'exit') {
        setSelectedType(null);
        setSelectedPageId(null);
        setSelectedModuleId(null);
        setSelectedSpaceModuleId(null);
      }
    }
    // Note: space tab handling is already correct as it has its own preview logic
  }, [leftPanelTab]);

  // Evaluate module conditions whenever modules or preview values change
  useEffect(() => {
    const moduleValues: Record<string, any> = {};
    Object.keys(previewModuleValues).forEach(moduleId => {
      moduleValues[moduleId] = previewModuleValues[moduleId]?.value;
    });

    // Generate a consistent preview session ID for deterministic randomization in preview
    const previewSessionId = 'preview-session-' + deliberationData.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
    
    const { moduleVisibility: newVisibility, moduleDisabledState: newDisabledState } = 
      applyConditionsToModules(deliberationData.modules, moduleValues, undefined, previewSessionId);

    setModuleVisibility(newVisibility);
    setModuleDisabledState(newDisabledState);
  }, [deliberationData.modules, previewModuleValues]);

  // Helper functions
  const getCurrentPageModules = () => {
    return deliberationData.modules.filter(m => m.pageIndex === selectedPageIndex);
  };

  // Get visible modules for current page (applying conditions)
  const getVisibleCurrentPageModules = () => {
    return getCurrentPageModules().filter(m => moduleVisibility[m.id] !== false);
  };

  // Helper function to sync page modules arrays with module pageIndex values
  const syncPageModules = (data: DeliberationData): DeliberationData => {
    const updatedPages = data.pages.map(page => ({
      ...page,
      modules: data.modules
        .filter(module => module.pageIndex === page.order)
        .map(module => module.id)
    }));
    
    return {
      ...data,
      pages: updatedPages
    };
  };

  const getSelectedModule = () => {
    return deliberationData.modules.find(m => m.id === selectedModuleId) || null;
  };

  const getSelectedPage = () => {
    return deliberationData.pages.find(p => p.id === selectedPageId) || null;
  };

  const getSelectedSpaceModule = () => {
    return deliberationData.space?.modules.find(m => m.id === selectedSpaceModuleId) || null;
  };

  // Page/Module selection handlers
  const handlePageSelect = (pageId: string, pageIndex: number) => {
    setSelectedPageId(pageId);
    setSelectedPageIndex(pageIndex);
    setSelectedModuleId(null);
    setSelectedSpaceModuleId(null);
    setSelectedType('page');
    
    // Auto-expand the selected page
    setExpandedPages(prev => new Set([...Array.from(prev), pageIndex]));
  };

  const handleModuleSelect = (moduleId: string, pageIndex: number) => {
    setSelectedModuleId(moduleId);
    setSelectedPageIndex(pageIndex);
    setSelectedPageId(null);
    setSelectedSpaceModuleId(null);
    setSelectedType('module');
    
    // Auto-expand the page containing this module
    setExpandedPages(prev => new Set([...Array.from(prev), pageIndex]));
  };

  const handlePageToggle = (pageIndex: number) => {
    setExpandedPages(prev => {
      const newSet = new Set(prev);
      if (newSet.has(pageIndex)) {
        newSet.delete(pageIndex);
      } else {
        newSet.add(pageIndex);
      }
      return newSet;
    });
  };

  const handleLandingPageSelect = () => {
    setSelectedType('landing');
    setSelectedPageId(null);
    setSelectedModuleId(null);
    setSelectedSpaceModuleId(null);
  };

  const handleExitPageSelect = () => {
    setSelectedType('exit');
    setSelectedPageId(null);
    setSelectedModuleId(null);
    setSelectedSpaceModuleId(null);
  };

  const handleSpaceModuleSelect = (moduleId: string) => {
    setSelectedSpaceModuleId(moduleId);
    setSelectedType('space_module');
    setSelectedPageId(null);
    setSelectedModuleId(null);
  };



  const handleUpdateLandingPage = (landingPage: LandingExitPage) => {
    setDeliberationData(prev => ({
      ...prev,
      landingPage,
    }));
    
    // Clear landing page validation errors when user makes changes
    if (validationErrors.landingPage) {
      setValidationErrors(prev => ({ 
        ...prev, 
        landingPage: undefined 
      }));
    }
  };

  const handleUpdateExitPage = (exitPage: LandingExitPage) => {
    setDeliberationData(prev => ({
      ...prev,
      exitPage,
    }));
    
    // Clear exit page validation errors when user makes changes
    if (validationErrors.exitPage) {
      setValidationErrors(prev => ({ 
        ...prev, 
        exitPage: undefined 
      }));
    }
  };

  const handleUpdateAccessControl = (accessControl: AccessControl) => {
    setDeliberationData(prev => ({
      ...prev,
      accessControl,
      // Also update space access control to match landing page access control
      space: prev.space ? {
        ...prev.space,
        accessControl: {
          ...accessControl,
          // Keep existing groups if they exist
          groups: accessControl.groups || []
        }
      } : prev.space
    }));
    
    // Clear access control validation errors when user makes changes
    if (validationErrors.accessControl) {
      setValidationErrors(prev => ({ 
        ...prev, 
        accessControl: undefined 
      }));
    }
  };

  const handleUpdateApiKeys = (apiKeys: Record<string, string>) => {
    setDeliberationData(prev => ({
      ...prev,
      apiKeys,
    }));
  };

  // Space module handlers
  const handleAddSpaceModule = () => {
    setEditingSpaceModule(undefined);
    setSpaceModuleEditorOpen(true);
  };

  const handleEditSpaceModule = (module: SpaceModule) => {
    setEditingSpaceModule(module);
    setSpaceModuleEditorOpen(true);
  };

  const handleSaveSpaceModule = (module: SpaceModule) => {
    setDeliberationData(prev => {
      const currentModules = prev.space?.modules || [];
      let newModules;
      
      if (editingSpaceModule) {
        // Update existing module - preserve the existing ID
        newModules = currentModules.map(m => m.id === module.id ? module : m);
      } else {
        // Add new module - ensure unique ID and proper order
        const newModule = { 
          ...module, 
          id: uuidv4(), // Generate fresh unique ID
          order: currentModules.length 
        };
        newModules = [...currentModules, newModule];
      }
      
      // Clean up any duplicate IDs by regenerating them
      const seenIds = new Set<string>();
      newModules = newModules.map((mod, index) => {
        if (seenIds.has(mod.id)) {
          // Duplicate ID found, generate a new one
          const newId = uuidv4();
          return { ...mod, id: newId, order: index };
        } else {
          seenIds.add(mod.id);
          return { ...mod, order: index };
        }
      });
      
      return {
        ...prev,
        space: {
          ...prev.space!,
          modules: newModules,
        }
      };
    });
  };

  const handleUpdateSpaceModule = (updatedModule: SpaceModule) => {
    setDeliberationData(prev => {
      const currentModules = prev.space?.modules || [];
      const newModules = currentModules.map(m => 
        m.id === updatedModule.id ? updatedModule : m
      );
      
      return {
        ...prev,
        space: {
          ...prev.space!,
          modules: newModules,
        }
      };
    });
  };

  const handleDeleteSpaceModule = (moduleId: string) => {
    setDeliberationData(prev => {
      const currentModules = prev.space?.modules || [];
      const newModules = currentModules
        .filter(m => m.id !== moduleId)
        .map((m, index) => ({ ...m, order: index })); // Reorder after deletion
      
      return {
        ...prev,
        space: {
          ...prev.space!,
          modules: newModules,
        }
      };
    });

    // Clear selection if the deleted module was selected
    if (selectedSpaceModuleId === moduleId) {
      setSelectedSpaceModuleId(null);
      setSelectedType(null);
    }
  };

  const handleToggleSpaceModuleEnabled = (moduleId: string, enabled: boolean) => {
    setDeliberationData(prev => {
      const currentModules = prev.space?.modules || [];
      const newModules = currentModules.map(m => 
        m.id === moduleId ? { ...m, enabled } : m
      );
      
      return {
        ...prev,
        space: {
          ...prev.space!,
          modules: newModules,
        }
      };
    });
  };

  // Page management
  const handleAddPage = () => {
    const newPageOrder = deliberationData.totalPages;
    const newPage: Page = {
      id: uuidv4(),
      title: `Page ${newPageOrder + 1}`,
      order: newPageOrder,
      modules: [],
      randomizeModules: false,
    };

    setDeliberationData(prev => ({
      ...prev,
      pages: [...prev.pages, newPage],
      totalPages: prev.totalPages + 1,
    }));
    
    // Automatically focus on the newly created page
    setSelectedPageIndex(newPageOrder);
    setSelectedModuleId(null); // Clear module selection when switching pages
    
    // Clear validation errors related to pages
    if (validationErrors.pages) {
      setValidationErrors(prev => ({ 
        ...prev, 
        pages: undefined 
      }));
    }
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

    setDeliberationData(prev => syncPageModules({
      ...prev,
      modules: adjustedModules,
      pages: updatedPages,
      totalPages: prev.totalPages - 1,
    }));

    // Update expanded pages state
    setExpandedPages(prev => {
      const newSet = new Set(Array.from(prev).map(idx => idx > pageIndex ? idx - 1 : idx).filter(idx => idx !== pageIndex));
      return newSet;
    });

    // Clear selections if the deleted page was selected
    if (selectedPageIndex === pageIndex) {
      setSelectedPageId(null);
      setSelectedType(null);
      setSelectedModuleId(null);
    }

    // Adjust selected page if necessary
    if (selectedPageIndex >= deliberationData.totalPages - 1) {
      setSelectedPageIndex(Math.max(0, selectedPageIndex - 1));
    }
  };

  const handlePageTitleChange = (pageId: string, newTitle: string) => {
    setDeliberationData(prev => ({
      ...prev,
      pages: prev.pages.map(p => 
        p.id === pageId ? { ...p, title: newTitle } : p
      ),
    }));
  };

  const handleUpdatePage = (updatedPage: Page) => {
    setDeliberationData(prev => {
      const oldPage = prev.pages.find(p => p.id === updatedPage.id);
      const oldOrder = oldPage?.order;
      const newOrder = updatedPage.order;
      
      console.log(`📄 Page order change: "${oldPage?.title}" from ${oldOrder} to ${newOrder}`);
      
      // Ensure newOrder is within valid bounds
      const clampedNewOrder = Math.max(0, Math.min(newOrder, prev.totalPages - 1));
      const finalUpdatedPage = { ...updatedPage, order: clampedNewOrder };
      
      let updatedPages = [...prev.pages];
      let updatedModules = [...prev.modules];
      
      // If the page order changed, handle the reordering
      if (oldOrder !== undefined && clampedNewOrder !== oldOrder) {
        // Find if there's already a page at the new order
        const conflictingPageIndex = updatedPages.findIndex(p => p.order === clampedNewOrder && p.id !== updatedPage.id);
        
        if (conflictingPageIndex >= 0) {
          // Swap orders: move the conflicting page to the old order
          updatedPages[conflictingPageIndex] = {
            ...updatedPages[conflictingPageIndex],
            order: oldOrder
          };
          
          // Update modules that were on the conflicting page
          updatedModules = updatedModules.map(module => {
            if (module.pageIndex === clampedNewOrder) {
              console.log(`🔄 Moving module "${module.title}" from page ${clampedNewOrder} to page ${oldOrder} (swap)`);
              return { ...module, pageIndex: oldOrder };
            } else if (module.pageIndex === oldOrder) {
              console.log(`🔄 Moving module "${module.title}" from page ${oldOrder} to page ${clampedNewOrder} (swap)`);
              return { ...module, pageIndex: clampedNewOrder };
            }
            return module;
          });
        } else {
          // No conflict, just shift other pages as needed
          updatedModules = updatedModules.map(module => {
            if (module.pageIndex === oldOrder) {
              // Move modules from old page order to new page order
              console.log(`🔄 Moving module "${module.title}" from page ${oldOrder} to page ${clampedNewOrder}`);
              return { ...module, pageIndex: clampedNewOrder };
            } else if (oldOrder < clampedNewOrder) {
              // Page moved forward: shift modules in between backward
              if (module.pageIndex > oldOrder && module.pageIndex <= clampedNewOrder) {
                console.log(`⬅️ Shifting module "${module.title}" from page ${module.pageIndex} to page ${module.pageIndex - 1}`);
                return { ...module, pageIndex: module.pageIndex - 1 };
              }
            } else {
              // Page moved backward: shift modules in between forward
              if (module.pageIndex >= clampedNewOrder && module.pageIndex < oldOrder) {
                console.log(`➡️ Shifting module "${module.title}" from page ${module.pageIndex} to page ${module.pageIndex + 1}`);
                return { ...module, pageIndex: module.pageIndex + 1 };
              }
            }
            return module;
          });
        }
      }
      
      // Update the target page
      const pageIndex = updatedPages.findIndex(p => p.id === updatedPage.id);
      if (pageIndex >= 0) {
        updatedPages[pageIndex] = finalUpdatedPage;
      }
      
      const result = syncPageModules({
        ...prev,
        pages: updatedPages,
        modules: updatedModules,
      });
      
      console.log('📊 Final page-module mapping after order change:');
      result.pages.forEach(page => {
        const moduleCount = result.modules.filter(m => m.pageIndex === page.order).length;
        console.log(`  Page ${page.order} ("${page.title}"): ${moduleCount} modules`);
      });
      
      return result;
    });
  };

  // Module management
  const handleAddModule = (module: Module) => {
    const newModule = {
      ...module,
      pageIndex: selectedPageIndex,
    };

    setDeliberationData(prev => syncPageModules({
      ...prev,
      modules: [...prev.modules, newModule],
    }));

    // Select the newly added module
    setSelectedModuleId(newModule.id);
    setSelectedType('module');
    setSelectedPageId(null);
    setModuleEditorOpen(false);
    
    // Auto-expand the page containing this module
    setExpandedPages(prev => new Set([...Array.from(prev), selectedPageIndex]));
    
    // Clear validation errors related to modules
    if (validationErrors.modules || validationErrors.pages) {
      setValidationErrors(prev => ({ 
        ...prev, 
        modules: undefined,
        pages: undefined 
      }));
    }
    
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
    
    // Clear module selection if the deleted module was selected
    if (selectedModuleId === moduleId) {
      setSelectedModuleId(null);
      setSelectedType(null);
    }
    
    setFeedback({
      open: true,
      message: 'Module deleted successfully',
      type: 'success',
    });
  };

  const handleUpdateModule = (updatedModule: Module) => {
    setDeliberationData(prev => syncPageModules({
      ...prev,
      modules: prev.modules.map(m => {
        // Only update the module that matches the currently selected module ID
        // This prevents accidentally updating other modules when IDs temporarily match during editing
        if (selectedModuleId && m.id === selectedModuleId) {
          return { ...m, ...updatedModule } as Module;
        }
        return m;
      }),
    }));

    // If the module ID changed, update the selectedModuleId
    if (selectedModuleId && selectedModuleId !== updatedModule.id) {
      setSelectedModuleId(updatedModule.id);
    }

    // Module update notification disabled
    // setFeedback({
    //   open: true,
    //   message: `Module "${updatedModule.title}" updated successfully`,
    //   type: 'success',
    // });
  };

  const handleUpdateModules = (updatedModules: Module[]) => {
    setDeliberationData(prev => syncPageModules({
      ...prev,
      modules: updatedModules,
    }));
  };

  const handleDuplicateModule = (moduleId: string) => {
    const originalModule = deliberationData.modules.find(m => m.id === moduleId);
    if (!originalModule) return;

    const duplicatedModule = {
      ...originalModule,
      id: uuidv4(),
      title: `${originalModule.title} (Copy)`,
    };

    setDeliberationData(prev => syncPageModules({
      ...prev,
      modules: [...prev.modules, duplicatedModule],
    }));

    // Select the duplicated module
    setSelectedModuleId(duplicatedModule.id);
    setSelectedType('module');
    setSelectedPageId(null);
    setSelectedPageIndex(duplicatedModule.pageIndex);
    
    // Auto-expand the page containing this module
    setExpandedPages(prev => new Set([...Array.from(prev), duplicatedModule.pageIndex]));
    
    setFeedback({
      open: true,
      message: `Module "${duplicatedModule.title}" duplicated successfully`,
      type: 'success',
    });
  };

  // Drag and drop - Unified handler for both pages and modules
  const handleDragEnd = (result: DropResult) => {
    const { source, destination } = result;
    
    if (!destination) return;

    const { droppableId: sourceDroppableId, index: sourceIndex } = source;
    const { droppableId: destinationDroppableId, index: destinationIndex } = destination;

    // Handle page reordering
    if (sourceDroppableId === 'pages' && destinationDroppableId === 'pages') {
      const updatedPages = Array.from(deliberationData.pages);
      const [movedPage] = updatedPages.splice(sourceIndex, 1);
      updatedPages.splice(destinationIndex, 0, movedPage);

      // Update page orders
      const reorderedPages = updatedPages.map((page, index) => ({
        ...page,
        order: index,
      }));

      // Update module page indices to match new page order
      const updatedModules = deliberationData.modules.map(module => {
        const oldPageIndex = module.pageIndex;
        // Find the page that was originally at this index
        const originalPage = deliberationData.pages.find(p => p.order === oldPageIndex);
        if (originalPage) {
          // Find where this page ended up after reordering
          const newPageIndex = reorderedPages.findIndex(p => p.id === originalPage.id);
          return { ...module, pageIndex: newPageIndex >= 0 ? newPageIndex : oldPageIndex };
        }
        return module;
      });

      setDeliberationData(prev => syncPageModules({
        ...prev,
        pages: reorderedPages,
        modules: updatedModules,
      }));
      return;
    }

    // Handle module movement (both within page and cross-page)
    if (sourceDroppableId.startsWith('modules-page-') && destinationDroppableId.startsWith('modules-page-')) {
      // Extract page indices from droppable IDs
      const sourcePageIndex = parseInt(sourceDroppableId.replace('modules-page-', ''));
      const destinationPageIndex = parseInt(destinationDroppableId.replace('modules-page-', ''));

      // Validate page indices
      if (isNaN(sourcePageIndex) || isNaN(destinationPageIndex)) {
        console.error('❌ Invalid page indices:', { sourcePageIndex, destinationPageIndex });
        return;
      }

      // Get all modules
      const allModules = [...deliberationData.modules];
      
      if (sourcePageIndex === destinationPageIndex) {
        // Same page reordering - simpler logic
        const pageModules = allModules.filter(m => m.pageIndex === sourcePageIndex);
        const otherModules = allModules.filter(m => m.pageIndex !== sourcePageIndex);
        
        // Reorder modules within the page
        const [movedModule] = pageModules.splice(sourceIndex, 1);
        pageModules.splice(destinationIndex, 0, movedModule);
        
        // Combine all modules back together
        const updatedModules = [...otherModules, ...pageModules];
        
        setDeliberationData(prev => syncPageModules({
          ...prev,
          modules: updatedModules,
        }));
      } else {
        // Cross-page movement
        const sourcePageModules = allModules.filter(m => m.pageIndex === sourcePageIndex);
        const movedModule = sourcePageModules[sourceIndex];
        
        if (!movedModule) {
          console.error('❌ No module found at source index:', sourceIndex, 'in page:', sourcePageIndex);
          return;
        }

        // Remove the moved module from all modules
        const modulesWithoutMoved = allModules.filter(m => m.id !== movedModule.id);
        
        // Update the moved module's page index
        const updatedMovedModule = {
          ...movedModule,
          pageIndex: destinationPageIndex
        };

        // Get destination page modules (excluding the moved module)
        const destinationPageModules = modulesWithoutMoved.filter(m => m.pageIndex === destinationPageIndex);
        
        // Insert the moved module at the correct position
        destinationPageModules.splice(destinationIndex, 0, updatedMovedModule);
        
        // Combine all modules: other pages + updated destination page
        const otherPagesModules = modulesWithoutMoved.filter(m => m.pageIndex !== destinationPageIndex);
        const updatedModules = [...otherPagesModules, ...destinationPageModules];

        setDeliberationData(prev => syncPageModules({
          ...prev,
          modules: updatedModules,
        }));

        // Expand the destination page and select the module
        setExpandedPages(prev => new Set([...Array.from(prev), destinationPageIndex]));
        setSelectedModuleId(movedModule.id);
        setSelectedPageIndex(destinationPageIndex);
        setSelectedType('module');
        setSelectedPageId(null);
        setSelectedSpaceModuleId(null);
      }
    }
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
  const handleSave = async () => {
    // Clear any existing validation errors
    clearValidationErrors();
    
    // Run validation
    if (!validateDeliberationData()) {
      const errorMessage = getValidationErrorMessage();
      setFeedback({
        open: true,
        message: errorMessage || 'Please fix the validation errors before saving.',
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

    try {
      // Update the original data to match current data (clears unsaved changes)
      setOriginalData({ ...deliberationData });
      await onSave(deliberationData);
      
      // Show success message
      setFeedback({
        open: true,
        message: isEditMode ? 'Deliberation updated successfully!' : 'Deliberation created successfully!',
        type: 'success',
      });
    } catch (error) {
      // Error is already handled by the parent component
      // Just reset the original data since save failed
      // (this will re-enable the unsaved changes indicator)
    }
  };

  return (
    <Box sx={{ 
      height: 'calc(100vh - 64px - 48px)', // Account for Layout toolbar (64px) and container padding (48px)
      display: 'flex', 
      flexDirection: 'column' 
    }}>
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
          flexShrink: 0,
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
            Go Back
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
      <Box sx={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Left Sidebar - Configuration Tabs */}
        <Paper
          elevation={1}
          sx={{
            width: 350,
            minWidth: 300,
            height: '100%', // Use full height of parent container
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 0,
            borderRight: `1px solid ${theme.palette.divider}`,
            overflow: 'hidden', // Prevent outer scrolling
          }}
        >
          {/* Tab Header */}
          <Box sx={{ 
            borderBottom: `1px solid ${theme.palette.divider}`,
            flexShrink: 0 // Don't shrink this section
          }}>
            <Tabs 
              value={leftPanelTab} 
              onChange={(event, newValue) => setLeftPanelTab(newValue)}
              variant="fullWidth"
              sx={{ 
                '& .MuiTabs-indicator': {
                  height: 2,
                },
                '& .MuiTab-root': {
                  minHeight: 48,
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }
              }}
            >
              <Tab 
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <span>Basic</span>
                    {(validationErrors.title || validationErrors.description || validationErrors.landingPage || validationErrors.exitPage || validationErrors.accessControl) && (
                      <Box sx={{ 
                        width: 8, 
                        height: 8, 
                        borderRadius: '50%', 
                        bgcolor: theme.palette.error.main,
                        flexShrink: 0
                      }} />
                    )}
                  </Box>
                }
                value="basic" 
                icon={<SettingsIcon />}
                iconPosition="start"
                sx={{ textTransform: 'none' }}
              />
              <Tab 
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <span>Pages & Modules</span>
                    {(validationErrors.pages || validationErrors.modules) && (
                      <Box sx={{ 
                        width: 8, 
                        height: 8, 
                        borderRadius: '50%', 
                        bgcolor: theme.palette.error.main,
                        flexShrink: 0
                      }} />
                    )}
                  </Box>
                }
                value="pages-modules" 
                icon={<PageIcon />}
                iconPosition="start"
                sx={{ textTransform: 'none' }}
              />
              <Tab 
                label="Space"
                value="space" 
                icon={<AssessmentIcon />}
                iconPosition="start"
                sx={{ textTransform: 'none' }}
              />
            </Tabs>
          </Box>

          {/* Tab Content Area - Flexible but constrained */}
          <Box sx={{ 
            flex: 1,
            overflow: 'auto',
            minHeight: 0
          }}>
            {/* Basic Settings Tab */}
            {leftPanelTab === 'basic' && (
              <Box sx={{ p: 2 }}>
                <Stack spacing={3}>
                  <TextFieldWithPopupEditor
                    fullWidth
                    label="Title"
                    value={deliberationData.title}
                    onChange={(e) => {
                      setDeliberationData(prev => ({ ...prev, title: e.target.value }));
                      // Clear title validation error when user starts typing
                      if (validationErrors.title) {
                        setValidationErrors(prev => ({ ...prev, title: undefined }));
                      }
                    }}
                    size="small"
                    error={!!validationErrors.title}
                    helperText={validationErrors.title}
                    required
                  />
                  
                  <TextFieldWithPopupEditor
                    fullWidth
                    label="Description"
                    value={deliberationData.description}
                    onChange={(e) => {
                      setDeliberationData(prev => ({ ...prev, description: e.target.value }));
                      // Clear description validation error when user starts typing
                      if (validationErrors.description) {
                        setValidationErrors(prev => ({ ...prev, description: undefined }));
                      }
                    }}
                    multiline
                    rows={3}
                    size="small"
                    error={!!validationErrors.description}
                    helperText={validationErrors.description}
                    placeholder="Optional description of the deliberation"
                  />

                  <Divider sx={{ my: 2 }} />

                  {/* Landing & Exit Pages Section */}
                  <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
                    Landing & Exit Pages
                  </Typography>
                  
                  {/* Validation Error Display */}
                  {(validationErrors.landingPage || validationErrors.exitPage || validationErrors.accessControl) && (
                    <Box sx={{ 
                      mb: 2, 
                      p: 1.5, 
                      bgcolor: alpha(theme.palette.error.main, 0.1),
                      borderRadius: 1,
                      border: `1px solid ${alpha(theme.palette.error.main, 0.3)}`
                    }}>
                      <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>
                        Validation Issues:
                      </Typography>
                      {validationErrors.accessControl && (
                        <Typography variant="body2" color="error" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
                          • {validationErrors.accessControl}
                        </Typography>
                      )}
                      {validationErrors.landingPage && (
                        <Typography variant="body2" color="error" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
                          • Landing page: {validationErrors.landingPage.title || validationErrors.landingPage.content}
                        </Typography>
                      )}
                      {validationErrors.exitPage && (
                        <Typography variant="body2" color="error" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
                          • Exit page: {validationErrors.exitPage.title || validationErrors.exitPage.content || validationErrors.exitPage.urlArgs}
                        </Typography>
                      )}
                    </Box>
                  )}
                  
                  <Stack spacing={2}>
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2,
                        cursor: 'pointer',
                        border: selectedType === 'landing' ? `2px solid ${theme.palette.primary.main}` : 
                               validationErrors.landingPage ? `2px solid ${theme.palette.error.main}` : '1px solid',
                        borderColor: selectedType === 'landing' ? theme.palette.primary.main : 
                                    validationErrors.landingPage ? theme.palette.error.main : theme.palette.divider,
                        '&:hover': {
                          borderColor: theme.palette.primary.main,
                          bgcolor: alpha(theme.palette.primary.main, 0.04),
                        },
                      }}
                      onClick={handleLandingPageSelect}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <HomeIcon color="primary" />
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                          Landing Page
                        </Typography>
                        <Chip 
                          label={deliberationData.landingPage.enabled ? 'Enabled' : 'Disabled'}
                          size="small"
                          color={deliberationData.landingPage.enabled ? 'success' : 'default'}
                          variant="outlined"
                        />
                        {validationErrors.landingPage && (
                          <Box sx={{ 
                            width: 8, 
                            height: 8, 
                            borderRadius: '50%', 
                            bgcolor: theme.palette.error.main,
                            flexShrink: 0
                          }} />
                        )}
                      </Box>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {deliberationData.landingPage.title}
                      </Typography>
                      {validationErrors.landingPage && (
                        <Typography variant="body2" color="error" sx={{ mt: 1, fontSize: '0.75rem' }}>
                          {validationErrors.landingPage.title || validationErrors.landingPage.content}
                        </Typography>
                      )}
                    </Paper>

                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2,
                        cursor: 'pointer',
                        border: selectedType === 'exit' ? `2px solid ${theme.palette.secondary.main}` : 
                               validationErrors.exitPage ? `2px solid ${theme.palette.error.main}` : '1px solid',
                        borderColor: selectedType === 'exit' ? theme.palette.secondary.main : 
                                    validationErrors.exitPage ? theme.palette.error.main : theme.palette.divider,
                        '&:hover': {
                          borderColor: theme.palette.secondary.main,
                          bgcolor: alpha(theme.palette.secondary.main, 0.04),
                        },
                      }}
                      onClick={handleExitPageSelect}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <ExitToAppIcon color="secondary" />
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                          Exit Page
                        </Typography>
                        <Chip 
                          label={deliberationData.exitPage.enabled ? 'Enabled' : 'Disabled'}
                          size="small"
                          color={deliberationData.exitPage.enabled ? 'success' : 'default'}
                          variant="outlined"
                        />
                        {validationErrors.exitPage && (
                          <Box sx={{ 
                            width: 8, 
                            height: 8, 
                            borderRadius: '50%', 
                            bgcolor: theme.palette.error.main,
                            flexShrink: 0
                          }} />
                        )}
                      </Box>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {deliberationData.exitPage.title}
                      </Typography>
                      {validationErrors.exitPage && (
                        <Typography variant="body2" color="error" sx={{ mt: 1, fontSize: '0.75rem' }}>
                          {validationErrors.exitPage.title || validationErrors.exitPage.content}
                        </Typography>
                      )}
                    </Paper>
                  </Stack>

                  <Divider sx={{ my: 2 }} />

                  {/* API Key Management Section */}
                  <ApiKeyManager
                    apiKeys={deliberationData.apiKeys || {}}
                    onUpdateApiKeys={handleUpdateApiKeys}
                    expanded={apiKeysSectionExpanded}
                    onToggleExpanded={() => setApiKeysSectionExpanded(!apiKeysSectionExpanded)}
                    modules={deliberationData.modules}
                    onUpdateModules={handleUpdateModules}
                  />

                  <Divider sx={{ my: 2 }} />

                  {/* Review Page Configuration */}
                  <FormControlLabel
                    control={
                      <Switch
                        checked={deliberationData.showReview ?? true}
                        onChange={(e) => {
                          setDeliberationData(prev => ({ 
                            ...prev, 
                            showReview: e.target.checked 
                          }));
                        }}
                      />
                    }
                    label="Show review page"
                    sx={{ mt: 1 }}
                  />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2, fontSize: '0.875rem' }}>
                    When enabled, participants will see a review page with their responses before final submission. When disabled, participants will see a completion message instead.
                  </Typography>
                </Stack>
              </Box>
            )}

            {/* Space Tab */}
            {leftPanelTab === 'space' && (
              <Box sx={{ p: 2 }}>
                <Stack spacing={3}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={deliberationData.space?.enabled || false}
                        onChange={(e) => {
                          setDeliberationData(prev => ({
                            ...prev,
                            space: {
                              ...prev.space,
                              enabled: e.target.checked,
                              title: prev.space?.title || 'Deliberation Space',
                              description: prev.space?.description || 'Live status and insights from the deliberation',
                              modules: prev.space?.modules || [],
                              accessControl: prev.space?.accessControl || defaultAccessControl,
                            }
                          }));
                        }}
                      />
                    }
                    label="Enable Space"
                    sx={{ mb: 2 }}
                  />
                  
                  {deliberationData.space?.enabled && (
                    <>
                      <TextFieldWithPopupEditor
                        fullWidth
                        label="Space Title"
                        value={deliberationData.space?.title || ''}
                        onChange={(e) => {
                          setDeliberationData(prev => ({
                            ...prev,
                            space: {
                              ...prev.space!,
                              title: e.target.value,
                            }
                          }));
                        }}
                        size="small"
                        required
                      />
                      
                      <TextFieldWithPopupEditor
                        fullWidth
                        label="Space Description"
                        value={deliberationData.space?.description || ''}
                        onChange={(e) => {
                          setDeliberationData(prev => ({
                            ...prev,
                            space: {
                              ...prev.space!,
                              description: e.target.value,
                            }
                          }));
                        }}
                        multiline
                        rows={3}
                        size="small"
                        placeholder="Describe what this space shows"
                      />
                      
                      <Divider />
                      
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 600 }}>
                          Space Modules
                        </Typography>
                        <Button
                          startIcon={<AddIcon />}
                          onClick={handleAddSpaceModule}
                          variant="outlined"
                          size="small"
                        >
                          Add Module
                        </Button>
                      </Box>
                      
                      <Stack spacing={2}>
                        {deliberationData.space.modules.length === 0 ? (
                          <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                            <Typography color="text.secondary">
                              No space modules configured. Click "Add Module" to get started.
                            </Typography>
                          </Paper>
                        ) : (
                          deliberationData.space.modules
                            .sort((a, b) => a.order - b.order)
                            .map((module) => (
                              <Paper 
                                key={module.id} 
                                variant="outlined" 
                                sx={{ 
                                  p: 2, 
                                  cursor: 'pointer',
                                  border: selectedSpaceModuleId === module.id 
                                    ? `2px solid ${theme.palette.primary.main}` 
                                    : `1px solid ${theme.palette.divider}`,
                                  transition: 'all 0.2s ease',
                                  '&:hover': {
                                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                                    borderColor: theme.palette.primary.main
                                  }
                                }}
                                onClick={() => handleSpaceModuleSelect(module.id)}
                              >
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
                                      {module.title}
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                      <Chip 
                                        label={module.type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                        size="small"
                                        variant="outlined"
                                        color="primary"
                                      />
                                      <Chip 
                                        label={module.enabled ? 'Enabled' : 'Disabled'}
                                        size="small"
                                        variant="outlined"
                                        color={module.enabled ? 'success' : 'default'}
                                      />
                                    </Box>
                                  </Box>
                                </Box>
                              </Paper>
                            ))
                        )}
                      </Stack>
                      
                      <Divider />
                      
                      <Box sx={{ mt: 2 }}>
                        <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
                        Space Access Control
                      </Typography>
                      
                        <Alert 
                          severity="info" 
                          sx={{ mb: 2 }}
                          icon={<InfoIcon />}
                        >
                          <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                            Space access control is automatically set to match your landing page access control.
                          </Typography>
                          <Typography variant="body2">
                            To change space access, modify the access control settings in the Landing Page configuration.
                          </Typography>
                        </Alert>
                        
                        <Box sx={{ 
                          p: 2, 
                          bgcolor: alpha(theme.palette.primary.main, 0.04),
                          borderRadius: 1,
                          border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`
                        }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                            {deliberationData.accessControl.type === 'public' && (
                              <>
                                <PublicIcon color="primary" fontSize="small" />
                                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                  Public Access
                                </Typography>
                              </>
                            )}
                            {deliberationData.accessControl.type === 'group_code' && (
                              <>
                                <GroupIcon color="primary" fontSize="small" />
                                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                  Group Code Access
                                </Typography>
                              </>
                            )}
                            {deliberationData.accessControl.type === 'individual_participation_code' && (
                              <>
                                <PersonIcon color="primary" fontSize="small" />
                                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                  Individual Participation Code
                                </Typography>
                              </>
                            )}
                          </Box>
                          
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                            {deliberationData.accessControl.type === 'public' && 
                              'Anyone with the space link can view the live deliberation status and insights.'
                            }
                            {deliberationData.accessControl.type === 'group_code' && 
                              'Only users with valid group codes can view the space. Share the codes below with your groups.'
                            }
                            {deliberationData.accessControl.type === 'individual_participation_code' && 
                              'Only users with valid individual participation codes can view the space.'
                            }
                          </Typography>
                          
                          {deliberationData.accessControl.type === 'group_code' && deliberationData.accessControl.groups.length > 0 && (
                            <Box sx={{ mt: 2 }}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                                Group Access Codes:
                              </Typography>
                              <Stack spacing={1}>
                                {deliberationData.accessControl.groups.map((group) => (
                                  <Box 
                                    key={group.id}
                                    sx={{ 
                                      display: 'flex', 
                                      justifyContent: 'space-between', 
                                      alignItems: 'center',
                                      p: 1,
                                      bgcolor: 'background.paper',
                                      borderRadius: 1,
                                      border: `1px solid ${theme.palette.divider}`
                                    }}
                                  >
                                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                      {group.name}
                                    </Typography>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                      <Typography 
                                        variant="body2" 
                                        sx={{ 
                                          fontFamily: 'monospace',
                                          bgcolor: 'grey.100',
                                          px: 1,
                                          py: 0.5,
                                          borderRadius: 0.5,
                                          fontSize: '0.875rem'
                                        }}
                                      >
                                        {group.code}
                                      </Typography>
                                      <Tooltip title="Copy code">
                                        <IconButton 
                                          size="small"
                                          onClick={() => navigator.clipboard.writeText(group.code)}
                                        >
                                          <ContentCopyIcon fontSize="small" />
                                        </IconButton>
                                      </Tooltip>
                                    </Box>
                                  </Box>
                                ))}
                              </Stack>
                              <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                                Share these codes with the corresponding groups to allow them to access the space.
                              </Typography>
                            </Box>
                          )}
                          
                          {deliberationData.accessControl.type === 'group_code' && deliberationData.accessControl.groups.length === 0 && (
                            <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                              No groups configured. Configure groups in the Landing Page settings to enable group access.
                      </Typography>
                          )}
                        </Box>
                      </Box>
                    </>
                  )}
                </Stack>
              </Box>
            )}

            {/* Pages & Modules Tab */}
            {leftPanelTab === 'pages-modules' && (
              <Box>
                <Box sx={{ p: 2, pb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      Pages & Modules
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
                  {/* Validation Error Display */}
                  {(validationErrors.pages || validationErrors.modules) && (
                    <Box sx={{ 
                      mb: 2, 
                      p: 1.5, 
                      bgcolor: alpha(theme.palette.error.main, 0.1),
                      borderRadius: 1,
                      border: `1px solid ${alpha(theme.palette.error.main, 0.3)}`
                    }}>
                      <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>
                        Validation Issues:
                      </Typography>
                      {validationErrors.pages && (
                        <Typography variant="body2" color="error" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
                          • {validationErrors.pages}
                        </Typography>
                      )}
                      {validationErrors.modules && (
                        <Typography variant="body2" color="error" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
                          • {validationErrors.modules}
                        </Typography>
                      )}
                    </Box>
                  )}
                </Box>

                {/* Pages and Modules Tree */}
                
                <DragDropContext onDragEnd={handleDragEnd}>
                  <List dense sx={{ py: 0 }}>
                    {/* Pages List */}
                    <Droppable droppableId="pages">
                      {(provided) => (
                        <div
                          {...provided.droppableProps}
                          ref={provided.innerRef}
                        >
                          {deliberationData.pages
                            .sort((a, b) => a.order - b.order)
                            .map((page, index) => (
                              <React.Fragment key={page.id}>
                                {/* Page Row */}
                                <Draggable draggableId={`page-${page.id}`} index={index}>
                                  {(provided, snapshot) => (
                                    <ListItem
                                      ref={provided.innerRef}
                                      {...provided.draggableProps}
                                      selected={selectedPageId === page.id && selectedType === 'page'}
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
                                      <ListItemIcon 
                                        sx={{ minWidth: 32, cursor: 'pointer' }}
                                        onClick={() => handlePageToggle(page.order)}
                                      >
                                        <ExpandMoreIcon 
                                          fontSize="small" 
                                          sx={{ 
                                            transform: expandedPages.has(page.order) ? 'rotate(0deg)' : 'rotate(-90deg)',
                                            transition: 'transform 0.2s ease'
                                          }}
                                        />
                                      </ListItemIcon>
                                      <ListItemIcon sx={{ minWidth: 32 }}>
                                        <PageIcon color={selectedPageId === page.id && selectedType === 'page' ? 'primary' : 'inherit'} />
                                      </ListItemIcon>
                                      <ListItemText
                                        primary={page.title}
                                        secondary={`${deliberationData.modules.filter(m => m.pageIndex === page.order).length} modules`}
                                        onClick={() => handlePageSelect(page.id, page.order)}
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
                                
                                {/* Modules under this page - rendered immediately after page */}
                                {expandedPages.has(page.order) && (
                                  <Box sx={{ ml: 4, mb: 1 }}>
                                    <Droppable droppableId={`modules-page-${page.order}`}>
                                      {(provided, snapshot) => {
                                        const pageModules = deliberationData.modules.filter(m => m.pageIndex === page.order);
                                        const isEmpty = pageModules.length === 0;
                                        
                                        return (
                                          <Box
                                            {...provided.droppableProps}
                                            ref={provided.innerRef}
                                            sx={{
                                              minHeight: isEmpty ? 60 : 'auto',
                                              backgroundColor: snapshot.isDraggingOver 
                                                ? alpha(theme.palette.secondary.main, 0.08)
                                                : 'transparent',
                                              border: snapshot.isDraggingOver 
                                                ? `2px dashed ${theme.palette.secondary.main}`
                                                : isEmpty 
                                                  ? `1px dashed ${theme.palette.divider}`
                                                  : 'none',
                                              borderRadius: 1,
                                              transition: 'all 0.2s ease',
                                              position: 'relative',
                                            }}
                                          >
                                            {isEmpty && (
                                              <Box
                                                sx={{
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  height: 60,
                                                  color: 'text.secondary',
                                                  fontSize: '0.875rem',
                                                }}
                                              >
                                                {snapshot.isDraggingOver 
                                                  ? 'Drop module here' 
                                                  : 'No modules - drag modules here'
                                                }
                                              </Box>
                                            )}
                                            
                                            {pageModules.map((module, moduleIndex) => (
                                              <Draggable key={module.id} draggableId={module.id} index={moduleIndex}>
                                                {(provided, snapshot) => (
                                                  <ListItem
                                                    ref={provided.innerRef}
                                                    {...provided.draggableProps}
                                                    selected={selectedModuleId === module.id && selectedType === 'module'}
                                                    onClick={() => handleModuleSelect(module.id, page.order)}
                                                    sx={{
                                                      cursor: 'pointer',
                                                      backgroundColor: snapshot.isDragging ? alpha(theme.palette.secondary.main, 0.1) : 'inherit',
                                                      '&.Mui-selected': {
                                                        backgroundColor: alpha(theme.palette.secondary.main, 0.1),
                                                        '&:hover': {
                                                          backgroundColor: alpha(theme.palette.secondary.main, 0.15),
                                                        },
                                                      },
                                                      pl: 2,
                                                      pr: 10, // Add padding to prevent overlap with buttons
                                                      alignItems: 'flex-start', // Align to top for multi-line text
                                                    }}
                                                  >
                                                    <ListItemIcon
                                                      {...provided.dragHandleProps}
                                                      sx={{ minWidth: 32, mt: 0.5 }}
                                                    >
                                                      <DragIcon fontSize="small" />
                                                    </ListItemIcon>
                                                    <ListItemIcon sx={{ minWidth: 32, mt: 0.5 }}>
                                                      <ModuleIcon color={selectedModuleId === module.id && selectedType === 'module' ? 'secondary' : 'inherit'} />
                                                    </ListItemIcon>
                                                    <ListItemText
                                                      primary={
                                                        <Typography 
                                                          variant="subtitle2" 
                                                          sx={{ 
                                                            wordWrap: 'break-word',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            display: '-webkit-box',
                                                            WebkitLineClamp: 2,
                                                            WebkitBoxOrient: 'vertical',
                                                            lineHeight: 1.2,
                                                            mb: 0.5
                                                          }}
                                                        >
                                                          {module.title}
                                                        </Typography>
                                                      }
                                                      secondary={
                                                        <Typography 
                                                          variant="caption" 
                                                          color="text.secondary"
                                                          sx={{ 
                                                            textTransform: 'capitalize',
                                                            display: 'block',
                                                            mt: 0.5
                                                          }}
                                                        >
                                                          {module.type.replace('_', ' ')}
                                                        </Typography>
                                                      }
                                                    />
                                                    <ListItemSecondaryAction>
                                                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                                                        <IconButton
                                                          size="small"
                                                          onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDuplicateModule(module.id);
                                                          }}
                                                          title="Duplicate module"
                                                        >
                                                          <CopyIcon fontSize="small" />
                                                        </IconButton>
                                                        <IconButton
                                                          size="small"
                                                          onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteModule(module.id);
                                                          }}
                                                          title="Delete module"
                                                        >
                                                          <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                      </Box>
                                                    </ListItemSecondaryAction>
                                                  </ListItem>
                                                )}
                                              </Draggable>
                                            ))}
                                            {provided.placeholder}
                                          </Box>
                                        );
                                      }}
                                    </Droppable>
                                    
                                    {/* Add Module Button for this page */}
                                    <Box sx={{ p: 2, textAlign: 'center' }}>
                                      <Button
                                        size="small"
                                        startIcon={<AddIcon />}
                                        onClick={() => {
                                          setSelectedPageIndex(page.order);
                                          setModuleEditorOpen(true);
                                        }}
                                        variant="outlined"
                                        sx={{ borderStyle: 'dashed' }}
                                      >
                                        Add Module to {page.title}
                                      </Button>
                                    </Box>
                                  </Box>
                                )}
                              </React.Fragment>
                            ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </List>
                </DragDropContext>
              </Box>
            )}
          </Box>
        </Paper>

        {/* Middle Column - Preview Area */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: `1px solid ${theme.palette.divider}` }}>
            <Box sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {leftPanelTab === 'space' ? 'Space Preview' :
                 selectedType === 'landing' ? 'Landing Page Preview' : 
                 selectedType === 'exit' ? 'Exit Page Preview' : 
                 `Preview - Page ${selectedPageIndex + 1}`}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {leftPanelTab === 'space' ? 'How the space will look to visitors' :
                 selectedType === 'landing' ? 'What participants see before starting' :
                 selectedType === 'exit' ? 'What participants see after completing' :
                 deliberationData.pages.find(p => p.order === selectedPageIndex)?.title}
              </Typography>
            </Box>

            <Box ref={previewContainerRef} sx={{ flex: 1, overflow: 'auto', p: 2 }}>
              {/* Space Preview */}
              {leftPanelTab === 'space' && (
                <SpacePreview
                  spaceConfig={deliberationData.space || {
                    enabled: false,
                    title: 'Deliberation Space',
                    description: 'Live status and insights from the deliberation',
                    modules: [],
                    accessControl: { type: 'public', groups: [] }
                  }}
                  deliberationModules={deliberationData.modules}
                  deliberationTitle={deliberationData.title}
                  deliberationStatus="active"
                />
              )}

              {/* Landing Page Preview */}
              {leftPanelTab !== 'space' && selectedType === 'landing' && (
                <Container maxWidth="md" sx={{ py: 8 }}>
                  <Card elevation={3} sx={{ borderRadius: 3 }}>
                    <CardContent sx={{ p: 4, textAlign: 'center' }}>
                      {deliberationData.landingPage.enabled ? (
                        <>
                          <Typography variant="h4" gutterBottom color="primary">
                            {deliberationData.landingPage.title}
                          </Typography>
                          <Typography 
                            variant="body1" 
                            sx={{ 
                              mb: 4, 
                              maxWidth: 800, 
                              mx: 'auto',
                              whiteSpace: 'pre-wrap',
                              '& *': { maxWidth: '100%' }
                            }}
                            dangerouslySetInnerHTML={{ __html: deliberationData.landingPage.content }}
                          />
                          
                          {/* Access Control Preview */}
                          {((deliberationData.accessControl.type === 'group_code' && deliberationData.accessControl.groups.length > 0) || 
                            deliberationData.accessControl.type === 'individual_participation_code') && (
                            <Box sx={{ mb: 4, maxWidth: 400, mx: 'auto' }}>
                              <Typography variant="h6" gutterBottom>
                                Enter Participation Code
                              </Typography>
                              <Typography variant="body2" color="text.secondary" gutterBottom>
                                {deliberationData.accessControl.type === 'group_code' 
                                  ? 'Enter the code for your assigned group'
                                  : 'Enter your individual participation code'
                                }
                              </Typography>
                              <TextField
                                fullWidth
                                label="Participation Code"
                                value=""
                                placeholder={deliberationData.accessControl.type === 'group_code' ? 'e.g., Alpha1234' : 'e.g., PART-1234-ABCD'}
                                disabled
                                sx={{ mb: 2 }}
                                InputProps={{
                                  style: { fontFamily: 'monospace' }
                                }}
                                helperText="Enter the code provided by the organizer"
                              />
                            </Box>
                          )}
                          
                          <Button variant="contained" size="large" disabled sx={{ mt: 2 }}>
                            {((deliberationData.accessControl.type === 'group_code' && deliberationData.accessControl.groups.length > 0) || 
                              deliberationData.accessControl.type === 'individual_participation_code')
                              ? 'Verify Code & Start' 
                              : 'Start'
                            }
                          </Button>
                        </>
                      ) : (
                        <Alert severity="info">
                          Landing page is disabled. Participants will go directly to the first page.
                        </Alert>
                      )}
                    </CardContent>
                  </Card>
                </Container>
              )}

              {/* Exit Page Preview */}
              {leftPanelTab !== 'space' && selectedType === 'exit' && (
                <Container maxWidth="md" sx={{ py: 8 }}>
                  <Card elevation={3} sx={{ borderRadius: 3 }}>
                    <CardContent sx={{ p: 4, textAlign: 'center' }}>
                      {deliberationData.exitPage.enabled ? (
                        <>
                          <Typography variant="h4" gutterBottom color="success.main">
                            {deliberationData.exitPage.title}
                          </Typography>
                          <Typography 
                            variant="body1" 
                            sx={{ 
                              mb: 4, 
                              maxWidth: 800, 
                              mx: 'auto',
                              whiteSpace: 'pre-wrap',
                              '& *': { maxWidth: '100%' }
                            }}
                            dangerouslySetInnerHTML={{ __html: deliberationData.exitPage.content }}
                          />
                          {deliberationData.exitPage.buttonEnabled && deliberationData.exitPage.buttonText && (
                            <Button variant="contained" size="large" disabled sx={{ mt: 2 }}>
                              {deliberationData.exitPage.buttonText}
                            </Button>
                          )}
                        </>
                      ) : (
                        <Alert severity="info">
                          Exit page is disabled. Participants will see a default thank you message.
                        </Alert>
                      )}
                    </CardContent>
                  </Card>
                </Container>
              )}

              {/* Regular Page Preview */}
              {leftPanelTab !== 'space' && (selectedType === 'page' || selectedType === 'module' || selectedType === null) && (
                <>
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
                      {getVisibleCurrentPageModules().map((module) => (
                        <Box 
                          key={module.id}
                          ref={(el: HTMLDivElement | null) => {
                            if (el) {
                              moduleRefs.current[module.id] = el;
                            } else {
                              delete moduleRefs.current[module.id];
                            }
                          }}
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
                            isDisabled={moduleDisabledState[module.id] === true}
                            value={previewModuleValues[module.id]?.value || getDefaultValueForModule(module)}
                            onChange={(value) => handlePreviewValueChange(module.id, value)}
                            moduleValues={getCompleteModuleValues()}
                            moduleReferences={getCompleteModuleValues()}
                            existingModules={deliberationData.modules}
                            showDebug={false}
                            apiKeys={deliberationData.apiKeys || {}}
                          />
                        </Box>
                      ))}
                    </Stack>
                  )}
                </>
              )}
            </Box>
          </Box>

        {/* Right Column - Page/Module Configuration */}
        <Paper
          elevation={1}
          sx={{
            width: 400,
            minWidth: 350,
            height: '100%', // Use full height of parent container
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
              {selectedType === 'page' ? 'Configure Page' : 
               selectedType === 'module' ? 'Configure Module' :
               selectedType === 'landing' ? 'Configure Landing Page' :
               selectedType === 'exit' ? 'Configure Exit Page' :
               selectedType === 'space_module' ? 'Configure Space Module' :
               'Configuration'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {selectedType === 'page' && getSelectedPage()
                ? getSelectedPage()?.title
                : selectedType === 'module' && getSelectedModule()
                ? getSelectedModule()?.title
                : selectedType === 'space_module' && getSelectedSpaceModule()
                ? getSelectedSpaceModule()?.title
                : selectedType === 'landing' 
                ? 'Page shown before deliberation starts'
                : selectedType === 'exit'
                ? 'Page shown after deliberation completes'
                : 'No item selected'
              }
            </Typography>
          </Box>
          <Box sx={{ 
            flex: 1, 
            overflow: 'auto',
            minHeight: 0
          }}>
            {selectedType === 'page' && getSelectedPage() ? (
              <PageConfigPanel
                page={getSelectedPage()!}
                onUpdate={handleUpdatePage}
                existingPages={deliberationData.pages}
                moduleCount={deliberationData.modules.filter(m => m.pageIndex === selectedPageIndex).length}
              />
            ) : selectedType === 'module' && getSelectedModule() ? (
              <ModuleConfigPanel
                module={getSelectedModule()!}
                onUpdate={handleUpdateModule}
                existingModules={deliberationData.modules}
                pageIndex={selectedPageIndex}
                apiKeys={deliberationData.apiKeys || {}}
              />
            ) : selectedType === 'space_module' && getSelectedSpaceModule() ? (
              <SpaceModuleConfigPanel
                module={getSelectedSpaceModule()!}
                onUpdate={handleUpdateSpaceModule}
                onDelete={handleDeleteSpaceModule}
                existingModules={deliberationData.modules}
                apiKeys={deliberationData.apiKeys || {}}
              />
            ) : (selectedType === 'landing' || selectedType === 'exit') ? (
              <LandingExitConfigPanel
                landingPage={deliberationData.landingPage}
                exitPage={deliberationData.exitPage}
                accessControl={deliberationData.accessControl}
                onUpdateLanding={handleUpdateLandingPage}
                onUpdateExit={handleUpdateExitPage}
                onUpdateAccessControl={handleUpdateAccessControl}
                selectedPageType={selectedType}
                modules={deliberationData.modules}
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
                  Select a page or module from the left panel to configure its settings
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
        apiKeys={deliberationData.apiKeys || {}}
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

      {/* Space Module Editor Dialog */}
      <SpaceModuleEditor
        open={spaceModuleEditorOpen}
        onClose={() => {
          setSpaceModuleEditorOpen(false);
          setEditingSpaceModule(undefined);
        }}
        onSave={handleSaveSpaceModule}
        module={editingSpaceModule}
        existingModules={deliberationData.modules}
        isEditMode={!!editingSpaceModule}
      />
    </Box>
  );
};

export default DeliberationEditor; 