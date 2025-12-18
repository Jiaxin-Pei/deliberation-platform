import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  Alert,
  Stepper,
  Step,
  StepLabel,
  Container,
  Snackbar,
  Divider,
  Card,
  CardContent,
  LinearProgress,
  TextField,
  useTheme,
  alpha,
  Tooltip,
} from '@mui/material';
import axios from 'axios';
import ModuleFactory from '../components/modules/ModuleFactory';
import { Module, PageDisplayMode } from '../types/modules';
import { processModuleReferences } from '../utils/moduleReferences';
import api from '../utils/api';  // Import our API utility
import { apiService } from '../utils/api';  // Import apiService explicitly
import { applyConditionsToModules, SeededRandom } from '../utils/conditionEvaluator';
import { useAuth } from '../hooks/useAuth';  // Import useAuth hook
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import ThumbDownIcon from '@mui/icons-material/ThumbDown';
import SkipNextIcon from '@mui/icons-material/SkipNext';

// Generate a unique session ID
const generateSessionId = (): string => {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${randomStr}`;
};



// Seeded Fisher-Yates shuffle algorithm for deterministic randomizing arrays
const shuffleArrayWithSeed = (array: string[], seed: string): string[] => {
  const shuffled = [...array];
  const rng = new SeededRandom(seed);
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

interface SpaceModule {
  id: string;
  type: 'response_status' | 'comments' | 'opinion_distribution' | 'response_timeline';
  title: string;
  enabled: boolean;
  order: number;
  config?: Record<string, any>;
}

interface DeliberationConfig {
  modules: Module[];
  pages?: Array<{
    id: string;
    title: string;
    order: number;
    modules: string[];
    randomizeModules?: boolean;
    minimumTimeSeconds?: number;
    displayMode?: PageDisplayMode;
  }>;
  totalPages: number;
  showReview?: boolean;
  landingPage?: {
    title: string;
    content: string;
    enabled: boolean;
    buttonText?: string;
    buttonUrl?: string;
    buttonEnabled?: boolean;
  };
  finishingPage?: {
    title: string;
    content: string;
    enabled: boolean;
    buttonText?: string;
    buttonUrl?: string;
    buttonEnabled?: boolean;
  };
  accessControl?: {
    type: 'public' | 'group_code' | 'individual_participation_code';
    groups: Array<{
      id: string;
      name: string;
      code: string;
    }>;
  };
  apiKeys?: Record<string, string>;
  space?: {
    enabled: boolean;
    title: string;
    description: string;
    modules: SpaceModule[];
    accessControl: {
      type: 'public' | 'group_code' | 'individual_participation_code';
      groups: Array<{
        id: string;
        name: string;
        code: string;
      }>;
    };
  };
}

interface Deliberation {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  config: DeliberationConfig;
}

// Helper function to get page title
const getPageTitle = (pageIndex: number, deliberationConfig: DeliberationConfig): string => {
  if (deliberationConfig.pages && deliberationConfig.pages.length > pageIndex) {
    const page = deliberationConfig.pages.find(p => p.order === pageIndex);
    if (page && page.title) {
      return page.title;
    }
  }
  // Fallback to generic page title
  return `Page ${pageIndex + 1}`;
};

const Participate: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth(); // Add this line to get authentication status
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [moduleValues, setModuleValues] = useState<Record<string, any>>({});
  const [currentPage, setCurrentPage] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [pageValid, setPageValid] = useState(true);
  const [moduleResponses, setModuleResponses] = useState<Record<string, any[]>>({});
  const [firstIncompleteModuleId, setFirstIncompleteModuleId] = useState<string>('');
  const [moduleErrors, setModuleErrors] = useState<Record<string, string>>({});
  const [pageVisitTimestamps, setPageVisitTimestamps] = useState<Record<number, string>>({});
  const [moduleDisabledState, setModuleDisabledState] = useState<Record<string, boolean>>({});
  const [randomConditionResults, setRandomConditionResults] = useState<Record<string, boolean>>({});
  
  // Add state for module randomization per page
  const [randomizedModuleOrders, setRandomizedModuleOrders] = useState<Record<number, string[]>>({});
  
  // Add state for participation flow phases
  const [participationPhase, setParticipationPhase] = useState<'landing' | 'deliberation' | 'exit'>('landing');
  
  // Add state for access control
  const [accessCodeEntry, setAccessCodeEntry] = useState('');
  const [accessCodeError, setAccessCodeError] = useState('');
  const [accessGranted, setAccessGranted] = useState(false);
  const [enteredAccessCode, setEnteredAccessCode] = useState('');
  
  // Add state for minimum time tracking
  const [pageStartTime, setPageStartTime] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  
  // Add state for one-by-one module navigation within pages
  const [currentModuleIndexInPage, setCurrentModuleIndexInPage] = useState<Record<number, number>>({});
  
  const theme = useTheme();

  // Track page start time when page changes
  useEffect(() => {
    setPageStartTime(Date.now());
    
    // Reset module index to 0 when page changes
    if (!(currentPage in currentModuleIndexInPage)) {
      setCurrentModuleIndexInPage(prev => ({
        ...prev,
        [currentPage]: 0
      }));
    }
  }, [currentPage]);

  // Update current time every second for timer display
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Helper function to check if minimum time requirement is met
  const isMinimumTimeMet = (): boolean => {
    if (!deliberation?.config.pages || !pageStartTime) return true;
    
    const currentPageData = deliberation.config.pages.find(p => p.order === currentPage);
    if (!currentPageData?.minimumTimeSeconds) return true;
    
    const timeSpent = Math.floor((currentTime - pageStartTime) / 1000);
    return timeSpent >= currentPageData.minimumTimeSeconds;
  };

  // Helper function to get remaining time
  const getRemainingTime = (): number => {
    if (!deliberation?.config.pages || !pageStartTime) return 0;
    
    const currentPageData = deliberation.config.pages.find(p => p.order === currentPage);
    if (!currentPageData?.minimumTimeSeconds) return 0;
    
    const timeSpent = Math.floor((currentTime - pageStartTime) / 1000);
    return Math.max(0, currentPageData.minimumTimeSeconds - timeSpent);
  };

  // Function to evaluate random conditions once and cache results
  const evaluateAndCacheRandomConditions = (modules: Module[], sessionId: string) => {
    const randomResults: Record<string, boolean> = {};
    
    modules.forEach(module => {
      if (module.actionConditions) {
        module.actionConditions.forEach(condition => {
          if (condition.type === 'random_seed') {
            const conditionKey = `${module.id}_${condition.id}`;
            
            // Only evaluate if not already cached
            if (!(conditionKey in randomConditionResults)) {
              const randomCondition = condition as any; // RandomSeedCondition
              
              // Use seeded random based on sessionId, moduleId, and condition id
              const seedString = `${sessionId}_${module.id}_${condition.id}`;
              const seededRandom = new SeededRandom(seedString);
              randomResults[conditionKey] = seededRandom.next() < randomCondition.probability;
            }
          }
        });
      }
    });
    
    // Update cached results
    if (Object.keys(randomResults).length > 0) {
      setRandomConditionResults(prev => ({ ...prev, ...randomResults }));
    }
  };

  // Function to initialize randomized module orders
  const initializeRandomizedOrders = (config: DeliberationConfig, currentSessionId: string) => {
    const randomizedOrders: Record<number, string[]> = {};
    const sessionKey = `randomized_orders_${id}_${currentSessionId}`;
    
    // Try to load existing randomized orders from localStorage
    const storedOrders = localStorage.getItem(sessionKey);
    if (storedOrders) {
      try {
        Object.assign(randomizedOrders, JSON.parse(storedOrders));
      } catch (e) {
        console.warn('Failed to parse stored randomized orders:', e);
      }
    }
    
    // Generate randomized orders for pages that need them
    for (let pageIndex = 0; pageIndex < config.totalPages; pageIndex++) {
      const pageConfig = config.pages?.find(p => p.order === pageIndex);
      const shouldRandomize = pageConfig?.randomizeModules === true;
      
      if (shouldRandomize && (!randomizedOrders[pageIndex] || randomizedOrders[pageIndex].length === 0)) {
        // Get modules for this page - they're stored in pageConfig.modules
        const moduleIds = pageConfig?.modules || [];
        
        if (moduleIds.length > 0) {
          // Create deterministic randomized order using session ID as seed
          const seedForPage = `${currentSessionId}_page_${pageIndex}`;
          randomizedOrders[pageIndex] = shuffleArrayWithSeed(moduleIds, seedForPage);
        }
      }
    }
    
    // Store randomized orders in localStorage and state
    localStorage.setItem(sessionKey, JSON.stringify(randomizedOrders));
    setRandomizedModuleOrders(randomizedOrders);
  };

  // Function to evaluate conditions with cached random results and proper dependency handling
  const evaluateConditionsWithCache = (
    modules: Module[],
    moduleValues: Record<string, any>,
    sessionId: string
  ) => {
    const moduleVisibility: Record<string, boolean> = {};
    const moduleDisabledState: Record<string, boolean> = {};

    // Initialize all modules as visible and enabled
    modules.forEach(module => {
      moduleVisibility[module.id] = true;
      moduleDisabledState[module.id] = false;
    });

    // Sort modules by pageIndex and then by their order within the page to ensure
    // that earlier modules are processed before later modules that depend on them
    const sortedModules = [...modules].sort((a, b) => {
      // First sort by page
      if (a.pageIndex !== b.pageIndex) {
        return a.pageIndex - b.pageIndex;
      }
      // Then by order within page (if available) or by original array order
      const aIndex = modules.findIndex(m => m.id === a.id);
      const bIndex = modules.findIndex(m => m.id === b.id);
      return aIndex - bIndex;
    });

    // Use iterative evaluation to handle dependencies properly
    let hasChanges = true;
    let iterations = 0;
    const maxIterations = 5; // Prevent infinite loops

    while (hasChanges && iterations < maxIterations) {
      hasChanges = false;
      iterations++;

      // Apply conditions for each module in sorted order
      sortedModules.forEach(module => {
        if (module.actionConditions) {
          for (const condition of module.actionConditions) {
            let conditionResult = false;

            // Handle different condition types
            if (condition.type === 'random_seed') {
              // Use cached random result
              const conditionKey = `${module.id}_${condition.id}`;
              conditionResult = randomConditionResults[conditionKey] || false;
            } else if (condition.type === 'always') {
              conditionResult = true;
            } else if (condition.type === 'never') {
              conditionResult = false;
            } else if (condition.type === 'module_state') {
              // Evaluate module state conditions dynamically
              const moduleCondition = condition as any; // ModuleStateCondition
              const targetModule = modules.find(m => m.id === moduleCondition.targetModuleId);
              
              if (targetModule) {
                const targetValue = moduleValues[moduleCondition.targetModuleId];
                
                switch (moduleCondition.expectedState) {
                  case 'displayed':
                    conditionResult = moduleVisibility[moduleCondition.targetModuleId] !== false;
                    break;
                  case 'hidden':
                    conditionResult = moduleVisibility[moduleCondition.targetModuleId] === false;
                    break;
                  case 'disabled':
                    conditionResult = moduleDisabledState[moduleCondition.targetModuleId] === true;
                    break;
                  case 'completed':
                  case 'has_value':
                    // Improved value checking for different module types
                    conditionResult = isModuleCompleted(targetModule, targetValue);
                    break;
                  default:
                    conditionResult = false;
                }
              }
            }

            // Apply the action based on condition result
            const actionToApply = conditionResult ? condition.action : condition.elseAction;
            
            if (actionToApply) {
              const currentVisibility = moduleVisibility[module.id];
              const currentDisabledState = moduleDisabledState[module.id];

              switch (actionToApply) {
                case 'hidden':
                  if (currentVisibility !== false) {
                    moduleVisibility[module.id] = false;
                    hasChanges = true;
                  }
                  break;
                case 'disabled':
                  if (currentDisabledState !== true) {
                    moduleDisabledState[module.id] = true;
                    hasChanges = true;
                  }
                  break;
                case 'display':
                  if (currentVisibility !== true || currentDisabledState !== false) {
                    moduleVisibility[module.id] = true;
                    moduleDisabledState[module.id] = false;
                    hasChanges = true;
                  }
                  break;
              }
            }
          }
        }
      });
    }

    return { moduleVisibility, moduleDisabledState };
  };

  // Helper function to check if a module is completed based on its type and value
  const isModuleCompleted = (module: Module, value: any): boolean => {
    if (value === undefined || value === null) {
      return false;
    }

    switch (module.type) {
      case 'text':
        return typeof value === 'string' && value.trim() !== '';
      case 'likert':
        return value !== null && value !== undefined && value !== '';
      case 'select':
        if (module.multiple) {
          return Array.isArray(value) && value.length > 0;
        } else {
          return value !== undefined && value !== null && value !== '';
        }
      case 'ai_chatbot':
        // For AI chatbot, check if minimum rounds are completed
        const minRounds = (module as any).minRounds || 0;
        if (typeof value === 'object' && value.round) {
          return value.round > minRounds || value.completed === true;
        }
        return false;
      case 'distribution':
        return typeof value === 'object' && Object.keys(value).length > 0;
      case 'comment_voting':
        return typeof value === 'object' && Object.keys(value).length > 0;
      case 'plaintext':
        return true; // Plain text modules are always "completed"
      default:
        return value !== undefined && value !== null && value !== '';
    }
  };

  // Function to get page configuration
  const getPageConfig = (pageIndex: number) => {
    return deliberation?.config.pages?.find(p => p.order === pageIndex);
  };
  
  // Function to check if a page is in one-by-one display mode
  const isOneByOneMode = (pageIndex: number): boolean => {
    const pageConfig = getPageConfig(pageIndex);
    return pageConfig?.displayMode === 'one-by-one';
  };
  
  // Function to get current module index for a page (default to 0)
  const getCurrentModuleIndex = (pageIndex: number): number => {
    return currentModuleIndexInPage[pageIndex] || 0;
  };
  
  // Function to navigate to next module within a page
  const handleNextModule = (pageIndex: number) => {
    const pageModules = getOrderedModulesForPage(pageIndex);
    const currentIndex = getCurrentModuleIndex(pageIndex);
    if (currentIndex < pageModules.length - 1) {
      setCurrentModuleIndexInPage(prev => ({
        ...prev,
        [pageIndex]: currentIndex + 1
      }));
    }
  };
  
  // Function to navigate to previous module within a page
  const handlePrevModule = (pageIndex: number) => {
    const currentIndex = getCurrentModuleIndex(pageIndex);
    if (currentIndex > 0) {
      setCurrentModuleIndexInPage(prev => ({
        ...prev,
        [pageIndex]: currentIndex - 1
      }));
    }
  };
  
  // Function to find the first unfinished required module on a page
  const findFirstUnfinishedModuleIndex = (pageIndex: number): number | null => {
    const pageModules = getOrderedModulesForPage(pageIndex);
    
    for (let i = 0; i < pageModules.length; i++) {
      const module = pageModules[i];
      if (module.required || (module.type === 'ai_chatbot' && (module as any).minRounds > 0)) {
        const moduleData = moduleValues[module.id];
        const value = moduleData?.value;
        let isComplete = false;
        
        switch (module.type) {
          case 'text':
            isComplete = value && value.trim() !== '';
            if (isComplete && module.minLength) {
              isComplete = value.trim().length >= module.minLength;
            }
            break;
          case 'likert':
            isComplete = value !== undefined && value !== null && value !== '';
            break;
          case 'select':
            if (module.multiple) {
              isComplete = Array.isArray(value) && value.length > 0;
            } else {
              isComplete = value !== undefined && value !== null && value !== '';
            }
            break;
          case 'ai_chatbot':
            const minRounds = (module as any).minRounds || 0;
            const rounds = moduleData?.rounds || 0;
            isComplete = rounds >= minRounds;
            break;
          default:
            isComplete = value !== undefined && value !== null && value !== '';
            break;
        }
        
        if (!isComplete) {
          return i;
        }
      }
    }
    
    return null;
  };

  // Function to get modules to display for a page (all modules or just current one)
  const getModulesToDisplay = (pageIndex: number): Module[] => {
    const allModules = getOrderedModulesForPage(pageIndex);
    if (isOneByOneMode(pageIndex)) {
      const currentIndex = getCurrentModuleIndex(pageIndex);
      return allModules.length > 0 ? [allModules[currentIndex]] : [];
    }
    return allModules;
  };
  
  // Function to get ordered modules for a page (with randomization if enabled)
  const getOrderedModulesForPage = (pageIndex: number): Module[] => {
    if (!deliberation?.config) return [];
    
    // Get all modules for this page by pageIndex
    const allPageModules = deliberation.config.modules.filter(m => m.pageIndex === pageIndex);
    
    // Apply action conditions to determine module visibility (but don't update state during render)
    // Only apply conditions if sessionId is available to prevent issues during initialization
    let visiblePageModules = allPageModules;
    
    if (sessionId) {
      const { moduleVisibility } = evaluateConditionsWithCache(
        deliberation.config.modules,
        currentModuleValues,
        sessionId
      );
      
      // Filter out hidden modules
      visiblePageModules = allPageModules.filter(m => moduleVisibility[m.id] !== false);
    }
    
    // Check if this page has randomization enabled
    const pageConfig = deliberation.config.pages?.find(p => p.order === pageIndex);
    const shouldRandomize = pageConfig?.randomizeModules === true;
    
    if (shouldRandomize && randomizedModuleOrders[pageIndex]) {
      // Use randomized order
      const randomOrder = randomizedModuleOrders[pageIndex];
      const orderedModules: Module[] = [];
      
      // Add modules in the randomized order (only visible ones)
      randomOrder.forEach(moduleId => {
        const module = visiblePageModules.find(m => m.id === moduleId);
        if (module) {
          orderedModules.push(module);
        }
      });
      
      // Add any visible modules that weren't in the randomized order (fallback)
      visiblePageModules.forEach(module => {
        if (!orderedModules.find(m => m.id === module.id)) {
          orderedModules.push(module);
        }
      });
      
      return orderedModules;
    } else {
      // Use original order (only visible modules)
      return visiblePageModules;
    }
  };
  
  // Define module highlight animation styles
  const moduleHighlightStyles = `
    @keyframes moduleHighlight {
      0% { box-shadow: 0 0 0 0 rgba(255, 152, 0, 0.4); }
      70% { box-shadow: 0 0 0 10px rgba(255, 152, 0, 0); }
      100% { box-shadow: 0 0 0 0 rgba(255, 152, 0, 0); }
    }
    
    .module-highlight {
      border-color: ${theme.palette.warning.main} !important;
      box-shadow: 0 0 8px 0 ${theme.palette.warning.main} !important;
      animation: moduleHighlight 2s ease-in-out;
    }
  `;
  
  // Insert style tag for the module highlight animation
  useEffect(() => {
    const styleElement = document.createElement('style');
    styleElement.textContent = moduleHighlightStyles;
    document.head.appendChild(styleElement);
    
    return () => {
      document.head.removeChild(styleElement);
    };
  }, [moduleHighlightStyles]);

  // Function to fetch module-specific responses
  const fetchModuleResponses = async (moduleId: string): Promise<any[]> => {
    try {
      // Use the public module responses endpoint
      // Pass access code only if we have one and access is granted
      const accessCode = (accessGranted && enteredAccessCode) ? enteredAccessCode : undefined;
      const response = await apiService.getPublicModuleResponses(id || '', moduleId, accessCode);
      if (Array.isArray(response.data)) {
        console.log(`Fetched ${response.data.length} responses for module ${moduleId}:`, response.data);
        return response.data;
      }
      return [];
    } catch (err) {
      console.error(`Failed to load responses for module ${moduleId}:`, err);
      return [];
    }
  };

  // Calculate progress percentage
  const totalPages = deliberation?.config.totalPages || 1;
  const showReview = deliberation?.config.showReview ?? true;
  const isReviewPage = showReview && currentPage === totalPages;
  const isCompletionPage = !showReview && currentPage === totalPages;
  
  // For progress calculation, don't include the review/submission page
  // Regular pages: 0 to totalPages-1, Review page: totalPages
  const progressPercentage = (isReviewPage || isCompletionPage)
    ? 100  // Show 100% on review/submission page
    : ((currentPage + 1) / totalPages) * 100;

  // Track page visits with timestamps
  useEffect(() => {
    if (deliberation && !pageVisitTimestamps[currentPage]) {
      const timestamp = new Date().toISOString();
      setPageVisitTimestamps(prev => ({
        ...prev,
        [currentPage]: timestamp
      }));
    }
  }, [currentPage, deliberation, pageVisitTimestamps]);

  // Build URL with arguments for exit page redirect
  const buildExitRedirectUrl = (baseUrl: string, urlArgs: any[] = []) => {
    if (!urlArgs || urlArgs.length === 0) {
      return baseUrl;
    }

    const url = new URL(baseUrl);
    
    // Get the same vote and opinion values that would be submitted
    let defaultVote = "";
    const firstVoteModule = deliberation?.config.modules.find(m => 
      m.type === 'likert' || m.type === 'select');
    if (firstVoteModule && moduleValues[firstVoteModule.id]) {
      defaultVote = String(moduleValues[firstVoteModule.id].value);
    }

    let defaultOpinion = "";
    const firstTextModule = deliberation?.config.modules.find(m => m.type === 'text');
    if (firstTextModule && moduleValues[firstTextModule.id]) {
      defaultOpinion = String(moduleValues[firstTextModule.id].value || moduleValues[firstTextModule.id]);
    }

    // Get the most current session ID (in case it was refreshed during submission)
    const currentSessionId = localStorage.getItem(`deliberation_session_${id}`) || sessionId;
    
    // Prepare available variables from response data
    const availableVariables: Record<string, any> = {
      session_id: currentSessionId,
      vote: defaultVote || "no-vote",
      opinion_text: defaultOpinion || null, // Will be converted to 'unknown' if empty
      created_at: new Date().toISOString(),
      participation_url: window.location.href,
      access_type: deliberation?.config.accessControl?.type || 'public',
      group_name: enteredAccessCode || null, // Will be converted to 'unknown' if empty
      participation_code: enteredAccessCode || null, // Will be converted to 'unknown' if empty
      page_visits: JSON.stringify(pageVisitTimestamps),
    };

    // Add module responses (extract only the response values)
    Object.keys(moduleValues).forEach((moduleId) => {
      const moduleValue = moduleValues[moduleId];
      let responseValue = moduleValue;
      
      if (moduleValue && typeof moduleValue === 'object') {
        // For modules that store value in a 'value' property
        if ('value' in moduleValue) {
          responseValue = moduleValue.value;
        }
        // For select modules with multiple selections, get the selected options
        else if (Array.isArray(moduleValue)) {
          responseValue = moduleValue.length === 0 ? null : moduleValue;
        }
        // For comment voting, AI chat, and other complex modules, serialize appropriately
        else if ('messages' in moduleValue || 'vote' in moduleValue) {
          responseValue = JSON.stringify(moduleValue);
        }
        // For other object types, try to extract meaningful data
        else {
          responseValue = JSON.stringify(moduleValue);
        }
      }
      
      // Handle empty or null values
      if (responseValue === null || responseValue === undefined || responseValue === '') {
        responseValue = null; // Will be converted to 'unknown' later
      }
      
      // Use the module ID as the key to avoid conflicts with base variables
      availableVariables[`module_${moduleId}`] = responseValue;
    });

    // Add URL parameters based on configured arguments
    const addedParams = new Set<string>();
    
    urlArgs.forEach((arg: any) => {
      if (arg.name && arg.variable && availableVariables[arg.variable] !== undefined) {
        // Validate parameter name format
        const isValidName = /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(arg.name) && arg.name.length <= 50;
        
        // Skip invalid names or duplicates
        if (!isValidName || addedParams.has(arg.name)) {
          return;
        }
        
        const value = availableVariables[arg.variable];
        
        // Handle different value types appropriately
        let paramValue: string;
        if (value === null || value === undefined || value === '') {
          paramValue = 'unknown';
        } else if (typeof value === 'object') {
          // For objects, convert to JSON string, but check if it's empty
          const jsonValue = JSON.stringify(value);
          paramValue = jsonValue === '{}' || jsonValue === '[]' || jsonValue === 'null' ? 'unknown' : jsonValue;
        } else {
          // For primitives, convert to string
          const stringValue = String(value).trim();
          paramValue = stringValue === '' ? 'unknown' : stringValue;
        }
        
        // Always add the parameter (now with 'unknown' as fallback)
        url.searchParams.set(arg.name, paramValue);
        addedParams.add(arg.name);
      }
    });

    return url.toString();
  };
  
  useEffect(() => {
    // Generate or retrieve session ID
    const storedSessionId = localStorage.getItem(`deliberation_session_${id}`);
    if (storedSessionId) {
      setSessionId(storedSessionId);
    } else {
      const newSessionId = generateSessionId();
      localStorage.setItem(`deliberation_session_${id}`, newSessionId);
      setSessionId(newSessionId);
    }
  }, [id]);

  // Initialize randomized orders, random conditions, and module values when both deliberation and sessionId are available
  useEffect(() => {
    if (deliberation?.config && sessionId) {
      // Step 1: Initialize randomized orders first
      initializeRandomizedOrders(deliberation.config, sessionId);
      
      // Step 2: Cache random conditions
      evaluateAndCacheRandomConditions(deliberation.config.modules, sessionId);
      
      // Step 3: Initialize module values with defaults (only if not already initialized)
      setModuleValues(prevValues => {
        // Only initialize if we don't have values yet
        if (Object.keys(prevValues).length === 0 && deliberation.config.modules) {
          const initialValues: Record<string, any> = {};
          deliberation.config.modules.forEach((module: Module) => {
            initialValues[module.id] = {
              // Module configuration
              ...module,
              
              // Module value
              value: getDefaultValueForModule(module)
            };
          });
          return initialValues;
        }
        return prevValues;
      });
    }
  }, [deliberation, sessionId, id]);

  // Memoize current module values to prevent unnecessary re-evaluations
  const currentModuleValues = useMemo(() => {
    const values: Record<string, any> = {};
    Object.keys(moduleValues).forEach(moduleId => {
      values[moduleId] = moduleValues[moduleId]?.value;
    });
    return values;
  }, [moduleValues]);

  // Re-evaluate action conditions when module values change (using cached random results)
  useEffect(() => {
    if (!deliberation?.config || !sessionId) return;

    const { moduleDisabledState: newDisabledState } = evaluateConditionsWithCache(
      deliberation.config.modules,
      currentModuleValues,
      sessionId
    );

    // Only update state if it actually changed to prevent unnecessary re-renders
    setModuleDisabledState(prevState => {
      // Check if the new state is different from the previous state
      const hasChanged = Object.keys(newDisabledState).some(
        moduleId => prevState[moduleId] !== newDisabledState[moduleId]
      ) || Object.keys(prevState).length !== Object.keys(newDisabledState).length;
      
      return hasChanged ? newDisabledState : prevState;
    });
  }, [deliberation, currentModuleValues, sessionId, randomConditionResults]);

  useEffect(() => {

    const fetchDeliberation = async () => {
      setLoading(true);
      try {
        // Use the apiService helper method for public access
        // Don't pass access code initially so participants can see the landing page
        const response = await apiService.getPublicDeliberation(id || '');
        setDeliberation(response.data);
        
        // Set initial participation phase based on landing page configuration
        const hasLandingPage = response.data.config.landingPage?.enabled === true;
        const hasGroupAccess = response.data.config.accessControl?.type === 'group_code' && 
                               response.data.config.accessControl?.groups?.length > 0;
        const hasIndividualAccess = response.data.config.accessControl?.type === 'individual_participation_code';
        
        // Check if deliberation content was filtered out (no modules means access not granted)
        const contentFiltered = (hasGroupAccess || hasIndividualAccess) && (!response.data.config.modules || response.data.config.modules.length === 0);
        
        // If access control is configured, check the access first
        if (hasGroupAccess || hasIndividualAccess) {
          setParticipationPhase('landing'); // Always show landing first for access control
          if (contentFiltered) {
            setAccessGranted(false); // Content was filtered, access not granted
          } else {
            setAccessGranted(true); // Content is available, access already granted
          }
        } else {
          setParticipationPhase(hasLandingPage ? 'landing' : 'deliberation');
          setAccessGranted(true); // Grant access for public deliberations
        }
        
        // Note: Module values initialization moved to after sessionId is available
        // to ensure proper condition evaluation order

        // After setting deliberation state, check for Face of Crowd modules that need data
        // Only fetch responses if access is granted (modules are present)
        if (response.data.config && response.data.config.modules && response.data.config.modules.length > 0) {
          const faceOfCrowdModules = response.data.config.modules.filter(
            (module: Module) => module.type === 'face_of_crowd'
          );
          
          // For each Face of Crowd module, fetch responses for its source Likert module
          const responsePromises: Promise<void>[] = [];
          const modulesWithResponses: Record<string, any[]> = {};
          
          for (const faceModule of faceOfCrowdModules) {
            const sourceLikertId = (faceModule as any).sourceLikertModule;
            if (sourceLikertId) {
              // Add to the queue of promises
              const responsePromise = fetchModuleResponses(sourceLikertId).then(responses => {
                if (responses.length > 0) {
                  console.log(`Got ${responses.length} responses for Likert module ${sourceLikertId}`);
                  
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
                  console.log(`Processed responses for module ${sourceLikertId}:`, processedResponses);
                } else {
                  modulesWithResponses[sourceLikertId] = [];
                }
              });
              responsePromises.push(responsePromise);
            }
          }
          
          // Wait for all response data to be fetched
          if (responsePromises.length > 0) {
            await Promise.all(responsePromises);
            console.log('All module responses processed and ready:', modulesWithResponses);
            setModuleResponses(modulesWithResponses);
          }
        }
      } catch (err) {
        console.error('Error loading deliberation:', err);
        setError('Failed to load deliberation');
      } finally {
        setLoading(false);
      }
    };

    fetchDeliberation();
  }, [id]);

  // Returns a default value based on module type
  const getDefaultValueForModule = (module: Module): any => {
    switch (module.type) {
      case 'text':
        return '';
      case 'likert':
        return null;
      case 'select':
        return module.multiple ? [] : '';
      case 'distribution':
        // Distribution module no longer uses options, return empty object
        return {};
      case 'plaintext':
        return null; // Plain text modules don't need user input
      case 'ai_chatbot':
        // For AI chatbot, initialize with empty messages array and round counter
        return { 
          messages: [],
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

  const handleModuleChange = (moduleId: string, value: any) => {
    setModuleValues(prev => ({
      ...prev,
      [moduleId]: {
        ...prev[moduleId],
        value: value
      }
    }));
  };

  const validateCurrentPage = (): { isValid: boolean; incompleteModuleId: string } => {
    if (!deliberation?.config) return { isValid: false, incompleteModuleId: '' };

    const currentPageModules = getOrderedModulesForPage(currentPage);

    let valid = true;
    let firstIncompleteModuleId = '';
    const newModuleErrors: Record<string, string> = {};
    
    for (const module of currentPageModules) {
      if (module.required || (module.type === 'ai_chatbot' && (module as any).minRounds > 0)) {
        const moduleData = moduleValues[module.id];
        const value = moduleData?.value;
        let moduleValid = true;
        let errorMessage = '';
        
        switch (module.type) {
          case 'text':
            if (!value || value.trim() === '') {
              moduleValid = false;
              errorMessage = 'Please fill out this required field.';
            } else {
              const textLength = value.trim().length;
              if (module.minLength && textLength < module.minLength) {
                moduleValid = false;
                errorMessage = `Your response is too short. Please enter at least ${module.minLength} characters.`;
              } else if (module.maxLength && textLength > module.maxLength) {
                moduleValid = false;
                errorMessage = `Your response is too long. Please limit it to ${module.maxLength} characters.`;
              }
            }
            break;
          case 'likert':
            if (value === null || value === undefined) {
              moduleValid = false;
              errorMessage = 'Please select a rating.';
            }
            break;
          case 'select':
            if (Array.isArray(value) ? value.length === 0 : !value) {
              moduleValid = false;
              errorMessage = module.multiple ? 'Please select at least one option.' : 'Please select an option.';
            }
            break;
          case 'distribution':
            if (!value || Object.values(value).reduce((a, b) => (a as number) + (b as number), 0) === 0) {
              moduleValid = false;
              errorMessage = 'Please distribute points among the options.';
            }
            break;
          case 'comment_voting':
            const minVotes = module.minCommentsToVote || 3;
            const voteCount = value ? Object.keys(value).filter(k => !k.startsWith('_')).length : 0;
            const commentCount = value && value._commentCount ? value._commentCount : 0;
            const requiredVotes = Math.min(minVotes, commentCount);
            
            if (voteCount < requiredVotes) {
              moduleValid = false;
              if (commentCount < minVotes) {
                errorMessage = `Please vote on all ${commentCount} available comments.`;
              } else {
                errorMessage = `Please vote on at least ${minVotes} comments.`;
              }
            }
            break;
          case 'ai_chatbot':
            const minRounds = (module as any).minRounds || 0;
            if (!value || !value.messages || !Array.isArray(value.messages)) {
              if (minRounds > 0) {
                moduleValid = false;
                errorMessage = `Please complete at least ${minRounds} conversation rounds.`;
              }
            } else {
              const userMessageCount = value.messages.filter((m: any) => m.role === 'user').length;
              const requiredRounds = minRounds || value.minRounds || 0;
              if (userMessageCount < requiredRounds) {
                moduleValid = false;
                errorMessage = `Please complete at least ${requiredRounds} conversation rounds.`;
              }
              
              if (moduleValid && value.round > 0) {
                moduleValues[module.id].value.completed = true;
              }
            }
            break;
        }
        
        if (!moduleValid) {
          if (valid) {
            firstIncompleteModuleId = module.id;
          }
          valid = false;
          newModuleErrors[module.id] = errorMessage;
        }
      }
    }
    
    setFirstIncompleteModuleId(firstIncompleteModuleId);
    setModuleErrors(newModuleErrors);
    
    return { isValid: valid, incompleteModuleId: firstIncompleteModuleId };
  };

  const handleNext = () => {
    const { isValid, incompleteModuleId } = validateCurrentPage();
    setPageValid(isValid);
    
    if (!isValid) {
      // If in one-by-one mode, jump to the first unfinished module
      if (isOneByOneMode(currentPage)) {
        const firstUnfinishedIndex = findFirstUnfinishedModuleIndex(currentPage);
        if (firstUnfinishedIndex !== null) {
          setCurrentModuleIndexInPage(prev => ({
            ...prev,
            [currentPage]: firstUnfinishedIndex
          }));
          return;
        }
      }
      
      // For all-at-once mode, scroll to and highlight the first incomplete module
      setTimeout(() => {
        const moduleElement = document.getElementById(`module-${incompleteModuleId}`);
        if (moduleElement) {
          moduleElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          
          // Add a highlight animation
          moduleElement.classList.add('module-highlight');
          
          // Remove highlight after animation completes
          setTimeout(() => {
            moduleElement.classList.remove('module-highlight');
          }, 2000);
        }
      }, 100);
      
      return;
    }
    
    // Check minimum time requirement
    if (!isMinimumTimeMet()) {
      // Show error message or scroll to timer
      const remainingTime = getRemainingTime();
      const minutes = Math.floor(remainingTime / 60);
      const seconds = remainingTime % 60;
      const timeText = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
      
      // You could show a snackbar or alert here
      alert(`Please spend at least ${timeText} more on this page before continuing.`);
      return;
    }
    
    // Clear module errors when successfully moving to next page
    setModuleErrors({});
    
    if (currentPage < (deliberation?.config.totalPages || 1) - 1) {
      setCurrentPage(prev => prev + 1);
      window.scrollTo(0, 0);
    } else {
      // On last page, show review instead
      setCurrentPage((deliberation?.config.totalPages || 1));
      window.scrollTo(0, 0);
    }
  };

  const handleBack = () => {
    if (currentPage > 0) {
      // Clear module errors when navigating back
      setModuleErrors({});
      setCurrentPage(prev => prev - 1);
      window.scrollTo(0, 0);
    }
  };

  const handleSubmit = async () => {
    if (!deliberation || !id) return;

    setSubmitting(true);
    try {
      // Generate a new session ID for each submission to allow multiple responses
      const newSessionId = generateSessionId();
      localStorage.setItem(`deliberation_session_${id}`, newSessionId);
      setSessionId(newSessionId);
      // Get a default vote value from the first likert or select module if available
      let defaultVote = "";
      const firstVoteModule = deliberation.config.modules.find(m => 
        m.type === 'likert' || m.type === 'select');
      if (firstVoteModule && moduleValues[firstVoteModule.id]) {
        defaultVote = String(moduleValues[firstVoteModule.id].value);
      }

      // Extract some text from the first text module if available
      let defaultOpinion = "";
      const firstTextModule = deliberation.config.modules.find(m => m.type === 'text');
      if (firstTextModule && moduleValues[firstTextModule.id]) {
        defaultOpinion = String(moduleValues[firstTextModule.id].value);
      }

      // Create response metadata with module values and page visit timestamps
      const responseMetadata: Record<string, any> = {};
      Object.keys(moduleValues).forEach(moduleId => {
        responseMetadata[moduleId] = moduleValues[moduleId].value;
      });

      // Add page visit timestamps to metadata
      responseMetadata._page_visits = pageVisitTimestamps;
      
      // Add participation URL to metadata
      responseMetadata._participation_url = window.location.href;

      // Add module status information to metadata
      if (sessionId && deliberation.config.modules) {
        const { moduleVisibility, moduleDisabledState } = evaluateConditionsWithCache(
          deliberation.config.modules,
          currentModuleValues,
          sessionId
        );

        // Create comprehensive module status metadata
        const moduleStatusMetadata: Record<string, any> = {};
        
        deliberation.config.modules.forEach(module => {
          const moduleStatus = {
            id: module.id,
            type: module.type,
            title: module.title,
            pageIndex: module.pageIndex,
            isVisible: moduleVisibility[module.id] !== false,
            isDisabled: moduleDisabledState[module.id] === true,
            hasValue: moduleValues[module.id]?.value !== undefined && 
                     moduleValues[module.id]?.value !== null && 
                     moduleValues[module.id]?.value !== '',
            isCompleted: (moduleValues[module.id]?.value !== undefined && 
                         moduleValues[module.id]?.value !== null && 
                         moduleValues[module.id]?.value !== '') || !module.required,
            conditions: module.actionConditions ? module.actionConditions.map(condition => {
              // Evaluate each condition and record the result
              let conditionResult = false;
              if (condition.type === 'random_seed') {
                const conditionKey = `${module.id}_${condition.id}`;
                conditionResult = randomConditionResults[conditionKey] || false;
              } else if (condition.type === 'always') {
                conditionResult = true;
              } else if (condition.type === 'never') {
                conditionResult = false;
              } else if (condition.type === 'module_state') {
                const moduleCondition = condition as any;
                const targetModule = deliberation.config.modules.find(m => m.id === moduleCondition.targetModuleId);
                if (targetModule) {
                  const targetValue = currentModuleValues[moduleCondition.targetModuleId];
                  switch (moduleCondition.expectedState) {
                    case 'displayed':
                      conditionResult = moduleVisibility[moduleCondition.targetModuleId] !== false;
                      break;
                    case 'hidden':
                      conditionResult = moduleVisibility[moduleCondition.targetModuleId] === false;
                      break;
                    case 'disabled':
                      conditionResult = moduleDisabledState[moduleCondition.targetModuleId] === true;
                      break;
                    case 'completed':
                    case 'has_value':
                      conditionResult = targetValue !== undefined && targetValue !== null && targetValue !== '';
                      break;
                    default:
                      conditionResult = false;
                  }
                }
              }

              return {
                id: condition.id,
                type: condition.type,
                action: condition.action,
                elseAction: condition.elseAction,
                result: conditionResult,
                appliedAction: conditionResult ? condition.action : condition.elseAction
              };
            }) : []
          };
          
          moduleStatusMetadata[module.id] = moduleStatus;
        });

        responseMetadata._module_status = moduleStatusMetadata;
        responseMetadata._session_id = sessionId;
        responseMetadata._random_condition_results = randomConditionResults;
        responseMetadata._randomized_module_orders = randomizedModuleOrders;
      }
      
      // Add access control information to metadata
      // Note: The backend will set the proper access control metadata, 
      // including group name, since it has access to the real codes
      if (deliberation.config.accessControl?.type === 'group_code' && enteredAccessCode) {
        responseMetadata._access_control = {
          type: 'group_code',
          participation_code: enteredAccessCode,
          access_granted_at: new Date().toISOString()
        };
      } else if (deliberation.config.accessControl?.type === 'individual_participation_code' && enteredAccessCode) {
        responseMetadata._access_control = {
          type: 'individual_participation_code',
          participation_code: enteredAccessCode,
          access_granted_at: new Date().toISOString()
        };
      } else {
        responseMetadata._access_control = {
          type: 'public',
          access_granted_at: new Date().toISOString()
        };
      }

      // Use apiService to submit the response consistently
      await apiService.submitResponse(id, {
        deliberation_id: id,
        session_id: newSessionId,
        vote: defaultVote || "no-vote", // Vote is required
        opinion_text: defaultOpinion || "", // Opinion text is optional
        response_metadata: responseMetadata  // This matches what the backend model expects
      }, enteredAccessCode || undefined);
      
      setSubmitted(true);
      // Show exit page or set phase to exit
      handleShowExitPage();
      window.scrollTo(0, 0);
    } catch (err: any) {
      console.error('Error submitting response:', err);
      let errorMessage = 'Failed to submit response';
      if (err.response?.status === 403 && err.response?.data?.detail?.includes('already completed')) {
        errorMessage = 'You have already completed this deliberation and cannot submit another response.';
      } else {
        errorMessage = err.response?.data?.detail || 'Failed to submit response';
      }
      setError(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  // Add a handler for the Return Home button
  const handleReturnHome = () => {
    if (isAuthenticated) {
      navigate('/');
    } else {
      navigate('/login');
    }
  };

  // Access code validation - now done on backend
  const validateAccessCode = async () => {
    if (!deliberation?.config.accessControl || deliberation.config.accessControl.type === 'public') {
      setAccessGranted(true);
      return true;
    }
    
    if (deliberation.config.accessControl.type === 'group_code') {
      const groups = deliberation.config.accessControl.groups || [];
      if (groups.length === 0) {
        setAccessGranted(true);
        return true;
      }
      
      // Clear any previous error
      setAccessCodeError('');
      
      // Validate the code by trying to fetch the deliberation with the access code
      try {
        const response = await apiService.getPublicDeliberation(id || '', accessCodeEntry.trim());
        
        // Check if we got the full deliberation content (modules present)
        if (response.data.config.modules && response.data.config.modules.length > 0) {
          setAccessGranted(true);
          setEnteredAccessCode(accessCodeEntry.trim());
          setAccessCodeError('');
          
          // Update the deliberation data with the full content
          setDeliberation(response.data);
          
          // Note: Module values will be initialized by the main effect after sessionId is available
          
          return true;
        } else {
          setAccessCodeError('Invalid participation code. Please try again.');
          return false;
        }
              } catch (error: any) {
          console.error('Error validating access code:', error);
          if (error.response?.status === 403 && error.response?.data?.detail?.includes('already completed')) {
            setAccessCodeError('You have already completed this deliberation and cannot participate again.');
          } else {
            setAccessCodeError('Invalid participation code. Please try again.');
          }
          return false;
        }
    }
    
    if (deliberation.config.accessControl.type === 'individual_participation_code') {
      // Clear any previous error
      setAccessCodeError('');
      
      // Validate the code by trying to fetch the deliberation with the participation code
      try {
        const response = await apiService.getPublicDeliberation(id || '', accessCodeEntry.trim());
        
        // Check if we got the full deliberation content (modules present)
        if (response.data.config.modules && response.data.config.modules.length > 0) {
          setAccessGranted(true);
          setEnteredAccessCode(accessCodeEntry.trim());
          setAccessCodeError('');
          
          // Update the deliberation data with the full content
          setDeliberation(response.data);
          
          // Note: Module values will be initialized by the main effect after sessionId is available
          
          return true;
        } else {
          setAccessCodeError('Invalid participation code. Please try again.');
          return false;
        }
      } catch (error: any) {
        console.error('Error validating participation code:', error);
        if (error.response?.status === 403 && error.response?.data?.detail?.includes('already completed')) {
          setAccessCodeError('You have already completed this deliberation and cannot participate again.');
        } else {
          setAccessCodeError('Invalid participation code. Please try again.');
        }
        return false;
      }
    }
    
    return false;
  };

  // Handlers for phase transitions
  const handleStartDeliberation = async () => {
    // Check access control first
    if (!accessGranted && !(await validateAccessCode())) {
      return;
    }
    
    // If access code was just validated, the deliberation data is already updated in validateAccessCode
    // We just need to fetch module responses if any Face of Crowd modules exist
    if ((deliberation?.config.accessControl?.type === 'group_code' || deliberation?.config.accessControl?.type === 'individual_participation_code') && enteredAccessCode) {
      try {
        // Get the current deliberation data (it should be updated from validateAccessCode)
        const currentDeliberation = deliberation;
        
                 // Also re-fetch module responses if any Face of Crowd modules exist
        if (currentDeliberation.config && currentDeliberation.config.modules) {
          const faceOfCrowdModules = currentDeliberation.config.modules.filter(
            (module: any) => module.type === 'face_of_crowd'
          );
          
          if (faceOfCrowdModules.length > 0) {
            const responsePromises: Promise<void>[] = [];
            const modulesWithResponses: Record<string, any[]> = {};
            
            for (const faceModule of faceOfCrowdModules) {
              const sourceLikertId = (faceModule as any).sourceLikertModule;
              if (sourceLikertId) {
                const responsePromise = fetchModuleResponses(sourceLikertId).then(responses => {
                  modulesWithResponses[sourceLikertId] = responses;
                });
                responsePromises.push(responsePromise);
              }
            }
            
            if (responsePromises.length > 0) {
              await Promise.all(responsePromises);
              setModuleResponses(modulesWithResponses);
            }
          }
        }
      } catch (err) {
        console.error('Error loading module responses:', err);
        // Don't block the user from continuing if module responses fail
      }
    }
    
    setParticipationPhase('deliberation');
    window.scrollTo(0, 0);
  };

  const handleShowExitPage = () => {
    // Always set phase to 'exit' after submission, regardless of exit page configuration
    setParticipationPhase('exit');
    window.scrollTo(0, 0);
  };

  if (loading) {
    return (
      <Box 
        sx={{ 
          display: 'flex', 
          flexDirection: 'column',
          justifyContent: 'center', 
          alignItems: 'center', 
          minHeight: '80vh' 
        }}
      >
        <CircularProgress size={60} thickness={4} />
        <Typography variant="h6" sx={{ mt: 3, color: 'text.secondary' }}>
          Loading deliberation...
        </Typography>
      </Box>
    );
  }

  if (!deliberation) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Alert 
          severity="error" 
          variant="filled"
          sx={{ 
            py: 2,
            borderRadius: 2, 
            boxShadow: theme.shadows[3] 
          }}
        >
          Deliberation not found
        </Alert>
      </Container>
    );
  }

  if (deliberation.status !== 'active') {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Alert 
          severity="info"
          variant="filled" 
          sx={{ 
            py: 2,
            borderRadius: 2, 
            boxShadow: theme.shadows[3] 
          }}
        >
          This deliberation is not currently active
        </Alert>
      </Container>
    );
  }

  // Render landing page
  if (participationPhase === 'landing' && deliberation?.config.landingPage?.enabled) {
    const accessControl = deliberation.config.accessControl;
    const needsGroupCode = accessControl?.type === 'group_code' && accessControl.groups.length > 0 && !accessGranted;
    const needsIndividualCode = accessControl?.type === 'individual_participation_code' && !accessGranted;
    const needsAccessCode = needsGroupCode || needsIndividualCode;
    
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Card elevation={3} sx={{ borderRadius: 3 }}>
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <Typography variant="h4" gutterBottom color="primary">
              {deliberation.config.landingPage.title}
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
              dangerouslySetInnerHTML={{ __html: deliberation.config.landingPage.content }}
            />
            
            {needsAccessCode && (
              <Box sx={{ mb: 4, maxWidth: 400, mx: 'auto' }}>
                <Typography variant="h6" gutterBottom>
                  Enter Participation Code
                </Typography>
                {needsGroupCode && (
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Enter the code for your assigned group
                  </Typography>
                )}
                {needsIndividualCode && (
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Enter your individual participation code
                  </Typography>
                )}
                <TextField
                  fullWidth
                  label="Participation Code"
                  value={accessCodeEntry}
                  onChange={(e) => {
                    setAccessCodeEntry(e.target.value);
                    setAccessCodeError('');
                  }}
                  error={!!accessCodeError}
                  helperText={accessCodeError || "Enter the code provided by the organizer"}
                  sx={{ mb: 2 }}
                  InputProps={{
                    style: { fontFamily: 'monospace' }
                  }}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleStartDeliberation();
                    }
                  }}
                />
              </Box>
            )}
            
            <Button 
              variant="contained" 
              size="large"
              onClick={handleStartDeliberation}
              sx={{ mt: 2 }}
              disabled={needsAccessCode && !accessCodeEntry.trim()}
            >
              {needsAccessCode ? 'Verify Code & Start' : 'Start'}
            </Button>
          </CardContent>
        </Card>
      </Container>
    );
  }

  // Render exit page
  if (participationPhase === 'exit' && submitted) {
    const exitPageConfig = deliberation?.config.finishingPage;
    
    if (exitPageConfig?.enabled) {
      return (
        <Container maxWidth="md" sx={{ py: 8 }}>
          <Card elevation={3} sx={{ borderRadius: 3 }}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="h4" gutterBottom color="success.main">
                {exitPageConfig.title}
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
                dangerouslySetInnerHTML={{ __html: exitPageConfig.content }}
              />
              {exitPageConfig.buttonEnabled && exitPageConfig.buttonText && exitPageConfig.buttonUrl && (
                <Button 
                  variant="contained" 
                  color="primary"
                  size="large"
                  onClick={() => {
                    const redirectUrl = buildExitRedirectUrl(
                      exitPageConfig.buttonUrl!, 
                      (exitPageConfig as any).buttonUrlArgs || []
                    );
                    window.open(redirectUrl, '_blank');
                  }}
                  sx={{ mt: 2 }}
                >
                  {exitPageConfig.buttonText}
                </Button>
              )}
            </CardContent>
          </Card>
        </Container>
      );
    } else {
      // Fallback to default thank you message if exit page is disabled
      return (
        <Container maxWidth="sm" sx={{ py: 8 }}>
          <Card elevation={3} sx={{ borderRadius: 3 }}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="h4" gutterBottom color="success.main">
                Thank You!
              </Typography>
              <Typography variant="h6" color="text.secondary" paragraph>
                Your response has been recorded successfully.
              </Typography>
              <Typography variant="body1" sx={{ mb: 4, maxWidth: 600, mx: 'auto' }}>
                Thank you for participating in this deliberation. Your input is valuable 
                and will contribute to the discussion.
              </Typography>
            </CardContent>
          </Card>
        </Container>
      );
    }
  }

  // Handle case where access control is required but landing page is disabled
  if (participationPhase === 'landing' && !deliberation?.config.landingPage?.enabled) {
    const accessControl = deliberation.config.accessControl;
    const needsGroupCode = accessControl?.type === 'group_code' && accessControl.groups.length > 0 && !accessGranted;
    const needsIndividualCode = accessControl?.type === 'individual_participation_code' && !accessGranted;
    const needsAccessCode = needsGroupCode || needsIndividualCode;
    
    if (needsAccessCode) {
      return (
        <Container maxWidth="md" sx={{ py: 8 }}>
          <Card elevation={3} sx={{ borderRadius: 3 }}>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="h4" gutterBottom color="primary">
                {deliberation.title}
              </Typography>
              <Typography variant="body1" sx={{ mb: 4 }}>
                Please enter your participation code to access this deliberation.
              </Typography>
              
              <Box sx={{ mb: 4, maxWidth: 400, mx: 'auto' }}>
                <Typography variant="h6" gutterBottom>
                  Enter Participation Code
                </Typography>
                {needsGroupCode && (
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Enter the code for your assigned group
                  </Typography>
                )}
                {needsIndividualCode && (
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Enter your individual participation code
                  </Typography>
                )}
                <TextField
                  fullWidth
                  label="Participation Code"
                  value={accessCodeEntry}
                  onChange={(e) => {
                    setAccessCodeEntry(e.target.value);
                    setAccessCodeError('');
                  }}
                  error={!!accessCodeError}
                  helperText={accessCodeError || "Enter the code provided by the organizer"}
                  sx={{ mb: 2 }}
                  InputProps={{
                    style: { fontFamily: 'monospace' }
                  }}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleStartDeliberation();
                    }
                  }}
                />
              </Box>
              
              <Button 
                variant="contained" 
                size="large"
                onClick={handleStartDeliberation}
                sx={{ mt: 2 }}
                disabled={!accessCodeEntry.trim()}
              >
                Verify Code & Start
              </Button>
            </CardContent>
          </Card>
        </Container>
      );
    }
  }

  // Only render deliberation content if we're in the deliberation phase
  if (participationPhase !== 'deliberation') {
    return null; // This shouldn't happen with the above logic, but just in case
  }

  // Get modules for the current page (with randomization if enabled)
  const currentPageModules = getOrderedModulesForPage(currentPage);
  const currentPageModulesToDisplay = getModulesToDisplay(currentPage);

  // Update the renderCurrentPage function to pass module responses to FaceOfCrowdModule components
  // Inside renderCurrentPage, add a _responses object to the moduleValues prop
  const allModuleValues = {
    ...moduleValues,
    _responses: moduleResponses
  };

  return (
    <Container 
      maxWidth="md" 
      sx={{ 
        py: { xs: 1, sm: 1 }, 
        px: { xs: 0.5, sm: 2 },
        width: { xs: '100%' },
        maxWidth: { xs: '100%', sm: 'md' }
      }}
    >
      <Paper 
        elevation={3} 
        sx={{ 
          borderRadius: { xs: 0, sm: 3 },
          overflow: 'hidden',
          position: 'relative'
        }}
      >
        {/* Progress bar at the very top */}
        <LinearProgress 
          variant="determinate" 
          value={progressPercentage} 
          sx={{ 
            height: 6, 
            borderRadius: 0,
            '& .MuiLinearProgress-bar': {
              transition: 'transform 0.3s ease'
            }
          }} 
        />
        
        {/* Mobile-friendly progress indicator with session ID */}
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          px: 3, 
          py: 1,
          borderBottom: `1px solid ${alpha(theme.palette.divider, 0.1)}`
        }}>
          {/* Session ID display */}
          <Tooltip 
            title="Unique identifier for this participation session. Used for randomization and condition evaluation."
            arrow
            placement="bottom-start"
          >
            <Typography 
              variant="body2" 
              sx={{ 
                fontWeight: 400,
                color: 'text.secondary',
                fontSize: { xs: '0.7rem', sm: '0.75rem' },
                fontFamily: 'monospace',
                cursor: 'help'
              }}
            >
              Session: {sessionId || 'Loading...'}
            </Typography>
          </Tooltip>
          
          {/* Progress indicator */}
          <Typography 
            variant="body2" 
            sx={{ 
              fontWeight: 500,
              color: 'text.secondary',
              fontSize: { xs: '0.75rem', sm: '0.875rem' }
            }}
          >
            {isReviewPage 
              ? `Review & Submit (${Math.floor(progressPercentage)}% Complete)`
              : isCompletionPage
                ? `Ready to Submit (${Math.floor(progressPercentage)}% Complete)`
                : `Page ${currentPage + 1} of ${totalPages} (${Math.floor(progressPercentage)}% Complete)`}
          </Typography>
        </Box>
        
        <Box sx={{ p: { xs: 2, md: 3 } }}>
          <Typography 
            variant="h4" 
            fontWeight="500"
            sx={{ mb: 1 }}
          >
            {deliberation.title}
          </Typography>
          
          {!isReviewPage && !isCompletionPage && (
            <Typography 
              variant="body1" 
              color="text.secondary" 
              sx={{ mb: 4 }}
            >
              {deliberation.description}
            </Typography>
          )}

          {isReviewPage ? (
            // Review page
            <Box>
              <Typography 
                variant="h5" 
                sx={{ 
                  mb: 3, 
                  pb: 2, 
                  borderBottom: `1px solid ${theme.palette.divider}` 
                }}
              >
                Review Your Responses
              </Typography>
              
              {(() => {
                // Apply visibility filtering before sorting - only show modules that were visible to the user
                let modulesToShow = deliberation.config.modules;
                
                if (sessionId) {
                  const { moduleVisibility } = evaluateConditionsWithCache(
                    deliberation.config.modules,
                    currentModuleValues,
                    sessionId
                  );
                  
                  // Filter out hidden modules
                  modulesToShow = deliberation.config.modules.filter(m => moduleVisibility[m.id] !== false);
                }
                
                // Sort modules by pageIndex first, maintaining original order within pages
                const sortedModules = [...modulesToShow].sort(
                  (a, b) => {
                    if (a.pageIndex !== b.pageIndex) {
                      return a.pageIndex - b.pageIndex;
                    }
                    // Assuming original array order reflects order within the page
                    return 0; 
                  }
                );

                let currentPageIndex = -1;

                return sortedModules.map((module, index) => {
                  // Check if we need to render a page header
                  const pageHeader = module.pageIndex !== currentPageIndex ? (
                    <Typography 
                      variant="h6" 
                      sx={{ 
                        mt: currentPageIndex !== -1 ? 4 : 0, // Add top margin for subsequent pages
                        mb: 2,
                        pb: 1,
                        borderBottom: `1px dashed ${theme.palette.divider}`
                      }}
                    >
{getPageTitle(module.pageIndex, deliberation.config)}
                    </Typography>
                  ) : null;
                  
                  // Update the current page index *after* the check
                  currentPageIndex = module.pageIndex;

                  return (
                    <React.Fragment key={module.id}>
                      {pageHeader}
                      <Card 
                        variant="outlined" 
                        sx={{ 
                          mb: 3, 
                          borderRadius: 2,
                          borderColor: theme.palette.divider,
                          // Alternate background slightly for visual separation within a page if needed
                          // backgroundColor: index % 2 === 0 ? 
                          //   alpha(theme.palette.primary.light, 0.03) : 
                          //   'background.paper' 
                          // Let's keep it simple for now
                          backgroundColor: 'background.paper'
                        }}
                      >
                        <CardContent sx={{ p: 3 }}>
                          <Typography variant="h6" fontWeight="medium">
                            {module.title}
                          </Typography>
                          
                          {module.description && (
                            <Typography 
                              variant="body2" 
                              color="text.secondary"
                              component="div"
                              sx={{ 
                                mb: 2,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                lineHeight: 1.4
                              }}
                              dangerouslySetInnerHTML={{ __html: module.description }}
                            />
                          )}
                          
                          <Box 
                            sx={{ 
                              mt: 2, 
                              p: 2, 
                              borderRadius: 2,
                              bgcolor: alpha(theme.palette.grey[100], 0.5), // Slightly different background for response
                              border: `1px solid ${theme.palette.divider}`
                            }}
                          >
                            {/* For plaintext modules, use ModuleFactory for reference processing */}
                            {module.type === 'plaintext' ? (
                              <ModuleFactory
                                module={module}
                                onDelete={() => {}}
                                isEditing={false}
                                isDisabled={moduleDisabledState[module.id] === true}
                                value={moduleValues[module.id]?.value}
                                moduleValues={allModuleValues}
                                // moduleReferences={moduleValues} // Already included in allModuleValues
                                existingModules={deliberation.config.modules}
                                apiKeys={deliberation.config.apiKeys || {}}
                                deliberationId={id}
                              />
                            ) : (
                              // Render the response value
                              renderResponseValue(module, moduleValues[module.id]?.value, allModuleValues, theme)
                            )}
                          </Box>
                        </CardContent>
                      </Card>
                    </React.Fragment>
                  );
                });
              })()}
            </Box>
          ) : isCompletionPage ? (
            // Completion page when review is disabled
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Typography 
                variant="h5" 
                sx={{ 
                  mb: 3, 
                  color: 'success.main',
                  fontWeight: 600
                }}
              >
                🎉 All Steps Complete!
              </Typography>
              
              <Typography 
                variant="body1" 
                color="text.secondary" 
                sx={{ 
                  mb: 4,
                  maxWidth: 600,
                  mx: 'auto',
                  lineHeight: 1.6
                }}
              >
                You have now finished all the steps. Please click the submit button to submit your response.
              </Typography>

              <Box 
                sx={{ 
                  p: 3,
                  bgcolor: alpha(theme.palette.success.main, 0.1),
                  borderRadius: 2,
                  border: `1px solid ${alpha(theme.palette.success.main, 0.3)}`,
                  maxWidth: 500,
                  mx: 'auto'
                }}
              >
                <Typography variant="body2" color="success.dark" sx={{ fontWeight: 500 }}>
                  Ready to Submit
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Your responses will be saved once you click the submit button below.
                </Typography>
              </Box>
            </Box>
          ) : (
            // Regular module page
            <Box>
              <Typography 
                variant="h5" 
                sx={{ 
                  mb: 4, 
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
{getPageTitle(currentPage, deliberation.config)}
                <Typography 
                  variant="body2" 
                  color="text.secondary"
                  sx={{ 
                    fontSize: '0.875rem', 
                    fontWeight: 'normal' 
                  }}
                >
                  {isOneByOneMode(currentPage) 
                    ? `${getCurrentModuleIndex(currentPage) + 1} of ${currentPageModules.length} module${currentPageModules.length !== 1 ? 's' : ''}`
                    : `${currentPageModules.length} module${currentPageModules.length !== 1 ? 's' : ''}`
                  }
                </Typography>
              </Typography>
              
              {!isReviewPage && !isCompletionPage && (
                <Box>
                  {/* One-by-one navigation controls */}
                   {isOneByOneMode(currentPage) && currentPageModules.length > 1 && (() => {
                     const currentIndex = getCurrentModuleIndex(currentPage);
                     const firstUnfinishedIndex = findFirstUnfinishedModuleIndex(currentPage);
                     const hasUnfinishedModules = firstUnfinishedIndex !== null;
                     
                     return (
                       <Box sx={{ 
                         display: 'flex', 
                         justifyContent: 'space-between', 
                         alignItems: 'center',
                         mb: 3,
                         p: 2,
                         bgcolor: alpha(theme.palette.primary.main, 0.04),
                         borderRadius: 2,
                         border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`
                       }}>
                         <Button
                           variant="outlined"
                           onClick={() => handlePrevModule(currentPage)}
                           disabled={currentIndex === 0}
                           sx={{ 
                             px: 3,
                             borderRadius: 2,
                             textTransform: 'none'
                           }}
                         >
                           Previous Module
                         </Button>
                         
                         <Box sx={{ textAlign: 'center' }}>
                           <Typography variant="body2" color="text.secondary">
                             Module {currentIndex + 1} of {currentPageModules.length}
                           </Typography>
                           <Typography variant="h6" sx={{ fontWeight: 600, mt: 0.5 }}>
                             {currentPageModulesToDisplay[0]?.title}
                           </Typography>
                           {hasUnfinishedModules && firstUnfinishedIndex !== currentIndex && (
                             <Typography variant="caption" color="warning.main" sx={{ display: 'block', mt: 0.5 }}>
                               ⚠️ Module {firstUnfinishedIndex + 1} needs completion
                             </Typography>
                           )}
                         </Box>
                         
                         <Button
                           variant="outlined"
                           onClick={() => handleNextModule(currentPage)}
                           disabled={currentIndex === currentPageModules.length - 1}
                           sx={{ 
                             px: 3,
                             borderRadius: 2,
                             textTransform: 'none'
                           }}
                         >
                           Next Module
                         </Button>
                       </Box>
                     );
                   })()}
                  
                  {currentPageModulesToDisplay.map((module, index) => {
                     // Check if this module is required and incomplete
                     const isRequired = module.required || (module.type === 'ai_chatbot' && (module as any).minRounds > 0);
                     const moduleData = moduleValues[module.id];
                     const value = moduleData?.value;
                     let isIncomplete = false;
                     
                     if (isRequired) {
                       switch (module.type) {
                         case 'text':
                           isIncomplete = !value || value.trim() === '';
                           if (!isIncomplete && module.minLength) {
                             isIncomplete = value.trim().length < module.minLength;
                           }
                           break;
                         case 'likert':
                           isIncomplete = value === undefined || value === null || value === '';
                           break;
                         case 'select':
                           if (module.multiple) {
                             isIncomplete = !Array.isArray(value) || value.length === 0;
                           } else {
                             isIncomplete = value === undefined || value === null || value === '';
                           }
                           break;
                         case 'ai_chatbot':
                           const minRounds = (module as any).minRounds || 0;
                           const rounds = moduleData?.rounds || 0;
                           isIncomplete = rounds < minRounds;
                           break;
                         default:
                           isIncomplete = value === undefined || value === null || value === '';
                           break;
                       }
                     }
                     
                     return (
                       <Box 
                         id={`module-${module.id}`}
                         key={module.id} 
                         sx={{ 
                           mb: 4,
                           position: 'relative',
                           ...(isOneByOneMode(currentPage) && isRequired && isIncomplete && {
                             border: `2px solid ${theme.palette.warning.main}`,
                             borderRadius: 2,
                             p: 1
                           })
                         }}
                       >
                      {moduleErrors[module.id] && (
                        <Alert 
                          severity="warning" 
                          sx={{ 
                            mb: 2,
                            borderRadius: 2,
                            '& .MuiAlert-message': {
                              width: '100%'
                            }
                          }}
                        >
                          {moduleErrors[module.id]}
                        </Alert>
                      )}
                      <ModuleFactory
                        module={module}
                        onDelete={() => {}}
                        isEditing={false}
                        isDisabled={moduleDisabledState[module.id] === true}
                        value={moduleValues[module.id]?.value}
                        onChange={(value) => handleModuleChange(module.id, value)}
                        moduleValues={allModuleValues}
                        moduleReferences={moduleValues}
                        existingModules={deliberation.config.modules}
                       apiKeys={deliberation.config.apiKeys || {}}
                       deliberationId={id}
                       />
                     </Box>
                     );
                   })}
                 </Box>
              )}

              {!isReviewPage && !isCompletionPage && currentPageModulesToDisplay.length === 0 && (
                <Alert 
                  severity="info" 
                  variant="outlined"
                  sx={{ 
                    mb: 3, 
                    p: 2,
                    borderRadius: 2 
                  }}
                >
                  This page has no questions. Click Next to continue.
                </Alert>
              )}
            </Box>
          )}

          <Divider sx={{ my: 4 }} />

          {/* Minimum Time Timer */}
          {deliberation?.config.pages && (() => {
            const currentPageData = deliberation.config.pages.find(p => p.order === currentPage);
            if (currentPageData?.minimumTimeSeconds && pageStartTime) {
              const remainingTime = getRemainingTime();
              const isTimeMet = isMinimumTimeMet();
              const minutes = Math.floor(remainingTime / 60);
              const seconds = remainingTime % 60;
              
              return (
                <Box sx={{ mb: 3, textAlign: 'center' }}>
                  <Alert 
                    severity={isTimeMet ? "success" : "info"}
                    sx={{ 
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      maxWidth: 'fit-content',
                      mx: 'auto'
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {isTimeMet ? (
                        <>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            ✓ Minimum time requirement met
                          </Typography>
                        </>
                      ) : (
                        <>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            Please spend {minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`} more on this page
                          </Typography>
                        </>
                      )}
                    </Box>
                  </Alert>
                </Box>
              );
            }
            return null;
          })()}

          <Box 
            sx={{ 
              display: 'flex', 
              justifyContent: 'space-between'
            }}
          >
            <Button
              variant="outlined"
              onClick={handleBack}
              disabled={currentPage === 0}
              sx={{ 
                px: 3,
                borderRadius: 2,
                textTransform: 'none'
              }}
            >
              Back
            </Button>
            
            {isReviewPage || isCompletionPage ? (
              <Button
                variant="contained"
                onClick={handleSubmit}
                disabled={submitting}
                color="primary"
                sx={{ 
                  px: 4,
                  py: 1.5,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 500
                }}
              >
                {submitting ? 'Submitting...' : 'Submit Responses'}
              </Button>
            ) : (() => {
              const hasUnfinishedModules = findFirstUnfinishedModuleIndex(currentPage) !== null;
              const isOneByOne = isOneByOneMode(currentPage);
              
              return (
                <Button
                  variant="contained"
                  onClick={handleNext}
                  disabled={!isMinimumTimeMet()}
                  color="primary"
                  sx={{ 
                    px: 4,
                    py: 1.5,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 500
                  }}
                >
                  {isOneByOne && hasUnfinishedModules ? 'Jump to Unfinished Module' : 'Next'}
                </Button>
              );
            })()}
          </Box>
        </Box>
      </Paper>

      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={() => setError('')}
        message={error}
      />
    </Container>
  );
};

// Helper function to render the response value based on module type
const renderResponseValue = (
  module: Module, 
  value: any, 
  moduleValues: Record<string, any> = {},
  theme?: any
): string | JSX.Element => {
  if (value === undefined || value === null) {
    return 'No response';
  }

  switch (module.type) {
    case 'text':
      // For text modules, we should also process any module references that might be in the text
      return value ? processModuleReferences(value, moduleValues, module.id) : 'No text provided';
    
    case 'likert':
      if ('steps' in module) {
        return `Rating: ${value} / ${module.steps}`;
      }
      return `${value}`;
    
    case 'select':
      if (Array.isArray(value)) {
        return value.length > 0 ? value.join(', ') : 'No options selected';
      }
      return value || 'No option selected';
    
    case 'distribution':
      if (typeof value === 'object' && value !== null) {
        return Object.entries(value)
          .map(([key, val]) => `${key}: ${val}`)
          .join(', ');
      }
      return 'No distribution provided';
    
    case 'plaintext':
      // Plain text modules don't have a user response
      return 'Informational content only';
    
    case 'comment_voting':
      if (typeof value === 'object' && value !== null) {
        // Filter out metadata fields (starting with _)
        const voteEntries = Object.entries(value).filter(([key]) => !key.startsWith('_'));
        
        if (voteEntries.length === 0) {
          return 'No votes cast';
        }
        
        // Count votes by type
        const voteCounts: Record<string, number> = {
          approve: 0,
          disapprove: 0,
          pass: 0
        };
        
        voteEntries.forEach(([_, voteData]) => {
          if (voteData && typeof voteData === 'object' && 'type' in voteData) {
            const voteType = voteData.type as string;
            voteCounts[voteType] = (voteCounts[voteType] || 0) + 1;
          }
        });
        
        // Get custom labels from module if available
        const approveLabel = (module as any).approveLabel || 'Approve';
        const disapproveLabel = (module as any).disapproveLabel || 'Disapprove';
        const passLabel = (module as any).passLabel || 'Pass';
        
        // Calculate total votes and percentages
        const totalVotes = voteEntries.length;
        const approvePercent = Math.round((voteCounts.approve / totalVotes) * 100) || 0;
        const disapprovePercent = Math.round((voteCounts.disapprove / totalVotes) * 100) || 0;
        const passPercent = Math.round((voteCounts.pass / totalVotes) * 100) || 0;
        
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Typography variant="body1" sx={{ fontWeight: 'medium', mb: 1 }}>
              You voted on {voteEntries.length} comments:
            </Typography>
            
            {/* Visual progress bar */}
            <Box sx={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', mb: 1.5 }}>
              {approvePercent > 0 && (
                <Box sx={{ 
                  width: `${approvePercent}%`, 
                  bgcolor: 'success.main',
                  borderRight: voteCounts.disapprove || voteCounts.pass ? '1px solid white' : 'none'
                }} />
              )}
              {disapprovePercent > 0 && (
                <Box sx={{ 
                  width: `${disapprovePercent}%`, 
                  bgcolor: 'error.main',
                  borderRight: voteCounts.pass ? '1px solid white' : 'none'
                }} />
              )}
              {passPercent > 0 && (
                <Box sx={{ 
                  width: `${passPercent}%`, 
                  bgcolor: 'action.disabled'
                }} />
              )}
            </Box>
            
            <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ThumbUpIcon color="success" fontSize="small" />
                <Typography variant="body2">
                  {voteCounts.approve} {approveLabel} ({approvePercent}%)
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ThumbDownIcon color="error" fontSize="small" />
                <Typography variant="body2">
                  {voteCounts.disapprove} {disapproveLabel} ({disapprovePercent}%)
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <SkipNextIcon color="action" fontSize="small" />
                <Typography variant="body2">
                  {voteCounts.pass} {passLabel} ({passPercent}%)
                </Typography>
              </Box>
            </Box>
            
            {/* Show individual comments and votes */}
            <Typography variant="subtitle2" sx={{ mt: 1, mb: 1 }}>
              Your votes on individual comments:
            </Typography>
            
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {voteEntries.map(([commentId, voteData]: [string, any]) => (
                <Box 
                  key={commentId}
                  sx={{ 
                    p: 1.5, 
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: theme ? alpha(theme.palette.divider, 0.1) : '#e0e0e0',
                    bgcolor: 'background.paper'
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="caption" color="text.secondary">
                      Comment ID: {commentId}
                    </Typography>
                    <Box sx={{ 
                      display: 'flex', 
                      alignItems: 'center',
                      px: 1.5,
                      py: 0.5,
                      borderRadius: 1,
                      bgcolor: (() => {
                        switch(voteData.type) {
                          case 'approve': return theme ? alpha(theme.palette.success.main, 0.1) : '#e8f5e9';
                          case 'disapprove': return theme ? alpha(theme.palette.error.main, 0.1) : '#ffebee';
                          default: return theme ? alpha(theme.palette.action.disabled, 0.1) : '#f5f5f5';
                        }
                      })()
                    }}>
                      {voteData.type === 'approve' && <ThumbUpIcon color="success" fontSize="small" sx={{ mr: 0.5 }} />}
                      {voteData.type === 'disapprove' && <ThumbDownIcon color="error" fontSize="small" sx={{ mr: 0.5 }} />}
                      {voteData.type === 'pass' && <SkipNextIcon color="action" fontSize="small" sx={{ mr: 0.5 }} />}
                      <Typography 
                        variant="caption" 
                        fontWeight="medium"
                        color={(() => {
                          switch(voteData.type) {
                            case 'approve': return 'success.main';
                            case 'disapprove': return 'error.main';
                            default: return 'text.secondary';
                          }
                        })()}
                      >
                        {voteData.type === 'approve' ? approveLabel : 
                         voteData.type === 'disapprove' ? disapproveLabel : passLabel}
                      </Typography>
                    </Box>
                  </Box>
                  
                  <Typography variant="body2">
                    {voteData.commentText || "Comment text not available"}
                  </Typography>
                </Box>
              ))}
            </Box>
            
            {value._commentCount && (
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                {value._commentCount > voteCounts.approve + voteCounts.disapprove + voteCounts.pass
                  ? `${value._commentCount - (voteCounts.approve + voteCounts.disapprove + voteCounts.pass)} comments remaining`
                  : 'Voted on all available comments'
                }
              </Typography>
            )}
          </Box>
        );
      }
      return 'No votes cast';
    
    case 'ai_chatbot':
      if (value && value.messages && Array.isArray(value.messages)) {
        const userMessages = value.messages.filter((m: {role: string, content: string}) => m.role === 'user');
        const assistantMessages = value.messages.filter((m: {role: string, content: string}) => m.role === 'assistant');
        
        if (userMessages.length === 0) return 'No conversation yet';
        
        // Show the full conversation instead of just a summary
        return (
          <Box sx={{ width: '100%' }}>
            {value.messages.filter((m: {role: string}) => m.role !== 'system').map((message: {role: string, content: string}, index: number) => (
              <Box 
                key={index}
                sx={{ 
                  display: 'flex', 
                  flexDirection: message.role === 'user' ? 'row-reverse' : 'row',
                  mb: 2
                }}
              >
                <Box
                  sx={{
                    p: 1.5,
                    maxWidth: '80%',
                    backgroundColor: message.role === 'user' 
                      ? (theme ? alpha(theme.palette.primary.light, 0.1) : '#f0f7ff')
                      : (theme ? alpha(theme.palette.secondary.light, 0.1) : '#f0f4f8'),
                    borderRadius: 2,
                    boxShadow: 1
                  }}
                >
                  <Typography variant="body2">
                    {message.content.split('\n').map((line, i) => (
                      <React.Fragment key={i}>
                        {line}
                        {i < message.content.split('\n').length - 1 && <br />}
                      </React.Fragment>
                    ))}
                  </Typography>
                </Box>
              </Box>
            ))}
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              {`${value.round - 1} of ${module.maxRounds} conversation rounds completed`}
            </Typography>
          </Box>
        );
      }
      return 'No conversation recorded';
    
    default:
      return JSON.stringify(value);
  }
};

export default Participate; 