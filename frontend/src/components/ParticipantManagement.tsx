import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Checkbox,
  Chip,
  IconButton,
  Tooltip,
  Typography,
  Menu,
  MenuItem,
  Toolbar,
  Select,
  FormControl,
  InputLabel,
  Grid,
  Card,
  CardContent,
  Alert,
  Snackbar,
  CircularProgress,
  Pagination,
  FormControlLabel,
  Switch,
  Divider,
  ListItemIcon,
  ListItemText,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  InputAdornment,
  Fab,
  Autocomplete
} from '@mui/material';
import {
  Add as AddIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  MoreVert as MoreIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
  Download as DownloadIcon,
  Upload as UploadIcon,
  PersonAdd as PersonAddIcon,
  GroupAdd as GroupAddIcon,
  Code as CodeIcon,
  Clear as ClearIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  ExpandMore as ExpandMoreIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  ContentCopy as CopyIcon,
  Email as EmailIcon,
  Settings as SettingsIcon
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import { apiService } from '../utils/api';

interface Participant {
  id: number;
  email: string;
  full_name?: string;
  has_responded: boolean;
  responded_at?: string;
  participation_code?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface ParticipantListResponse {
  participants: Participant[];
  total: number;
  page: number;
  page_size: number;
  has_next: boolean;
  has_previous: boolean;
}

interface CodeGenerationConfig {
  length: number;
  use_letters: boolean;
  use_numbers: boolean;
  use_lowercase: boolean;
  use_uppercase: boolean;
  custom_chars?: string;
  exclude_chars?: string;
}

interface ParticipantManagementProps {
  deliberationId: string;
  onRefresh?: () => void;
}

const ParticipantManagement: React.FC<ParticipantManagementProps> = ({
  deliberationId,
  onRefresh
}) => {
  const { enqueueSnackbar } = useSnackbar();
  
  // State management
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalParticipants, setTotalParticipants] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedParticipants, setSelectedParticipants] = useState<number[]>([]);
  
  // Dialog states
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [openBatchAddDialog, setOpenBatchAddDialog] = useState(false);
  const [openCodeConfigDialog, setOpenCodeConfigDialog] = useState(false);
  const [openBulkActionsDialog, setOpenBulkActionsDialog] = useState(false);
  
  // Search and filter states
  const [searchEmail, setSearchEmail] = useState('');
  const [searchName, setSearchName] = useState('');
  const [searchCode, setSearchCode] = useState('');
  const [filterResponded, setFilterResponded] = useState<boolean | null>(null);
  const [filterActive, setFilterActive] = useState<boolean | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  
  // Form states
  const [batchEmails, setBatchEmails] = useState('');
  const [batchNames, setBatchNames] = useState('');
  const [generateCodes, setGenerateCodes] = useState(true);
  const [codeConfig, setCodeConfig] = useState<CodeGenerationConfig>({
    length: 6,
    use_letters: true,
    use_numbers: true,
    use_lowercase: false,
    use_uppercase: true,
    custom_chars: '',
    exclude_chars: ''
  });
  
  // Email validation states
  const [emailValidationErrors, setEmailValidationErrors] = useState<string[]>([]);
  const [validEmails, setValidEmails] = useState<string[]>([]);
  const [duplicateEmails, setDuplicateEmails] = useState<string[]>([]);
  
  // Menu states
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  
  // Bulk actions states
  const [bulkAction, setBulkAction] = useState<'activate' | 'deactivate' | 'delete' | 'regenerate_codes'>('activate');
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  
  // Load participants
  const loadParticipants = useCallback(async (resetPage = false) => {
    setLoading(true);
    try {
      const page = resetPage ? 1 : currentPage;
      const params: any = {
        page,
        page_size: pageSize
      };
      
      if (searchEmail.trim()) params.email = searchEmail.trim();
      if (searchName.trim()) params.full_name = searchName.trim();
      if (searchCode.trim()) params.participation_code = searchCode.trim();
      if (filterResponded !== null) params.has_responded = filterResponded;
      if (filterActive !== null) params.is_active = filterActive;
      
      const response = await apiService.getParticipants(deliberationId, params);
      
      // Handle both new paginated response format and legacy array format
      if (response.data && typeof response.data === 'object') {
        if (Array.isArray(response.data)) {
          // Legacy format: direct array
          setParticipants(response.data);
          setTotalParticipants(response.data.length);
        } else if (response.data.participants && Array.isArray(response.data.participants)) {
          // New paginated format
          const data: ParticipantListResponse = response.data;
          setParticipants(data.participants);
          setTotalParticipants(data.total);
        } else {
          // Unexpected format
          console.warn('Unexpected API response format:', response.data);
          setParticipants([]);
          setTotalParticipants(0);
        }
      } else {
        // No data or invalid response
        setParticipants([]);
        setTotalParticipants(0);
      }
      
      if (resetPage) setCurrentPage(1);
      
    } catch (error) {
      console.error('Error loading participants:', error);
      enqueueSnackbar('Failed to load participants', { variant: 'error' });
      // Set safe defaults on error
      setParticipants([]);
      setTotalParticipants(0);
    } finally {
      setLoading(false);
    }
  }, [
    deliberationId,
    currentPage,
    pageSize,
    searchEmail,
    searchName,
    searchCode,
    filterResponded,
    filterActive,
    enqueueSnackbar
  ]);
  
  // Load participants on mount and when dependencies change
  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);
  
  // Handle search with debounce
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (currentPage === 1) {
        loadParticipants();
      } else {
        loadParticipants(true);
      }
    }, 500);
    
    return () => clearTimeout(timeoutId);
  }, [searchEmail, searchName, searchCode]);
  
  // Handle filter changes
  useEffect(() => {
    loadParticipants(true);
  }, [filterResponded, filterActive]);
  
  // Handle page changes
  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setCurrentPage(value);
  };
  
  // Handle page size changes
  const handlePageSizeChange = (event: React.ChangeEvent<{ value: unknown }>) => {
    setPageSize(event.target.value as number);
    setCurrentPage(1);
  };
  
  // Handle participant selection
  const handleSelectParticipant = (participantId: number) => {
    setSelectedParticipants(prev => 
      prev.includes(participantId) 
        ? prev.filter(id => id !== participantId)
        : [...prev, participantId]
    );
  };
  
  const handleSelectAll = () => {
    if (selectedParticipants.length === (participants?.length || 0)) {
      setSelectedParticipants([]);
    } else {
      setSelectedParticipants((participants || []).map(p => p.id));
    }
  };
  
  // Email validation utility
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };
  
  const validateBatchEmails = (emailText: string): { valid: string[], invalid: string[], duplicates: string[] } => {
    const emails = emailText.split('\n').map(email => email.trim()).filter(email => email);
    const valid: string[] = [];
    const invalid: string[] = [];
    const duplicates: string[] = [];
    const seen = new Set<string>();
    
    emails.forEach(email => {
      if (!validateEmail(email)) {
        invalid.push(email);
      } else if (seen.has(email.toLowerCase())) {
        duplicates.push(email);
      } else {
        valid.push(email);
        seen.add(email.toLowerCase());
      }
    });
    
    return { valid, invalid, duplicates };
  };
  
  // Real-time email validation
  const handleEmailTextChange = (text: string) => {
    setBatchEmails(text);
    
    if (text.trim()) {
      const validation = validateBatchEmails(text);
      setEmailValidationErrors(validation.invalid);
      setValidEmails(validation.valid);
      setDuplicateEmails(validation.duplicates);
    } else {
      setEmailValidationErrors([]);
      setValidEmails([]);
      setDuplicateEmails([]);
    }
  };
  
  // Helper function to reset batch add dialog
  const resetBatchAddDialog = () => {
    setOpenBatchAddDialog(false);
    setBatchEmails('');
    setBatchNames('');
    setEmailValidationErrors([]);
    setValidEmails([]);
    setDuplicateEmails([]);
  };

  // Handle batch add participants
  const handleBatchAdd = async () => {
    setBulkActionLoading(true);
    try {
      const emails = batchEmails.split('\n').map(email => email.trim()).filter(email => email);
      const names = batchNames.split('\n').map(name => name.trim()).filter(name => name);
      
      if (emails.length === 0) {
        enqueueSnackbar('Please enter at least one email address', { variant: 'error' });
        return;
      }
      
      // Validate emails
      const validation = validateBatchEmails(batchEmails);
      
      if (validation.invalid.length > 0) {
        enqueueSnackbar(
          `Invalid email addresses found: ${validation.invalid.join(', ')}`,
          { variant: 'error' }
        );
        return;
      }
      
      if (validation.duplicates.length > 0) {
        enqueueSnackbar(
          `Duplicate email addresses found: ${validation.duplicates.join(', ')}`,
          { variant: 'error' }
        );
        return;
      }
      
      const data: any = {
        emails: validation.valid,
        generate_codes: generateCodes
      };
      
      if (names.length > 0) {
        data.full_names = names;
      }
      
      if (generateCodes) {
        data.code_config = codeConfig;
      }
      
      const response = await apiService.createParticipantsBatch(deliberationId, data);
      const result = response.data;
      
      if (result.success_count > 0) {
        enqueueSnackbar(
          `Successfully added ${result.success_count} participant${result.success_count > 1 ? 's' : ''}`,
          { variant: 'success' }
        );
        
        if (result.failed_count > 0) {
          enqueueSnackbar(
            `${result.failed_count} participant${result.failed_count > 1 ? 's' : ''} failed to add`,
            { variant: 'warning' }
          );
        }
        
        // Reset form and validation
        resetBatchAddDialog();
        
        // Refresh participants
        await loadParticipants();
        if (onRefresh) onRefresh();
      } else {
        enqueueSnackbar('Failed to add participants', { variant: 'error' });
      }
      
    } catch (error) {
      console.error('Error adding participants:', error);
      enqueueSnackbar('Failed to add participants', { variant: 'error' });
    } finally {
      setBulkActionLoading(false);
    }
  };
  
  // Handle bulk actions
  const handleBulkAction = async () => {
    if (selectedParticipants.length === 0) {
      enqueueSnackbar('Please select participants first', { variant: 'error' });
      return;
    }
    
    setBulkActionLoading(true);
    try {
      let result;
      
      switch (bulkAction) {
        case 'activate':
          result = await apiService.updateParticipantsBatch({
            participant_ids: selectedParticipants,
            updates: { is_active: true }
          });
          break;
          
        case 'deactivate':
          result = await apiService.updateParticipantsBatch({
            participant_ids: selectedParticipants,
            updates: { is_active: false }
          });
          break;
          
        case 'delete':
          result = await apiService.deleteParticipantsBatch(selectedParticipants);
          break;
          
        case 'regenerate_codes':
          result = await apiService.regenerateParticipationCodes({
            participant_ids: selectedParticipants,
            code_config: codeConfig
          });
          break;
          
        default:
          throw new Error('Invalid bulk action');
      }
      
      const data = result.data;
      
      if (data.success_count > 0) {
        const actionText = bulkAction === 'activate' ? 'activated' : 
                          bulkAction === 'deactivate' ? 'deactivated' :
                          bulkAction === 'delete' ? 'deleted' : 'updated';
        
        enqueueSnackbar(
          `Successfully ${actionText} ${data.success_count} participant${data.success_count > 1 ? 's' : ''}`,
          { variant: 'success' }
        );
        
        if (data.failed_count > 0) {
          enqueueSnackbar(
            `${data.failed_count} participant${data.failed_count > 1 ? 's' : ''} failed to ${actionText}`,
            { variant: 'warning' }
          );
        }
        
        // Reset selections and refresh
        setSelectedParticipants([]);
        setOpenBulkActionsDialog(false);
        await loadParticipants();
        if (onRefresh) onRefresh();
      } else {
        enqueueSnackbar('Bulk action failed', { variant: 'error' });
      }
      
    } catch (error) {
      console.error('Error performing bulk action:', error);
      enqueueSnackbar('Bulk action failed', { variant: 'error' });
    } finally {
      setBulkActionLoading(false);
    }
  };
  
  // Handle individual participant actions
  const handleParticipantAction = (action: string, participant: Participant) => {
    setSelectedParticipant(participant);
    setAnchorEl(null);
    
    switch (action) {
      case 'toggle_active':
        handleToggleActive(participant);
        break;
      case 'regenerate_code':
        handleRegenerateCode(participant);
        break;
      case 'copy_code':
        handleCopyCode(participant);
        break;
      case 'delete':
        handleDeleteParticipant(participant);
        break;
    }
  };
  
  const handleToggleActive = async (participant: Participant) => {
    try {
      await apiService.updateParticipant(participant.id.toString(), {
        is_active: !participant.is_active
      });
      
      enqueueSnackbar(
        `Participant ${participant.is_active ? 'deactivated' : 'activated'}`,
        { variant: 'success' }
      );
      
      await loadParticipants();
    } catch (error) {
      console.error('Error toggling participant status:', error);
      enqueueSnackbar('Failed to update participant status', { variant: 'error' });
    }
  };
  
  const handleRegenerateCode = async (participant: Participant) => {
    try {
      await apiService.regenerateParticipationCodes({
        participant_ids: [participant.id],
        code_config: codeConfig
      });
      
      enqueueSnackbar('Participation code regenerated', { variant: 'success' });
      await loadParticipants();
    } catch (error) {
      console.error('Error regenerating participation code:', error);
      enqueueSnackbar('Failed to regenerate participation code', { variant: 'error' });
    }
  };
  
  const handleCopyCode = async (participant: Participant) => {
    if (participant.participation_code) {
      try {
        await navigator.clipboard.writeText(participant.participation_code);
        enqueueSnackbar('Participation code copied to clipboard', { variant: 'success' });
      } catch (error) {
        console.error('Error copying code:', error);
        enqueueSnackbar('Failed to copy participation code', { variant: 'error' });
      }
    }
  };
  
  const handleDeleteParticipant = async (participant: Participant) => {
    try {
      await apiService.deleteParticipant(participant.id.toString());
      enqueueSnackbar('Participant deleted', { variant: 'success' });
      await loadParticipants();
      if (onRefresh) onRefresh();
    } catch (error) {
      console.error('Error deleting participant:', error);
      enqueueSnackbar('Failed to delete participant', { variant: 'error' });
    }
  };
  
  // Clear all filters
  const clearFilters = () => {
    setSearchEmail('');
    setSearchName('');
    setSearchCode('');
    setFilterResponded(null);
    setFilterActive(null);
  };
  
  // Calculate pagination
  const totalPages = Math.ceil(totalParticipants / pageSize);
  const isAllSelected = selectedParticipants.length === (participants?.length || 0) && (participants?.length || 0) > 0;
  const isIndeterminate = selectedParticipants.length > 0 && selectedParticipants.length < (participants?.length || 0);
  
  // Ensure participants is always an array
  const safeParticipants = participants || [];
  
  return (
    <Box>
      {/* Header with actions */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          Participants ({totalParticipants})
        </Typography>
        
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<FilterIcon />}
            onClick={() => setShowFilters(!showFilters)}
            color={showFilters ? 'primary' : 'inherit'}
          >
            Filters
          </Button>
          
          <Button
            variant="outlined"
            startIcon={<PersonAddIcon />}
            onClick={() => setOpenAddDialog(true)}
          >
            Add One
          </Button>
          
          <Button
            variant="contained"
            startIcon={<GroupAddIcon />}
            onClick={() => setOpenBatchAddDialog(true)}
          >
            Add Batch
          </Button>
          
          {selectedParticipants.length > 0 && (
            <Button
              variant="contained"
              color="secondary"
              startIcon={<SettingsIcon />}
              onClick={() => setOpenBulkActionsDialog(true)}
            >
              Bulk Actions ({selectedParticipants.length})
            </Button>
          )}
        </Box>
      </Box>
      
      {/* Filters */}
      {showFilters && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Search & Filter
            </Typography>
            
            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  label="Search by Email"
                  value={searchEmail}
                  onChange={(e) => setSearchEmail(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon />
                      </InputAdornment>
                    )
                  }}
                />
              </Grid>
              
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  label="Search by Name"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon />
                      </InputAdornment>
                    )
                  }}
                />
              </Grid>
              
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  label="Search by Code"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <CodeIcon />
                      </InputAdornment>
                    )
                  }}
                />
              </Grid>
              
              <Grid item xs={12} md={4}>
                <FormControl fullWidth>
                  <InputLabel>Response Status</InputLabel>
                  <Select
                    value={filterResponded === null ? '' : filterResponded.toString()}
                    onChange={(e) => setFilterResponded(
                      e.target.value === '' ? null : e.target.value === 'true'
                    )}
                  >
                    <MenuItem value="">All</MenuItem>
                    <MenuItem value="true">Responded</MenuItem>
                    <MenuItem value="false">Not Responded</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} md={4}>
                <FormControl fullWidth>
                  <InputLabel>Active Status</InputLabel>
                  <Select
                    value={filterActive === null ? '' : filterActive.toString()}
                    onChange={(e) => setFilterActive(
                      e.target.value === '' ? null : e.target.value === 'true'
                    )}
                  >
                    <MenuItem value="">All</MenuItem>
                    <MenuItem value="true">Active</MenuItem>
                    <MenuItem value="false">Inactive</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} md={4}>
                <Button
                  variant="outlined"
                  startIcon={<ClearIcon />}
                  onClick={clearFilters}
                  fullWidth
                  sx={{ height: '56px' }}
                >
                  Clear Filters
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}
      
      {/* Participants table */}
      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={isAllSelected}
                    indeterminate={isIndeterminate}
                    onChange={handleSelectAll}
                  />
                </TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Participation Code</TableCell>
                <TableCell>Responded</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} sx={{ textAlign: 'center', py: 4 }}>
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : safeParticipants.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} sx={{ textAlign: 'center', py: 4 }}>
                    <Typography variant="body1" color="text.secondary">
                      No participants found
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                safeParticipants.map((participant) => (
                  <TableRow key={participant.id} hover>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selectedParticipants.includes(participant.id)}
                        onChange={() => handleSelectParticipant(participant.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <EmailIcon sx={{ mr: 1, color: 'text.secondary' }} />
                        {participant.email}
                      </Box>
                    </TableCell>
                    <TableCell>{participant.full_name || '-'}</TableCell>
                    <TableCell>
                      <Chip
                        label={participant.is_active ? 'Active' : 'Inactive'}
                        color={participant.is_active ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', mr: 1 }}>
                          {participant.participation_code || '-'}
                        </Typography>
                        {participant.participation_code && (
                          <Tooltip title="Copy code">
                            <IconButton
                              size="small"
                              onClick={() => handleCopyCode(participant)}
                            >
                              <CopyIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={participant.has_responded ? 'Yes' : 'No'}
                        color={participant.has_responded ? 'success' : 'default'}
                        size="small"
                        icon={participant.has_responded ? <CheckCircleIcon /> : <CancelIcon />}
                      />
                    </TableCell>
                    <TableCell>
                      {new Date(participant.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <IconButton
                        onClick={(e) => {
                          setAnchorEl(e.currentTarget);
                          setSelectedParticipant(participant);
                        }}
                      >
                        <MoreIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
            <Pagination
              count={totalPages}
              page={currentPage}
              onChange={handlePageChange}
              color="primary"
            />
          </Box>
        )}
      </Paper>
      
      {/* Context menu for individual participants */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
      >
        <MenuItem onClick={() => handleParticipantAction('toggle_active', selectedParticipant!)}>
          <ListItemIcon>
            {selectedParticipant?.is_active ? <VisibilityOffIcon /> : <VisibilityIcon />}
          </ListItemIcon>
          <ListItemText>
            {selectedParticipant?.is_active ? 'Deactivate' : 'Activate'}
          </ListItemText>
        </MenuItem>
        
        <MenuItem onClick={() => handleParticipantAction('regenerate_code', selectedParticipant!)}>
          <ListItemIcon>
            <RefreshIcon />
          </ListItemIcon>
          <ListItemText>Regenerate Code</ListItemText>
        </MenuItem>
        
        <MenuItem onClick={() => handleParticipantAction('copy_code', selectedParticipant!)}>
          <ListItemIcon>
            <CopyIcon />
          </ListItemIcon>
          <ListItemText>Copy Code</ListItemText>
        </MenuItem>
        
        <Divider />
        
        <MenuItem 
          onClick={() => handleParticipantAction('delete', selectedParticipant!)}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon>
            <DeleteIcon color="error" />
          </ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>
      
      {/* Batch Add Dialog */}
      <Dialog 
        open={openBatchAddDialog} 
        onClose={resetBatchAddDialog}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Add Participants in Batch</DialogTitle>
        <DialogContent>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Email Addresses"
                placeholder="Enter email addresses, one per line"
                multiline
                rows={8}
                value={batchEmails}
                onChange={(e) => handleEmailTextChange(e.target.value)}
                helperText={
                  emailValidationErrors.length > 0 || duplicateEmails.length > 0
                    ? `${validEmails.length} valid, ${emailValidationErrors.length} invalid, ${duplicateEmails.length} duplicate`
                    : `${validEmails.length} valid email${validEmails.length === 1 ? '' : 's'} entered`
                }
                error={emailValidationErrors.length > 0 || duplicateEmails.length > 0}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailIcon color={emailValidationErrors.length > 0 || duplicateEmails.length > 0 ? 'error' : 'action'} />
                    </InputAdornment>
                  ),
                }}
              />
              
              {/* Email validation feedback */}
              {emailValidationErrors.length > 0 && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  <Typography variant="body2" fontWeight="bold">Invalid email addresses:</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {emailValidationErrors.join(', ')}
                  </Typography>
                </Alert>
              )}
              
              {duplicateEmails.length > 0 && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  <Typography variant="body2" fontWeight="bold">Duplicate email addresses:</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {duplicateEmails.join(', ')}
                  </Typography>
                </Alert>
              )}
              
              {validEmails.length > 0 && emailValidationErrors.length === 0 && duplicateEmails.length === 0 && (
                <Alert severity="success" sx={{ mt: 1 }}>
                  <Typography variant="body2">
                    {validEmails.length} valid email{validEmails.length === 1 ? '' : 's'} ready to add
                  </Typography>
                </Alert>
              )}
            </Grid>
            
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Full Names (Optional)"
                placeholder="Enter full names, one per line"
                multiline
                rows={8}
                value={batchNames}
                onChange={(e) => setBatchNames(e.target.value)}
                helperText="Enter one name per line, matching the order of emails"
              />
            </Grid>
            
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={generateCodes}
                    onChange={(e) => setGenerateCodes(e.target.checked)}
                  />
                }
                label="Generate participation codes"
              />
            </Grid>
            
            {generateCodes && (
              <Grid item xs={12}>
                <Button
                  variant="outlined"
                  startIcon={<SettingsIcon />}
                  onClick={() => setOpenCodeConfigDialog(true)}
                  fullWidth
                >
                  Configure Code Generation
                </Button>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={resetBatchAddDialog}>Cancel</Button>
          <Button 
            onClick={handleBatchAdd}
            variant="contained"
            disabled={
              bulkActionLoading || 
              validEmails.length === 0 || 
              emailValidationErrors.length > 0 || 
              duplicateEmails.length > 0
            }
          >
            {bulkActionLoading ? <CircularProgress size={24} /> : 'Add Participants'}
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Bulk Actions Dialog */}
      <Dialog 
        open={openBulkActionsDialog} 
        onClose={() => setOpenBulkActionsDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Bulk Actions</DialogTitle>
        <DialogContent>
          <Typography variant="body1" gutterBottom>
            Selected {selectedParticipants.length} participant{selectedParticipants.length > 1 ? 's' : ''}
          </Typography>
          
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>Action</InputLabel>
            <Select
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value as any)}
            >
              <MenuItem value="activate">Activate</MenuItem>
              <MenuItem value="deactivate">Deactivate</MenuItem>
              <MenuItem value="regenerate_codes">Regenerate Codes</MenuItem>
              <MenuItem value="delete">Delete</MenuItem>
            </Select>
          </FormControl>
          
          {bulkAction === 'regenerate_codes' && (
            <Box sx={{ mt: 2 }}>
              <Button
                variant="outlined"
                startIcon={<SettingsIcon />}
                onClick={() => setOpenCodeConfigDialog(true)}
                fullWidth
              >
                Configure Code Generation
              </Button>
            </Box>
          )}
          
          {bulkAction === 'delete' && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              This action cannot be undone. Are you sure you want to delete the selected participants?
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenBulkActionsDialog(false)}>Cancel</Button>
          <Button 
            onClick={handleBulkAction}
            variant="contained"
            disabled={bulkActionLoading}
            color={bulkAction === 'delete' ? 'error' : 'primary'}
          >
            {bulkActionLoading ? <CircularProgress size={24} /> : 'Execute'}
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Code Generation Configuration Dialog */}
      <Dialog 
        open={openCodeConfigDialog} 
        onClose={() => setOpenCodeConfigDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Code Generation Configuration</DialogTitle>
        <DialogContent>
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Code Length"
                type="number"
                inputProps={{ min: 4, max: 32 }}
                value={codeConfig.length}
                onChange={(e) => setCodeConfig({
                  ...codeConfig,
                  length: parseInt(e.target.value) || 6
                })}
              />
            </Grid>
            
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom>
                Character Types
              </Typography>
              
              <FormControlLabel
                control={
                  <Checkbox
                    checked={codeConfig.use_numbers}
                    onChange={(e) => setCodeConfig({
                      ...codeConfig,
                      use_numbers: e.target.checked
                    })}
                  />
                }
                label="Numbers (0-9)"
              />
              
              <FormControlLabel
                control={
                  <Checkbox
                    checked={codeConfig.use_letters}
                    onChange={(e) => setCodeConfig({
                      ...codeConfig,
                      use_letters: e.target.checked
                    })}
                  />
                }
                label="Letters"
              />
              
              {codeConfig.use_letters && (
                <Box sx={{ ml: 3 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={codeConfig.use_uppercase}
                        onChange={(e) => setCodeConfig({
                          ...codeConfig,
                          use_uppercase: e.target.checked
                        })}
                      />
                    }
                    label="Uppercase (A-Z)"
                  />
                  
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={codeConfig.use_lowercase}
                        onChange={(e) => setCodeConfig({
                          ...codeConfig,
                          use_lowercase: e.target.checked
                        })}
                      />
                    }
                    label="Lowercase (a-z)"
                  />
                </Box>
              )}
            </Grid>
            
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Custom Characters (Optional)"
                value={codeConfig.custom_chars || ''}
                onChange={(e) => setCodeConfig({
                  ...codeConfig,
                  custom_chars: e.target.value
                })}
                helperText="If specified, only these characters will be used"
              />
            </Grid>
            
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Exclude Characters (Optional)"
                value={codeConfig.exclude_chars || ''}
                onChange={(e) => setCodeConfig({
                  ...codeConfig,
                  exclude_chars: e.target.value
                })}
                helperText="Characters to exclude from generation"
              />
            </Grid>
            
            <Grid item xs={12}>
              <Alert severity="info">
                Preview: {generateSampleCode(codeConfig)}
              </Alert>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCodeConfigDialog(false)}>Cancel</Button>
          <Button 
            onClick={() => setOpenCodeConfigDialog(false)}
            variant="contained"
          >
            Save Configuration
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

// Helper function to generate sample code preview
const generateSampleCode = (config: CodeGenerationConfig): string => {
  try {
    let chars = '';
    
    if (config.custom_chars) {
      chars = config.custom_chars;
    } else {
      if (config.use_numbers) chars += '0123456789';
      if (config.use_letters) {
        if (config.use_uppercase) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        if (config.use_lowercase) chars += 'abcdefghijklmnopqrstuvwxyz';
      }
    }
    
    if (config.exclude_chars) {
      chars = chars.split('').filter(c => !config.exclude_chars!.includes(c)).join('');
    }
    
    if (!chars) return 'No characters available';
    
    return Array.from({ length: config.length }, () => 
      chars[Math.floor(Math.random() * chars.length)]
    ).join('');
  } catch (error) {
    return 'Invalid configuration';
  }
};

export default ParticipantManagement; 