import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Container,
  CircularProgress,
  Typography,
  Alert,
} from '@mui/material';
import { useAuth } from '../hooks/useAuth';
import { Module, ModuleBase, Page } from '../types/modules';
import DeliberationEditor from '../components/DeliberationEditor';
import CreateDeliberationDialog from '../components/CreateDeliberationDialog';
import { v4 as uuidv4 } from 'uuid';
import { apiService } from '../utils/api';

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

interface AccessControl {
  type: 'public' | 'group_code' | 'individual_participation_code';
  groups: Array<{
    id: string;
    name: string;
    code: string;
  }>;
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
    modules: any[];
    accessControl: AccessControl;
  };
}

const CreateDeliberation: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEditMode);
  const [initialData, setInitialData] = useState<DeliberationData | undefined>(undefined);
  const [error, setError] = useState<string>('');
  const [showCreateDialog, setShowCreateDialog] = useState(!isEditMode); // Show dialog for new deliberations
  const navigate = useNavigate();
  const { user } = useAuth();

  // Load existing deliberation data for editing
  useEffect(() => {
    if (isEditMode && id) {
      const fetchDeliberation = async () => {
        try {
          setInitialLoading(true);
          setError('');
          
          const response = await apiService.getDeliberation(id);
          const deliberationData = response.data;
          
          console.log('Loaded deliberation data:', deliberationData);
          
          // Check if config exists and contains necessary data
          if (!deliberationData.config) {
            deliberationData.config = { 
              modules: [], 
              pages: [{ id: uuidv4(), title: 'Page 1', order: 0 }], 
              totalPages: 1,
              landingPage: {
                title: 'Welcome to the Deliberation',
                content: 'Thank you for participating in this deliberation. Please read the following information carefully before proceeding.',
                enabled: true,
                buttonText: '',
                buttonUrl: '',
                buttonEnabled: false,
              },
              finishingPage: {
                title: 'Thank You for Your Participation',
                content: 'Your responses have been recorded successfully. Thank you for taking part in this deliberation.',
                enabled: true,
                buttonText: '',
                buttonUrl: '',
                buttonEnabled: false,
              },
            };
          }
          
          // Get totalPages value
          const totalPages = deliberationData.config.totalPages || 
            Math.max(...deliberationData.config.modules.map((m: any) => m.pageIndex || 0), 0) + 1 || 1;
          
          // Ensure pages array is properly formed
          let pages = [];
          
          if (deliberationData.config.pages && deliberationData.config.pages.length) {
            pages = deliberationData.config.pages.map((page: any) => ({
              id: page.id || uuidv4(),
              title: page.title || `Page ${page.order + 1}`,
              order: page.order || 0,
              modules: page.modules || [],
              randomizeModules: page.randomizeModules || false,
              minimumTimeSeconds: page.minimumTimeSeconds,
              displayMode: page.displayMode || 'all-at-once'
            }));
          } else {
            pages = Array.from({ length: totalPages }, (_, i) => ({
              id: uuidv4(),
              title: `Page ${i + 1}`,
              order: i,
              modules: [],
              randomizeModules: false,
              displayMode: 'all-at-once'
            }));
          }
          
          // Verify that we have a page object for every page index
          const existingPageOrders = new Set(pages.map((p: {order: number}) => p.order));
          for (let i = 0; i < totalPages; i++) {
            if (!existingPageOrders.has(i)) {
              pages.push({
                id: uuidv4(),
                title: `Page ${i + 1}`,
                order: i,
                modules: [],
                randomizeModules: false,
                displayMode: 'all-at-once'
              });
            }
          }
          
          // Convert modules data
          const modules = deliberationData.config.modules && deliberationData.config.modules.length 
            ? deliberationData.config.modules.map((module: any) => {
                const processedModule = {
                  ...module,
                  type: module.type || 'plaintext',
                  id: module.id || uuidv4(),
                  pageIndex: typeof module.pageIndex === 'number' ? module.pageIndex : 0
                };
                
                // Ensure displayVoteStats is an array for comment voting modules
                if (module.type === 'comment_voting') {
                  processedModule.displayVoteStats = module.displayVoteStats || [];
                }
                
                return processedModule;
              })
            : [];

          // If pages don't have modules populated, populate them based on module pageIndex
          pages.forEach((page: any) => {
            if (!page.modules || page.modules.length === 0) {
              page.modules = modules
                .filter((module: any) => module.pageIndex === page.order)
                .map((module: any) => module.id);
            }
          });
          
          setInitialData({
            title: deliberationData.title || '',
            description: deliberationData.description || '',
            modules: modules,
            pages: pages,
            totalPages: totalPages,
            showReview: deliberationData.config.showReview !== undefined ? deliberationData.config.showReview : true,
            landingPage: deliberationData.config.landingPage || {
              title: 'Welcome to the Deliberation',
              content: 'Thank you for participating in this deliberation. Please read the following information carefully before proceeding.',
              enabled: true,
              buttonText: '',
              buttonUrl: '',
              buttonEnabled: false,
            },
            exitPage: deliberationData.config.exitPage || deliberationData.config.finishingPage || {
              title: 'Thank You for Your Participation',
              content: 'Your responses have been recorded successfully. Thank you for taking part in this deliberation.',
              enabled: true,
              buttonText: '',
              buttonUrl: '',
              buttonEnabled: false,
            },
            accessControl: deliberationData.config.accessControl || {
              type: 'public',
              groups: [],
            },
            apiKeys: deliberationData.config.apiKeys || {},
            space: deliberationData.config.space || {
              enabled: false,
              title: 'Deliberation Space',
              description: 'Live status and insights from the deliberation',
              modules: [],
              accessControl: {
                type: 'public',
                groups: [],
              },
            },
          });
          
        } catch (err) {
          console.error('Error loading deliberation:', err);
          setError('Failed to load deliberation for editing');
        } finally {
          setInitialLoading(false);
        }
      };
      
      fetchDeliberation();
    } else {
      setInitialLoading(false);
    }
  }, [isEditMode, id]);

  const handleSave = async (data: DeliberationData) => {
    setLoading(true);
    setError('');

    try {
      if (!data.title.trim()) {
        throw new Error('Title is required');
      }

      // Validate that each page has at least one module
      const pageIndices = new Set(data.modules.map(module => module.pageIndex));
      if (pageIndices.size < data.totalPages) {
        throw new Error('Each page must have at least one module');
      }

      // Serialize modules to plain objects
      const serializedModules = data.modules.map(module => {
        const serializedModule: Record<string, any> = {
          ...module,
          type: module.type.toString()
        };
        
        // Remove undefined or null values, but preserve empty arrays
        Object.keys(serializedModule).forEach(key => {
          if (serializedModule[key] === undefined || serializedModule[key] === null) {
            // Special handling for displayVoteStats - keep empty arrays
            if (key === 'displayVoteStats' && module.type === 'comment_voting') {
              serializedModule[key] = [];
            } else {
              delete serializedModule[key];
            }
          }
        });
        
        return serializedModule;
      });

      // Serialize pages with modules
      const serializedPages = data.pages.map(page => {
        // Find all modules that belong to this page
        const pageModules = data.modules
          .filter(module => module.pageIndex === page.order)
          .map(module => module.id);
        
        return {
          id: page.id,
          title: page.title,
          order: page.order,
          modules: pageModules,
          randomizeModules: page.randomizeModules || false,
          minimumTimeSeconds: page.minimumTimeSeconds,
          displayMode: page.displayMode || 'all-at-once'
        };
      });

      let requestData;
      
      if (isEditMode) {
        // For update: structure with config object
        requestData = {
          title: data.title,
          description: data.description || '',
          config: {
            modules: serializedModules,
            pages: serializedPages,
            totalPages: data.totalPages,
            showReview: data.showReview ?? true,
            landingPage: data.landingPage,
            finishingPage: data.exitPage, // Backend uses finishingPage instead of exitPage
            accessControl: data.accessControl,
            apiKeys: data.apiKeys || {},
            space: data.space || {
              enabled: false,
              title: 'Deliberation Space',
              description: 'Live status and insights from the deliberation',
              modules: [],
              accessControl: {
                type: 'public',
                groups: [],
              },
            },
          }
        };
      } else {
        // For create: keep original structure with config
        requestData = {
          title: data.title,
          description: data.description || '',
          config: {
            modules: serializedModules,
            pages: serializedPages,
            totalPages: data.totalPages,
            showReview: data.showReview ?? true,
            landingPage: data.landingPage,
            finishingPage: data.exitPage, // Backend uses finishingPage instead of exitPage
            accessControl: data.accessControl,
            apiKeys: data.apiKeys || {},
            space: data.space || {
              enabled: false,
              title: 'Deliberation Space',
              description: 'Live status and insights from the deliberation',
              modules: [],
              accessControl: {
                type: 'public',
                groups: [],
              },
            },
          }
        };
      }

      console.log(`${isEditMode ? 'Updating' : 'Creating'} deliberation data:`, JSON.stringify(requestData, null, 2));

      let response;
      if (isEditMode && id) {
        response = await apiService.updateDeliberation(id, requestData);
      } else {
        response = await apiService.createDeliberation(requestData);
      }
      
      console.log('API response:', response.data);
      
      // Show success message but stay on the same page
      // The DeliberationEditor will handle showing success feedback
      
    } catch (err: any) {
      console.error(`Error ${isEditMode ? 'updating' : 'creating'} deliberation:`, err);
      setError(err.message || `Failed to ${isEditMode ? 'update' : 'create'} deliberation`);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigate(-1); // Go back to previous page
  };

  const handleCreateFromScratch = () => {
    setShowCreateDialog(false);
    // Continue with empty deliberation (initialData remains undefined)
  };

  const handleLoadFromYaml = (yamlData: DeliberationData) => {
    setShowCreateDialog(false);
    setInitialData(yamlData);
  };

  const handleDialogClose = () => {
    setShowCreateDialog(false);
    navigate(-1); // Go back if user cancels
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

  if (error) {
  return (
    <Container maxWidth="md">
        <Box sx={{ mt: 4 }}>
          <Alert severity="error">{error}</Alert>
        </Box>
      </Container>
    );
  }

  return (
    <>
      <CreateDeliberationDialog
        open={showCreateDialog}
        onClose={handleDialogClose}
        onCreateFromScratch={handleCreateFromScratch}
        onLoadFromYaml={handleLoadFromYaml}
      />
      
      {!showCreateDialog && (
        <DeliberationEditor
          initialData={initialData}
          onSave={handleSave}
          onCancel={handleCancel}
          isEditMode={isEditMode}
          isLoading={loading}
        />
      )}
    </>
  );
};

export default CreateDeliberation; 