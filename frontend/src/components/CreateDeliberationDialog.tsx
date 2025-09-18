import React, { useState, useRef } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Card,
  CardContent,
  CardActions,
  Grid,
  Alert,
  CircularProgress,
  IconButton,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Upload as UploadIcon,
  Close as CloseIcon,
  Description as DescriptionIcon,
} from '@mui/icons-material';
import * as yaml from 'js-yaml';
import { v4 as uuidv4 } from 'uuid';

interface CreateDeliberationDialogProps {
  open: boolean;
  onClose: () => void;
  onCreateFromScratch: () => void;
  onLoadFromYaml: (data: any) => void;
}

interface YamlData {
  deliberation?: {
    title?: string;
    description?: string;
    access_type?: string;
    access_groups?: any[];
  };
  config?: {
    modules?: any[];
    pages?: any[];
    totalPages?: number;
    showReview?: boolean;
    landingPage?: any;
    finishingPage?: any;
    exitPage?: any;
    accessControl?: any;
    apiKeys?: Record<string, string>;
    space?: any;
  };
}

const CreateDeliberationDialog: React.FC<CreateDeliberationDialogProps> = ({
  open,
  onClose,
  onCreateFromScratch,
  onLoadFromYaml,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [yamlPreview, setYamlPreview] = useState<string>('');
  const [parsedYaml, setParsedYaml] = useState<YamlData | null>(null);
  const [hadPythonTags, setHadPythonTags] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Check file extension
    if (!file.name.toLowerCase().endsWith('.yaml') && !file.name.toLowerCase().endsWith('.yml')) {
      setError('Please select a YAML file (.yaml or .yml extension)');
      return;
    }

    setLoading(true);
    setError('');
    setYamlPreview('');
    setParsedYaml(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const yamlContent = e.target?.result as string;
        setYamlPreview(yamlContent);

        // Preprocess YAML content to handle Python-specific tags and metadata
        let processedYamlContent = yamlContent;
        
        // Check if the YAML contains Python tags
        const hasPythonTags = /!!python\//.test(yamlContent);
        setHadPythonTags(hasPythonTags);
        
        if (hasPythonTags) {
          // Handle Python object/apply tags by extracting the actual value
          // Pattern: !!python/object/apply:app.models.deliberation.DeliberationStatus
          // - active
          processedYamlContent = processedYamlContent.replace(
            /!!python\/object\/apply:[^\n]+\n\s*-\s*(\w+)/g,
            '$1'
          );
          
          // Handle Python object tags without arguments
          processedYamlContent = processedYamlContent.replace(
            /!!python\/object:[^\n]+/g,
            'null'
          );
          
          // Handle timestamp tags
          processedYamlContent = processedYamlContent.replace(
            /!!timestamp\s+'([^']+)'/g,
            "'$1'"
          );
          
          // Handle Python unicode strings
          processedYamlContent = processedYamlContent.replace(
            /!!python\/unicode\s+'([^']+)'/g,
            "'$1'"
          );
          
          // Handle Python str objects
          processedYamlContent = processedYamlContent.replace(
            /!!python\/str\s+'([^']+)'/g,
            "'$1'"
          );
          
          // Remove any remaining Python-specific tags by converting to null
          processedYamlContent = processedYamlContent.replace(
            /!!python\/[^\s]+/g,
            'null'
          );
        }

        // Parse the processed YAML
        const parsed = yaml.load(processedYamlContent) as YamlData;
        
        // Validate the structure
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid YAML structure - must be a valid object');
        }

        // Check for required fields
        if (!parsed.deliberation?.title) {
          throw new Error('YAML file must contain deliberation.title');
        }

        if (!parsed.config) {
          throw new Error('YAML file must contain config section');
        }

        // Validate modules structure if present
        if (parsed.config.modules && !Array.isArray(parsed.config.modules)) {
          throw new Error('config.modules must be an array');
        }

        // Validate pages structure if present
        if (parsed.config.pages && !Array.isArray(parsed.config.pages)) {
          throw new Error('config.pages must be an array');
        }

        // Ensure modules have required fields
        if (parsed.config.modules) {
          for (let i = 0; i < parsed.config.modules.length; i++) {
            const module = parsed.config.modules[i];
            if (!module.type) {
              throw new Error(`Module at index ${i} is missing required field 'type'`);
            }
            if (!module.id) {
              // Generate UUID if missing
              module.id = uuidv4();
            }
            if (typeof module.pageIndex !== 'number') {
              // Default to page 0 if not specified
              module.pageIndex = 0;
            }
          }
        }

        // Ensure pages have required fields and generate if missing
        if (!parsed.config.pages || parsed.config.pages.length === 0) {
          const totalPages = parsed.config.totalPages || 
            Math.max(...(parsed.config.modules || []).map((m: any) => (m.pageIndex || 0) + 1), 1);
          
          parsed.config.pages = Array.from({ length: totalPages }, (_, i) => ({
            id: uuidv4(),
            title: `Page ${i + 1}`,
            order: i,
            modules: [],
            randomizeModules: false,
            minimumTimeSeconds: undefined
          }));
        }

        setParsedYaml(parsed);
        setLoading(false);
      } catch (err: any) {
        setError(`Error parsing YAML: ${err.message}`);
        setLoading(false);
      }
    };

    reader.onerror = () => {
      setError('Error reading file');
      setLoading(false);
    };

    reader.readAsText(file);
  };

  const handleLoadYaml = () => {
    if (!parsedYaml) return;

    try {
      // Transform the parsed YAML to match the expected DeliberationData format
      // Ignore metadata fields that are specific to the exported deliberation
      const modules = parsedYaml.config?.modules || [];
      const pages = parsedYaml.config?.pages || [];
      const totalPages = parsedYaml.config?.totalPages || Math.max(...modules.map((m: any) => (m.pageIndex || 0) + 1), 1);
      
      // Clean modules - remove metadata fields that shouldn't be imported
      const cleanedModules = modules.map((module: any) => {
        const { created_at, updated_at, id: originalId, ...moduleData } = module;
        return {
          ...moduleData,
          id: originalId || uuidv4(), // Preserve user-specified IDs, generate only if missing
          pageIndex: typeof moduleData.pageIndex === 'number' ? moduleData.pageIndex : 0
        };
      });

      // Clean pages - remove metadata and preserve user-specified IDs
      const updatedPages = pages.map((page: any, index: number) => {
        const { created_at, updated_at, id: originalId, ...pageData } = page;
        return {
          ...pageData,
          id: originalId || uuidv4(), // Preserve user-specified IDs, generate only if missing
          title: pageData.title || `Page ${(pageData.order ?? index) + 1}`,
          order: typeof pageData.order === 'number' ? pageData.order : index,
          modules: cleanedModules
            .filter((module: any) => module.pageIndex === (pageData.order ?? index))
            .map((module: any) => module.id),
          randomizeModules: pageData.randomizeModules || false,
          minimumTimeSeconds: pageData.minimumTimeSeconds || undefined
        };
      });

      const transformedData = {
        title: parsedYaml.deliberation?.title || '',
        description: parsedYaml.deliberation?.description || '',
        modules: cleanedModules,
        pages: updatedPages,
        totalPages: totalPages,
        showReview: parsedYaml.config?.showReview !== undefined ? parsedYaml.config.showReview : true,
        landingPage: parsedYaml.config?.landingPage || {
          title: 'Welcome to the Deliberation',
          content: 'Thank you for participating in this deliberation. Please read the following information carefully before proceeding.',
          enabled: true,
          buttonText: '',
          buttonUrl: '',
          buttonEnabled: false,
        },
        exitPage: parsedYaml.config?.exitPage || parsedYaml.config?.finishingPage || {
          title: 'Thank You for Your Participation',
          content: 'Your responses have been recorded successfully. Thank you for taking part in this deliberation.',
          enabled: true,
          buttonText: '',
          buttonUrl: '',
          buttonEnabled: false,
        },
        accessControl: parsedYaml.config?.accessControl || {
          type: parsedYaml.deliberation?.access_type || 'public',
          groups: parsedYaml.deliberation?.access_groups || [],
        },
        apiKeys: parsedYaml.config?.apiKeys || {},
        space: parsedYaml.config?.space || {
          enabled: false,
          title: 'Deliberation Space',
          description: 'Live status and insights from the deliberation',
          modules: [],
          accessControl: {
            type: 'public',
            groups: [],
          },
        },
      };

      onLoadFromYaml(transformedData);
    } catch (err: any) {
      setError(`Error transforming YAML data: ${err.message}`);
    }
  };

  const resetDialog = () => {
    setError('');
    setYamlPreview('');
    setParsedYaml(null);
    setHadPythonTags(false);
    setLoading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    resetDialog();
    onClose();
  };

  return (
    <Dialog 
      open={open} 
      onClose={handleClose} 
      maxWidth="md" 
      fullWidth
      PaperProps={{
        sx: { minHeight: '500px' }
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h5" component="h2">
          Create New Deliberation
        </Typography>
        <IconButton onClick={handleClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          Choose how you'd like to create your deliberation:
        </Typography>

        <Grid container spacing={3}>
          {/* Create from Scratch Option */}
          <Grid item xs={12} md={6}>
            <Card 
              sx={{ 
                height: '100%', 
                display: 'flex', 
                flexDirection: 'column',
                cursor: 'pointer',
                '&:hover': {
                  boxShadow: (theme) => theme.shadows[4],
                  transform: 'translateY(-2px)',
                },
                transition: 'all 0.2s ease-in-out',
              }}
              onClick={onCreateFromScratch}
            >
              <CardContent sx={{ flexGrow: 1, textAlign: 'center', py: 4 }}>
                <Box sx={{ mb: 2 }}>
                  <AddIcon sx={{ fontSize: 48, color: 'primary.main' }} />
                </Box>
                <Typography variant="h6" gutterBottom>
                  Create from Scratch
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Start with an empty deliberation and build it step by step using our visual editor.
                </Typography>
              </CardContent>
              <CardActions sx={{ justifyContent: 'center', pb: 3 }}>
                <Button 
                  variant="contained" 
                  startIcon={<AddIcon />}
                  onClick={onCreateFromScratch}
                >
                  Create New
                </Button>
              </CardActions>
            </Card>
          </Grid>

          {/* Upload YAML Option */}
          <Grid item xs={12} md={6}>
            <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <CardContent sx={{ flexGrow: 1, textAlign: 'center', py: 4 }}>
                <Box sx={{ mb: 2 }}>
                  <UploadIcon sx={{ fontSize: 48, color: 'secondary.main' }} />
                </Box>
                <Typography variant="h6" gutterBottom>
                  Upload YAML Configuration
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                  Load an existing deliberation configuration from a YAML file.
                </Typography>

                <input
                  type="file"
                  accept=".yaml,.yml"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                  ref={fileInputRef}
                />

                {!parsedYaml && (
                  <Button
                    variant="outlined"
                    startIcon={<UploadIcon />}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loading}
                  >
                    {loading ? <CircularProgress size={20} /> : 'Choose File'}
                  </Button>
                )}

                {parsedYaml && (
                  <Box sx={{ textAlign: 'left' }}>
                    <Alert severity="success" sx={{ mb: 2 }}>
                      <Box>
                        <Typography variant="subtitle2" gutterBottom>
                          YAML file parsed successfully!
                        </Typography>
                        <Typography variant="body2">
                          <strong>Title:</strong> {parsedYaml.deliberation?.title}
                        </Typography>
                        {parsedYaml.deliberation?.description && (
                          <Typography variant="body2">
                            <strong>Description:</strong> {parsedYaml.deliberation.description}
                          </Typography>
                        )}
                        <Typography variant="body2">
                          <strong>Modules:</strong> {parsedYaml.config?.modules?.length || 0}
                        </Typography>
                        <Typography variant="body2">
                          <strong>Pages:</strong> {parsedYaml.config?.totalPages || parsedYaml.config?.pages?.length || 1}
                        </Typography>
                      </Box>
                    </Alert>
                    
                    {hadPythonTags && (
                      <Alert severity="info" sx={{ mb: 2 }}>
                        <Typography variant="body2">
                          <strong>Note:</strong> This file contained Python-specific YAML tags that were automatically converted for compatibility. The deliberation will load correctly.
                        </Typography>
                      </Alert>
                    )}
                  </Box>
                )}
              </CardContent>

              {parsedYaml && (
                <CardActions sx={{ justifyContent: 'center', pb: 3 }}>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<DescriptionIcon />}
                    onClick={handleLoadYaml}
                  >
                    Load Configuration
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setParsedYaml(null);
                      setYamlPreview('');
                      setHadPythonTags(false);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                  >
                    Choose Different File
                  </Button>
                </CardActions>
              )}
            </Card>
          </Grid>
        </Grid>

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}

        {yamlPreview && (
          <Box sx={{ mt: 3 }}>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="subtitle2" gutterBottom>
              YAML Preview (first 500 characters):
            </Typography>
            <Box
              component="pre"
              sx={{
                backgroundColor: 'grey.100',
                p: 2,
                borderRadius: 1,
                fontSize: '0.75rem',
                overflow: 'auto',
                maxHeight: '200px',
                fontFamily: 'monospace',
              }}
            >
              {yamlPreview.substring(0, 500)}
              {yamlPreview.length > 500 && '...'}
            </Box>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CreateDeliberationDialog;
