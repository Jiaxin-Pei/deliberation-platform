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
} from '@mui/icons-material';
import { useAuth } from '../hooks/useAuth';
import axios from 'axios';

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
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [statusLoading, setStatusLoading] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState<string | null>(null);
  const [viewType, setViewType] = useState<ViewPreference['type']>(() => {
    const saved = localStorage.getItem('dashboardView');
    return (saved as ViewPreference['type']) || 'grid';
  });
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, deliberation: Deliberation) => {
    setMenuAnchorEl(event.currentTarget);
    setSelectedDeliberation(deliberation);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
    if (!deleteConfirmOpen) {
      setSelectedDeliberation(null);
    }
  };

  const handleDeleteConfirmOpen = () => {
    setDeleteConfirmOpen(true);
    setMenuAnchorEl(null);
  };

  const handleDeleteConfirmClose = () => {
    setDeleteConfirmOpen(false);
    setSelectedDeliberation(null);
  };

  const fetchDeliberations = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:8000/api/deliberations', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDeliberations(response.data);
    } catch (err) {
      setError('Failed to fetch deliberations');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (deliberationId: string, action: string) => {
    try {
      setStatusLoading(deliberationId);
      const token = localStorage.getItem('token');
      await axios.post(
        `http://localhost:8000/api/deliberations/${deliberationId}/${action}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchDeliberations();
    } catch (err) {
      setError(`Failed to ${action} deliberation`);
    } finally {
      setStatusLoading(null);
    }
  };

  const handleDeleteDeliberation = async () => {
    if (!selectedDeliberation) {
      console.error('No deliberation selected for deletion');
      return;
    }

    try {
      setError(''); // Clear any previous errors
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('No authentication token found');
      }

      console.log('Deleting deliberation:', selectedDeliberation.id);
      
      const response = await axios.delete(
        `http://localhost:8000/api/deliberations/${selectedDeliberation.id}`,
        {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      console.log('Delete response:', response);

      if (response.status === 200 || response.status === 204) {
        // Remove the deleted deliberation from the state
        setDeliberations(prevDeliberations => 
          prevDeliberations.filter(d => d.id !== selectedDeliberation.id)
        );
        // Show success message
        setCopySuccess('Deliberation deleted successfully');
        handleDeleteConfirmClose();
      } else {
        throw new Error(`Unexpected response status: ${response.status}`);
      }
    } catch (err: any) {
      console.error('Delete error:', err);
      const errorMessage = err.response?.data?.detail || err.message || 'Failed to delete deliberation';
      setError(errorMessage);
      // Keep the dialog open if there's an error
      setDeleteConfirmOpen(true);
    }
  };

  const handleCopyLink = async (deliberationId: string) => {
    const participationLink = `${window.location.origin}/participate/${deliberationId}`;
    try {
      await navigator.clipboard.writeText(participationLink);
      setCopySuccess(deliberationId);
      setTimeout(() => setCopySuccess(null), 2000);
    } catch (err) {
      setError('Failed to copy link to clipboard');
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

  useEffect(() => {
    fetchDeliberations();
  }, []);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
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
      label: 'Copy Link',
      icon: <ContentCopyIcon fontSize="small" />,
      onClick: () => {
        if (selectedDeliberation) {
          handleCopyLink(selectedDeliberation.id);
          handleMenuClose();
        }
      },
      showWhen: (status: string) => status === 'active',
    },
    {
      label: 'Delete',
      icon: <DeleteIcon fontSize="small" />,
      onClick: handleDeleteConfirmOpen,
      showWhen: () => true,
    },
  ];

  const renderGridView = () => (
    <Grid container spacing={3}>
      {deliberations.map((deliberation) => (
        <Grid item xs={12} sm={6} md={4} key={deliberation.id}>
          <Card
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              transition: 'transform 0.2s, box-shadow 0.2s',
              '&:hover': {
                transform: 'translateY(-4px)',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)',
              },
              cursor: 'pointer'
            }}
            onClick={(e) => {
              // Prevent navigation if clicking on buttons or icons
              if (
                e.target instanceof Element && 
                (e.target.closest('button') || 
                 e.target.closest('.MuiIconButton-root'))
              ) {
                return;
              }
              navigate(`/results/${deliberation.id}`);
            }}
          >
            <CardContent sx={{ flexGrow: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
                  {deliberation.title}
                </Typography>
                <IconButton 
                  size="small"
                  onClick={(e) => handleMenuOpen(e, deliberation)}
                >
                  <MoreVertIcon />
                </IconButton>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {deliberation.description}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <PeopleIcon fontSize="small" color="action" />
                  <Typography variant="body2" color="text.secondary">
                    {deliberation.participant_count} participants
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <CheckCircleIcon fontSize="small" color="action" />
                  <Typography variant="body2" color="text.secondary">
                    {deliberation.response_count} responses
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ScheduleIcon fontSize="small" color="action" />
                <Typography variant="body2" color="text.secondary">
                  Created {formatDate(deliberation.created_at)}
                </Typography>
              </Box>
              <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="body2" color="text.secondary" sx={{ 
                  overflow: 'hidden', 
                  textOverflow: 'ellipsis', 
                  whiteSpace: 'nowrap',
                  flex: 1
                }}>
                  {`${window.location.origin}/participate/${deliberation.id}`}
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => handleCopyLink(deliberation.id)}
                  sx={{ 
                    color: copySuccess === deliberation.id ? 'success.main' : 'action.active',
                    '&:hover': {
                      backgroundColor: 'action.hover',
                    }
                  }}
                >
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
              </Box>
            </CardContent>
            <CardActions sx={{ p: 2, pt: 0 }}>
              <Button
                size="small"
                startIcon={<EditIcon />}
                onClick={() => navigate(`/manage-deliberation/${deliberation.id}`)}
                sx={{ textTransform: 'none' }}
              >
                Manage
              </Button>
              {getStatusAction(deliberation.status) && (
                <Button
                  size="small"
                  startIcon={statusLoading === deliberation.id ? (
                    <CircularProgress size={20} />
                  ) : (
                    getStatusAction(deliberation.status)?.icon
                  )}
                  onClick={() => handleStatusChange(
                    deliberation.id,
                    getStatusAction(deliberation.status)?.action || ''
                  )}
                  disabled={statusLoading === deliberation.id}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                  }}
                >
                  {getStatusAction(deliberation.status)?.label}
                </Button>
              )}
            </CardActions>
          </Card>
        </Grid>
      ))}
    </Grid>
  );

  const renderListView = () => (
    <List>
      {deliberations.map((deliberation, index) => (
        <ListItem
          key={deliberation.id}
          divider={index < deliberations.length - 1}
          secondaryAction={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Chip
                label={deliberation.status}
                color={getStatusColor(deliberation.status)}
                size="small"
              />
              <IconButton
                edge="end"
                onClick={(event) => handleMenuOpen(event, deliberation)}
              >
                <MoreVertIcon />
              </IconButton>
            </Box>
          }
          sx={{ cursor: 'pointer' }}
          onClick={(e) => {
            // Prevent navigation if clicking on buttons or icons
            if (
              e.target instanceof Element && 
              (e.target.closest('button') || 
               e.target.closest('.MuiIconButton-root'))
            ) {
              return;
            }
            navigate(`/results/${deliberation.id}`);
          }}
        >
          <ListItemText
            primary={deliberation.title}
            secondary={deliberation.description}
          />
        </ListItem>
      ))}
    </List>
  );

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">
          My Deliberations
        </Typography>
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
          >
            Create New
          </Button>
        </Box>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Typography color="error">{error}</Typography>
      ) : deliberations.length === 0 ? (
        <Typography>No deliberations found. Create your first one!</Typography>
      ) : (
        viewType === 'grid' ? renderGridView() : renderListView()
      )}

      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
      >
        {selectedDeliberation &&
          menuItems
            .filter(item => item.showWhen(selectedDeliberation.status))
            .map((item) => (
              <MenuItem key={item.label} onClick={item.onClick}>
                {item.icon}
                <Typography sx={{ ml: 1 }}>{item.label}</Typography>
              </MenuItem>
            ))}
      </Menu>

      <Dialog
        open={deleteConfirmOpen}
        onClose={handleDeleteConfirmClose}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{selectedDeliberation?.title}"? This action cannot be undone.
          </Typography>
          {error && (
            <Typography color="error" sx={{ mt: 2 }}>
              {error}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDeleteConfirmClose}>Cancel</Button>
          <Button 
            onClick={handleDeleteDeliberation} 
            color="error"
            variant="contained"
          >
            Delete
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
    </Container>
  );
};

export default Dashboard; 