import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  CardActions,
  Chip,
  IconButton,
  CircularProgress,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Skeleton,
  Snackbar,
  Alert,
  Container,
  ToggleButtonGroup,
  ToggleButton,
  List,
  ListItem,
  ListItemText,
  Divider,
  Paper,
  Tooltip,
  ListItemIcon,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  People as PeopleIcon,
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
  MoreVert as MoreVertIcon,
  PlayArrow as PlayArrowIcon,
  Pause as PauseIcon,
  ContentCopy as ContentCopyIcon,
  GridView as GridViewIcon,
  ViewList as ViewListIcon,
  Warning as WarningIcon,
  PeopleAltOutlined,
  CalendarTodayOutlined,
  KeyboardArrowDown,
  BarChart as BarChartIcon,
  FileCopy as FileCopyIcon,
} from '@mui/icons-material';
import { useAuth } from '../hooks/useAuth';
import axios from 'axios';
import { apiService } from '../utils/api';

interface Deliberation {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  created_at: string;
  participant_count: number;
  response_count: number;
  key_discussion_question: string;
  voting_question: string;
  participants?: any[];
}

interface ViewPreference {
  type: 'grid' | 'list';
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'draft':
      return 'default';
    case 'active':
      return 'success';
    case 'paused':
      return 'warning';
    case 'completed':
      return 'error';
    default:
      return 'default';
  }
};

const getStatusAction = (status: string) => {
  switch (status) {
    case 'draft':
      return { action: 'launch', icon: <PlayArrowIcon />, label: 'Launch' };
    case 'active':
      return { action: 'pause', icon: <PauseIcon />, label: 'Pause' };
    case 'paused':
      return { action: 'resume', icon: <PlayArrowIcon />, label: 'Resume' };
    case 'completed':
      return { action: 'completed', icon: <CheckCircleIcon />, label: 'Completed' };
    default:
      return null;
  }
};

const Dashboard: React.FC = () => {
  const [deliberations, setDeliberations] = useState<Deliberation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedDeliberation, setSelectedDeliberation] = useState<Deliberation | null>(null);
  const [deleteConfirmDialogOpen, setDeleteConfirmDialogOpen] = useState(false);
  const [hasResponses, setHasResponses] = useState(false);
  const [responsesCount, setResponsesCount] = useState(0);
  const [statusLoading, setStatusLoading] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState<string | null>(null);
  const [duplicateSuccess, setDuplicateSuccess] = useState<string | null>(null);
  const [viewType, setViewType] = useState<ViewPreference['type']>(() => {
    const saved = localStorage.getItem('dashboardView');
    return (saved as ViewPreference['type']) || 'grid';
  });
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, deliberation: Deliberation) => {
    event.stopPropagation(); // Prevent card click event
    setMenuAnchorEl(event.currentTarget);
    setSelectedDeliberation(deliberation);
    console.log('Opening menu for deliberation:', deliberation.id, deliberation.title);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
    if (!deleteConfirmDialogOpen) {
      setSelectedDeliberation(null);
    }
  };

  const handleDeleteConfirmOpen = () => {
    setDeleteConfirmDialogOpen(true);
    setHasResponses(false);
    setResponsesCount(0);
  };

  const handleDeleteConfirmClose = () => {
    setDeleteConfirmDialogOpen(false);
    setSelectedDeliberation(null);
    setHasResponses(false);
    setResponsesCount(0);
  };

  const fetchDeliberations = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication token not found. Please login again.');
        setLoading(false);
        return;
      }
      
      console.log('Fetching deliberations...');
      const response = await apiService.getDeliberations();
      
      console.log('Raw API response:', response);
      
      if (Array.isArray(response.data)) {
        if (response.data.length > 0) {
          console.log('First deliberation object structure:', JSON.stringify(response.data[0], null, 2));
        }
        
        setDeliberations(response.data);
      } else {
        console.error('Invalid response format:', response.data);
        setError('Invalid data format received from server.');
      }
    } catch (err: any) {
      console.error('Error fetching deliberations:', err);
      if (err.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error('Response error data:', err.response.data);
        console.error('Response error status:', err.response.status);
        
        if (err.response.status === 401) {
          setError('Authentication expired. Please login again.');
        } else {
          setError(`Failed to fetch deliberations: ${err.response?.data?.detail || err.message || 'Unknown error'}`);
        }
      } else if (err.request) {
        // The request was made but no response was received
        console.error('Request error:', err.request);
        setError('No response from server. Please check your connection.');
      } else {
        // Something happened in setting up the request that triggered an Error
        setError(`Failed to fetch deliberations: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (deliberationId: string, action: string, event?: React.MouseEvent) => {
    // Prevent default form submission behavior if event is provided
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    
    try {
      setStatusLoading(deliberationId);
      
      let updatedDeliberation;
      
      // Use the appropriate apiService method based on the action
      if (action === 'start' || action === 'launch') {
        const response = await apiService.startDeliberation(deliberationId);
        updatedDeliberation = response.data;
      } else if (action === 'pause') {
        const response = await apiService.pauseDeliberation(deliberationId);
        updatedDeliberation = response.data;
      } else if (action === 'resume') {
        const response = await apiService.resumeDeliberation(deliberationId);
        updatedDeliberation = response.data;
      } else if (action === 'end' || action === 'complete') {
        const response = await apiService.completeDeliberation(deliberationId);
        updatedDeliberation = response.data;
      } else {
        // For any other actions, use apiService method when possible
        try {
          const response = await axios.post(
            `${process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000'}/api/deliberations/${deliberationId}/${action}`,
            {},
            { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
          );
          updatedDeliberation = response.data;
        } catch (error) {
          console.error(`Error with action ${action}:`, error);
          throw error;
        }
      }
      
      // If we got an updated deliberation object back from the API
      // update just that specific object in our state without a full reload
      if (updatedDeliberation) {
        setDeliberations(prevDeliberations => 
          prevDeliberations.map(d => 
            d.id === deliberationId ? {...d, ...updatedDeliberation} : d
          )
        );
      } else {
        // Fallback to full refresh only if needed
        await fetchDeliberations();
      }
    } catch (err) {
      console.error(`Failed to ${action} deliberation:`, err);
      setError(`Failed to ${action} deliberation. Please try again.`);
    } finally {
      setStatusLoading(null);
    }
  };

  const handleDeleteDeliberation = async (forceDelete: boolean = false) => {
    if (!selectedDeliberation) {
      console.error('No deliberation selected for deletion');
      return;
    }

    try {
      setError('');
      if (!localStorage.getItem('token')) {
        throw new Error('No authentication token found');
      }

      console.log('Deleting deliberation:', selectedDeliberation.id);
      
      await apiService.deleteDeliberation(selectedDeliberation.id, forceDelete);
      
      setDeliberations(prevDeliberations => 
        prevDeliberations.filter(d => d.id !== selectedDeliberation.id)
      );
      setDeleteConfirmDialogOpen(false);
      setSelectedDeliberation(null);
    } catch (err: any) {
      console.error('Error deleting deliberation:', err);
      
      if (err.response && err.response.status === 409) {
        // Conflict status - there are responses
        setHasResponses(true);
        // Check both potential locations for the responses_count
        if (err.response.data && (err.response.data.responses_count || err.response.data.detail?.responses_count)) {
          // Get the responses count either directly from data or from data.detail
          const count = err.response.data.responses_count || err.response.data.detail?.responses_count || 0;
          console.log('Response count from API:', count);
          setResponsesCount(count);
        } else {
          // Set a default of 0 if no count provided
          setResponsesCount(0);
          console.log('No response count found in API response:', err.response.data);
        }
      } else {
        setError(`Failed to delete deliberation: ${err.response?.data?.detail || err.message || 'Unknown error'}`);
        setDeleteConfirmDialogOpen(false);
        setSelectedDeliberation(null);
      }
    }
  };

  const handleForceDelete = () => {
    handleDeleteDeliberation(true);
  };

  const handleCopyLink = async (deliberationId: string) => {
    const participationUrl = `${window.location.origin}/participate/${deliberationId}`;
    try {
      await navigator.clipboard.writeText(participationUrl);
      setCopySuccess(deliberationId);
      setTimeout(() => setCopySuccess(null), 3000);
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  const handleDuplicateDeliberation = async () => {
    if (!selectedDeliberation) return;
    
    try {
      const response = await apiService.duplicateDeliberation(selectedDeliberation.id);
      console.log('Deliberation duplicated successfully:', response.data);
      
      // Refresh the deliberations list to show the new duplicate
      await fetchDeliberations();
      
      handleMenuClose();
      
      // Show success message
      setDuplicateSuccess(response.data.title);
      setTimeout(() => setDuplicateSuccess(null), 3000);
    } catch (error: any) {
      console.error('Error duplicating deliberation:', error);
      setError(error.response?.data?.detail || 'Failed to duplicate deliberation');
    }
  };

  const handleViewChange = (
    event: React.MouseEvent<HTMLElement>,
    newView: ViewPreference['type'] | null,
  ) => {
    if (newView !== null) {
      setViewType(newView);
      localStorage.setItem('dashboardView', newView);
    }
  };

  const handleDeliberationClick = (id: string) => {
    navigate(`/deliberation/${id}`);
  };

  useEffect(() => {
    fetchDeliberations();
  }, []);

  // Debug logging - helps diagnose data structure issues
  useEffect(() => {
    if (deliberations.length > 0) {
      console.log('Deliberation sample:', deliberations[0]);
    }
  }, [deliberations]);

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Unknown date';
    
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Invalid date';
    }
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Grid container spacing={3}>
          {[1, 2, 3].map((n) => (
            <Grid item xs={12} sm={6} md={4} key={n}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Skeleton variant="text" height={32} />
                  <Skeleton variant="text" height={24} />
                  <Skeleton variant="text" height={24} />
                </CardContent>
                <CardActions>
                  <Skeleton variant="rectangular" width={100} height={36} />
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  const menuItems = [
    {
      label: 'View Details',
      icon: <BarChartIcon fontSize="small" color="primary" />,
      onClick: () => {
        if (selectedDeliberation) {
          handleDeliberationClick(selectedDeliberation.id);
          handleMenuClose();
        }
      },
      showWhen: () => true,
    },
    {
      label: 'Copy Participation Link',
      icon: <ContentCopyIcon fontSize="small" color="primary" />,
      onClick: () => {
        if (selectedDeliberation) {
          handleCopyLink(selectedDeliberation.id);
          handleMenuClose();
        }
      },
      showWhen: (status: string) => status !== 'draft',
    },
    {
      label: 'Edit Design',
      icon: <EditIcon fontSize="small" color="primary" />,
      onClick: () => {
        if (selectedDeliberation) {
          navigate(`/edit/${selectedDeliberation.id}`);
          handleMenuClose();
        }
      },
      showWhen: () => true,
    },
    {
      label: 'Duplicate',
      icon: <FileCopyIcon fontSize="small" color="primary" />,
      onClick: handleDuplicateDeliberation,
      showWhen: () => true,
    },
    {
      label: 'Delete',
      icon: <DeleteIcon fontSize="small" color="error" />,
      onClick: handleDeleteConfirmOpen,
      showWhen: () => true,
    },
  ];

  const renderGridView = () => {
    return (
      <Grid container spacing={3}>
        {deliberations.map((deliberation) => (
          <Grid item key={deliberation.id} xs={12} sm={6} md={4} lg={4}>
            <Tooltip 
              title="Click to manage this deliberation" 
              placement="top"
              enterDelay={500}
            >
              <Card 
                sx={{ 
                  height: '100%', 
                  display: 'flex', 
                  flexDirection: 'column',
                  borderRadius: 2,
                  transition: 'all 0.3s ease',
                  '&:hover': {
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
                    transform: 'translateY(-4px)'
                  },
                  cursor: 'pointer',
                  position: 'relative'
                }}
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  // Don't navigate if the click was on a button or icon button
                  if (!target.closest('button') && !target.closest('.MuiIconButton-root')) {
                    handleDeliberationClick(deliberation.id);
                  }
                }}
              >
                <Box 
                  sx={{ 
                    position: 'absolute', 
                    top: 12, 
                    right: 12, 
                    zIndex: 1 
                  }}
                >
                  <Chip
                    label={deliberation.status.charAt(0).toUpperCase() + deliberation.status.slice(1)}
                    color={
                      deliberation.status === 'active' ? 'success' :
                      deliberation.status === 'draft' ? 'info' :
                      deliberation.status === 'paused' ? 'warning' :
                      deliberation.status === 'completed' ? 'secondary' : 'default'
                    }
                    size="small"
                    sx={{ fontWeight: 500 }}
                  />
                </Box>
                
                <CardContent sx={{ flexGrow: 1, pb: 1 }}>
                  <Typography 
                    variant="h6" 
                    component="h2" 
                    sx={{ 
                      mb: 1, 
                      fontWeight: 600,
                      display: '-webkit-box',
                      overflow: 'hidden',
                      WebkitBoxOrient: 'vertical',
                      WebkitLineClamp: 2,
                      lineHeight: 1.3,
                      minHeight: '2.6em',
                      pr: 6, // Add right padding to avoid overlap with status chip
                      wordBreak: 'break-word',
                      hyphens: 'auto'
                    }}
                  >
                    {deliberation.title}
                  </Typography>
                  
                  <Typography 
                    variant="body2" 
                    color="text.secondary" 
                    sx={{ 
                      mb: 2,
                      display: '-webkit-box',
                      overflow: 'hidden',
                      WebkitBoxOrient: 'vertical',
                      WebkitLineClamp: 3,
                      height: '4.5em'
                    }}
                  >
                    {deliberation.description || 'No description provided'}
                  </Typography>
                  
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <PeopleAltOutlined fontSize="small" color="action" sx={{ mr: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      {deliberation.response_count || 0} Responses
                    </Typography>
                  </Box>
                  
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <CalendarTodayOutlined fontSize="small" color="action" sx={{ mr: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      Created {formatDate(deliberation.created_at)}
                    </Typography>
                  </Box>
                </CardContent>
                
                <Divider />
                
                <CardActions sx={{ p: 2, pt: 1, pb: 1, justifyContent: 'space-between' }}>
                  <Tooltip title={`${getStatusAction(deliberation.status)?.label} status`}>
                    <span>
                      <Button
                        size="small"
                        variant="outlined"
                        color={
                          deliberation.status === 'active' ? 'warning' :
                          deliberation.status === 'completed' ? 'secondary' : 'success'
                        }
                        startIcon={getStatusAction(deliberation.status)?.icon}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (getStatusAction(deliberation.status) && deliberation.status !== 'completed') {
                            handleStatusChange(deliberation.id, getStatusAction(deliberation.status)!.action, e);
                          }
                        }}
                        disabled={statusLoading === deliberation.id || deliberation.status === 'completed'}
                      >
                        {statusLoading === deliberation.id ? (
                          <CircularProgress size={20} thickness={5} />
                        ) : (
                          getStatusAction(deliberation.status)?.label
                        )}
                      </Button>
                    </span>
                  </Tooltip>
                  
                  <Tooltip title="More options">
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMenuOpen(e, deliberation);
                      }}
                      endIcon={<KeyboardArrowDown />}
                    >
                      Options
                    </Button>
                  </Tooltip>
                </CardActions>
              </Card>
            </Tooltip>
          </Grid>
        ))}
      </Grid>
    );
  };

  const renderListView = () => {
    return (
      <Paper 
        elevation={2} 
        sx={{ 
          borderRadius: 2,
          overflow: 'hidden'
        }}
      >
        <List sx={{ p: 0 }}>
          {deliberations.map((deliberation, index) => (
            <React.Fragment key={deliberation.id}>
              <ListItem 
                alignItems="flex-start"
                sx={{ 
                  px: 3, 
                  py: 2, 
                  cursor: 'pointer',
                  transition: 'background-color 0.2s ease',
                  '&:hover': {
                    backgroundColor: 'rgba(0, 0, 0, 0.04)'
                  }
                }}
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  // Don't navigate if the click was on a button or icon button
                  if (!target.closest('button') && !target.closest('.MuiIconButton-root')) {
                    handleDeliberationClick(deliberation.id);
                  }
                }}
              >
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                      <Typography 
                        variant="h6" 
                        component="span" 
                        sx={{ 
                          fontWeight: 600, 
                          flex: 1,
                          lineHeight: 1.3,
                          wordBreak: 'break-word',
                          hyphens: 'auto'
                        }}
                      >
                        {deliberation.title}
                      </Typography>
                      <Chip
                        label={deliberation.status.charAt(0).toUpperCase() + deliberation.status.slice(1)}
                        color={
                          deliberation.status === 'active' ? 'success' :
                          deliberation.status === 'draft' ? 'info' :
                          deliberation.status === 'paused' ? 'warning' :
                          deliberation.status === 'completed' ? 'secondary' : 'default'
                        }
                        size="small"
                        sx={{ 
                          fontWeight: 500,
                          flexShrink: 0,
                          alignSelf: 'flex-start'
                        }}
                      />
                    </Box>
                  }
                  secondary={
                    <React.Fragment>
                      <Typography
                        component="span"
                        variant="body2"
                        color="text.primary"
                        sx={{ 
                          display: 'block', 
                          mt: 0.5, 
                          mb: 1,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical'
                        }}
                      >
                        {deliberation.description || 'No description provided'}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 3, mt: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <PeopleAltOutlined fontSize="small" color="action" sx={{ mr: 1 }} />
                          <Typography variant="body2" color="text.secondary">
                            {deliberation.response_count || 0} Responses
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <CalendarTodayOutlined fontSize="small" color="action" sx={{ mr: 1 }} />
                          <Typography variant="body2" color="text.secondary">
                            Created {formatDate(deliberation.created_at)}
                          </Typography>
                        </Box>
                      </Box>
                    </React.Fragment>
                  }
                />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ml: 2, justifyContent: 'flex-end' }}>
                  <Tooltip title={`${getStatusAction(deliberation.status)?.label} status`}>
                    <span>
                      <Button
                        size="small"
                        variant="outlined"
                        color={
                          deliberation.status === 'active' ? 'warning' :
                          deliberation.status === 'completed' ? 'secondary' : 'success'
                        }
                        startIcon={getStatusAction(deliberation.status)?.icon}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (getStatusAction(deliberation.status) && deliberation.status !== 'completed') {
                            handleStatusChange(deliberation.id, getStatusAction(deliberation.status)!.action, e);
                          }
                        }}
                        disabled={statusLoading === deliberation.id || deliberation.status === 'completed'}
                      >
                        {statusLoading === deliberation.id ? (
                          <CircularProgress size={20} thickness={5} />
                        ) : (
                          getStatusAction(deliberation.status)?.label
                        )}
                      </Button>
                    </span>
                  </Tooltip>
                  
                  <Tooltip title="More options">
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMenuOpen(e, deliberation);
                      }}
                      endIcon={<KeyboardArrowDown />}
                    >
                      Options
                    </Button>
                  </Tooltip>
                </Box>
              </ListItem>
              {index < deliberations.length - 1 && <Divider />}
            </React.Fragment>
          ))}
        </List>
      </Paper>
    );
  };

  return (
    <Container maxWidth="xl">
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" sx={{ mb: 1, fontWeight: 700 }}>
          My Deliberations
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Create, manage, and analyze your deliberation activities
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Chip 
            label={`${deliberations.length} Deliberations`} 
            color="primary" 
            variant="outlined" 
            sx={{ mr: 1 }}
          />
          
          <Box sx={{ ml: 2, display: { xs: 'none', sm: 'block' } }}>
            <Typography variant="body2" color="text.secondary">
              {deliberations.filter(d => d.status === 'active').length} Active · 
              {deliberations.filter(d => d.status === 'draft').length} Draft · 
              {deliberations.filter(d => d.status === 'completed').length} Completed
            </Typography>
          </Box>
        </Box>
        
        <Box sx={{ display: 'flex', gap: 2 }}>
          <ToggleButtonGroup
            value={viewType}
            exclusive
            onChange={handleViewChange}
            aria-label="view type"
            size="small"
          >
            <ToggleButton value="grid" aria-label="grid view">
              <GridViewIcon />
            </ToggleButton>
            <ToggleButton value="list" aria-label="list view">
              <ViewListIcon />
            </ToggleButton>
          </ToggleButtonGroup>
          <Button
            variant="contained"
            color="primary"
            onClick={() => navigate('/create')}
            startIcon={<AddIcon />}
          >
            Create New
          </Button>
        </Box>
      </Box>

      {deliberations.length === 0 && !loading && !error ? (
        <Paper 
          sx={{ 
            p: 4, 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            textAlign: 'center',
            borderRadius: 2,
            bgcolor: 'rgba(255, 255, 255, 0.8)'
          }}
        >
          <AddIcon sx={{ fontSize: 60, color: 'primary.main', opacity: 0.7, mb: 2 }} />
          <Typography variant="h5" sx={{ mb: 1, fontWeight: 600 }}>
            No deliberations yet
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3, maxWidth: 500 }}>
            Get started by creating your first deliberation. You'll be able to invite participants,
            collect responses, and analyze the results.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={() => navigate('/create')}
            startIcon={<AddIcon />}
            size="large"
          >
            Create Your First Deliberation
          </Button>
        </Paper>
      ) : (
        loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4, flexDirection: 'column', alignItems: 'center' }}>
            <CircularProgress size={50} />
            <Typography variant="body1" sx={{ mt: 2 }}>
              Loading deliberations...
            </Typography>
          </Box>
        ) : error ? (
          <Paper sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Alert 
              severity="error" 
              sx={{ mb: 2 }}
              action={
                <Button 
                  color="inherit" 
                  size="small" 
                  onClick={fetchDeliberations}
                >
                  Retry
                </Button>
              }
            >
              {error}
            </Alert>
            <Typography variant="body2" color="text.secondary">
              If the problem persists, try logging out and back in, or contact support.
            </Typography>
          </Paper>
        ) : (
          viewType === 'grid' ? renderGridView() : renderListView()
        )
      )}

      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
        PaperProps={{
          elevation: 3,
          sx: {
            borderRadius: 2,
            minWidth: 180,
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
          }
        }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        {selectedDeliberation &&
          menuItems
            .filter(item => item.showWhen(selectedDeliberation.status))
            .map((item) => (
              <MenuItem key={item.label} onClick={item.onClick} sx={{ py: 1.5 }}>
                <ListItemIcon>
                  {item.icon}
                </ListItemIcon>
                <ListItemText primary={item.label} />
              </MenuItem>
            ))}
      </Menu>

      <Dialog
        open={deleteConfirmDialogOpen}
        onClose={handleDeleteConfirmClose}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {hasResponses ? "Warning: Deliberation Has Responses" : "Confirm Deletion"}
        </DialogTitle>
        <DialogContent>
          {!hasResponses ? (
            <Typography>
              Are you sure you want to delete "{selectedDeliberation?.title}"? This action cannot be undone.
            </Typography>
          ) : (
            <>
              <Typography sx={{ color: 'error.main', fontWeight: 'bold', mb: 2 }}>
                This deliberation has {responsesCount} {responsesCount === 1 ? 'response' : 'responses'}.
              </Typography>
              <Typography gutterBottom>
                Deleting this deliberation will permanently remove all user responses and data associated with it.
              </Typography>
              <Typography variant="body2" sx={{ mt: 2, fontStyle: 'italic' }}>
                Are you sure you want to delete "{selectedDeliberation?.title}"? This action cannot be undone.
              </Typography>
            </>
          )}
          {error && (
            <Typography color="error" sx={{ mt: 2 }}>
              {error}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDeleteConfirmClose}>Cancel</Button>
          <Button 
            onClick={hasResponses ? handleForceDelete : () => handleDeleteDeliberation(false)} 
            color="error"
            variant="contained"
            startIcon={hasResponses ? <WarningIcon /> : undefined}
          >
            {hasResponses ? "Delete with Responses" : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={copySuccess !== null}
        autoHideDuration={2000}
        onClose={() => setCopySuccess(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success">{copySuccess}</Alert>
      </Snackbar>

      <Snackbar
        open={duplicateSuccess !== null}
        autoHideDuration={3000}
        onClose={() => setDuplicateSuccess(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success">
          Deliberation "{duplicateSuccess}" has been duplicated successfully!
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default Dashboard; 