import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Paper,
  Button,
  Grid,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  Tabs,
  Tab,
  Divider,
  Card,
  CardContent,
  IconButton,
  Tooltip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Avatar,
  LinearProgress,
  Menu,
  MenuItem,
  ListItem,
  ListItemIcon,
  ListItemText,
  List,
  FormControl,
  InputLabel,
  Select,
  FormHelperText,
  SelectChangeEvent,
  RadioGroup,
  FormControlLabel,
  Radio,
  Checkbox,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Stack
} from '@mui/material';
import {
  Edit as EditIcon,
  Add as AddIcon,
  Person as PersonIcon,
  Public as PublicIcon,
  Group as GroupIcon,
  FormatListBulleted as ModulesIcon,
  BarChart as AnalyticsIcon,
  Settings as SettingsIcon,
  Mail as InviteIcon,
  PlayArrow as StartIcon,
  Pause as PauseIcon,
  Stop as StopIcon,
  Link as ShareIcon,
  ArrowBack as BackIcon,
  MoreVert as MoreIcon,
  CloudDownload as DownloadIcon,
  GroupAdd as GroupAddIcon,
  AssessmentOutlined as AnalyticsOutlinedIcon,
  ExpandMore as ExpandMoreIcon,
  PieChartOutlined as PieChartIcon,
  TimelineOutlined as LineChartIcon,
  StackedBarChartOutlined as StackedBarChartIcon,
  BubbleChartOutlined as BubbleChartIcon,
  ViewModule as SpaceIcon,
  Description as YamlIcon,
  PictureAsPdf as PdfIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  ZAxis,
  AreaChart,
  Area
} from 'recharts';
import axios from 'axios';
import { apiService } from '../utils/api';
import { useSnackbar } from 'notistack';
import ParticipantManagement from '../components/ParticipantManagement';

interface Deliberation {
  id: string;
  title: string;
  description: string;
  status: string;
  config: {
    modules: any[];
    totalPages: number;
    space?: {
      enabled: boolean;
      title: string;
      description: string;
      modules: any[];
      accessControl: {
        type: 'public' | 'group_code' | 'individual_participation_code';
        groups: Array<{
          id: string;
          name: string;
          code: string;
        }>;
      };
    };
  };
  created_at: string;
  updated_at: string;
  response_count?: number;
}

interface Response {
  id: number;
  deliberation_id: string;
  session_id: string;
  vote: string;
  opinion_text: string;
  created_at: string;
  updated_at: string;
  response_metadata: Record<string, any>;
  is_flagged?: boolean;
  flagged_by?: number | null;
  flagged_at?: string | null;
  flag_reason?: string | null;
}

interface Participant {
  id: string;
  email: string;
  full_name?: string;
  has_responded: boolean;
  responded_at?: string;
  participation_code: string;
  is_active: boolean;
}

enum TabOption {
  OVERVIEW = 0,
  RESPONSES = 1,
  PARTICIPANTS = 2,
  MODULES = 3,
  SETTINGS = 4,
  ANALYTICS = 5,
  MODERATION = 6,
  SPACE = 7
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#9370DB', '#FF6B6B'];

// Chart type options for analytics
enum ChartType {
  BAR = 'bar',
  PIE = 'pie',
  LINE = 'line',
  SCATTER = 'scatter',
  AREA = 'area'
}

const DeliberationDashboard: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // Helper function to generate display names for modules, including descriptions when titles are duplicated
  const getModuleDisplayName = (modules: any[], currentModule: any) => {
    const modulesWithSameTitle = modules.filter(m => 
      m.title === currentModule.title && m.type !== 'plaintext'
    );
    
    // If there are multiple modules with the same title, include description
    if (modulesWithSameTitle.length > 1 && currentModule.description) {
      return `${currentModule.title}: ${currentModule.description}`;
    }
    
    return currentModule.title || currentModule.id;
  };
  const { enqueueSnackbar } = useSnackbar();
  
  // State variables
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [responses, setResponses] = useState<Response[]>([]);
  const [totalResponseCount, setTotalResponseCount] = useState<number>(0);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(TabOption.OVERVIEW);
  const [actionLoading, setActionLoading] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  
  // Dialog states
  const [openInviteDialog, setOpenInviteDialog] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState('');
  
  // End confirmation dialog state
  const [openEndConfirmDialog, setOpenEndConfirmDialog] = useState(false);
  
  // Copy link state
  const [linkCopied, setLinkCopied] = useState(false);
  
  // Menu state
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  
  // Time period state for temporal chart
  const [timePeriod, setTimePeriod] = useState<'hours' | 'days' | 'weeks' | 'all'>('all');
  
  // Analytics state
  const [selectedModule, setSelectedModule] = useState<string>('');
  const [chartType, setChartType] = useState<ChartType>(ChartType.BAR);
  const [analyticsData, setAnalyticsData] = useState<any[]>([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  
  // Moderation state
  const [flaggedResponses, setFlaggedResponses] = useState<Response[]>([]);
  const [loadingFlaggedResponses, setLoadingFlaggedResponses] = useState(false);
  const [moderationError, setModerationError] = useState('');
  const [flaggingResponse, setFlaggingResponse] = useState<number | null>(null);
  const [unflaggingResponse, setUnflaggingResponse] = useState<number | null>(null);
  const [flagDialog, setFlagDialog] = useState({ open: false, responseId: null as number | null, responseText: '' });
  const [flagReason, setFlagReason] = useState('');
  const [reasonDialog, setReasonDialog] = useState({ open: false, responseId: null as number | null, currentReason: '' });
  const [selectedModerationModule, setSelectedModerationModule] = useState<string>('');
  const [moderationSheet, setModerationSheet] = useState({ open: false, response: null as Response | null });
  const [moduleResponses, setModuleResponses] = useState<Array<{ response: Response; moduleContent: any }>>([]);
  const [showFlaggedOnly, setShowFlaggedOnly] = useState(false);
  
  // Response selection and deletion state
  const [selectedResponses, setSelectedResponses] = useState<Set<number>>(new Set());
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState({ open: false, responseIds: [] as number[] });
  const [deletingResponses, setDeletingResponses] = useState(false);
  
  // Fetch data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        
        // Fetch deliberation details
        const deliberationResponse = await apiService.getDeliberation(id || '');
        setDeliberation(deliberationResponse.data);
        
        // Fetch participants
        try {
          const participantsResponse = await apiService.getParticipants(id || '');
          setParticipants(participantsResponse.data.participants || []);
        } catch (err) {
          console.error("Failed to fetch participants:", err);
          setParticipants([]);
        }
        
        // Fetch responses (limited to 100 for display purposes)
        try {
          const responsesResponse = await apiService.getResponses(id || '');
          setResponses(responsesResponse.data || []);
          
          // Add detailed logging for diagnosis
          console.log('Response data:', responsesResponse.data);
          console.log('Limited responses count:', responsesResponse.data?.length || 0);
        } catch (err) {
          console.error("Failed to fetch responses:", err);
          setResponses([]);
        }

        // Fetch total response count separately (not limited)
        try {
          const responseCountResponse = await apiService.getResponseCount(id || '');
          setTotalResponseCount(responseCountResponse.data?.total_responses || 0);
          
          console.log('Total response count:', responseCountResponse.data?.total_responses || 0);
          console.log('Participant data:', participants);
          console.log('Participants with responses:', participants.filter(p => p.has_responded).length);
          console.log('Total participants count:', participants.length);
        } catch (err) {
          console.error("Failed to fetch response count:", err);
          setTotalResponseCount(0);
        }
      } catch (err) {
        console.error("Failed to fetch deliberation:", err);
        setError('Failed to load deliberation data. Please try again.');
      } finally {
        setLoading(false);
        
        // Add comprehensive logging after all data is loaded
        setTimeout(() => {
          console.log('====== DELIBERATION DASHBOARD DATA DIAGNOSIS ======');
          console.log('Deliberation:', deliberation);
          console.log('Response count from API:', totalResponseCount);
          console.log('Participants with responses:', (participants || []).filter(p => p.has_responded).length);
          console.log('Total participants count:', (participants || []).length);
          console.log('Participant count from API:', (participants || []).length);
          console.log('Participants with "has_responded" flag:', (participants || []).filter(p => p.has_responded).length);
          
          // Check if each response has a corresponding participant
          const responseSessionIds = responses.map(r => r.session_id);
          console.log('Unique session IDs in responses:', new Set(responseSessionIds).size);
          
          // Check for inconsistencies
          if ((participants || []).filter(p => p.has_responded).length !== totalResponseCount) {
            console.warn('⚠️ INCONSISTENCY DETECTED: Participant has_responded count does not match responses length');
          }
        }, 1000);
      }
    };
    
    if (id) {
    fetchData();
    }
  }, [id]);
  
  // Status management functions
  const handleStatusChange = async (action: string, event?: React.MouseEvent) => {
    // Prevent default form submission behavior if event is provided
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    
    // Show confirmation dialog for the end/complete action
    if (action === 'complete' || action === 'end') {
      setOpenEndConfirmDialog(true);
      return;
    }
    
    if (!id) return;
    
    try {
      setActionLoading(action);
      
      let updatedDeliberation;
      
      // Use the appropriate apiService method based on the action
      if (action === 'start') {
        const response = await apiService.startDeliberation(id);
        updatedDeliberation = response.data;
      } else if (action === 'pause') {
        const response = await apiService.pauseDeliberation(id);
        updatedDeliberation = response.data;
      } else if (action === 'resume') {
        const response = await apiService.resumeDeliberation(id);
        updatedDeliberation = response.data;
      } else if (action === 'complete' || action === 'end') {
        const response = await apiService.completeDeliberation(id);
        updatedDeliberation = response.data;
      } else {
        // For any other actions, use a generic post with the action name
        try {
          const response = await axios.post(
            `${process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000'}/api/deliberations/${id}/${action}`,
            {},
            { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
          );
          updatedDeliberation = response.data;
        } catch (error) {
          console.error(`Error with action ${action}:`, error);
          throw error;
        }
      }
      
      // Update only the deliberation state with the returned data
      // This avoids unnecessary fetches and prevents page flashing
      if (updatedDeliberation) {
        setDeliberation(updatedDeliberation);
      } else {
        // Fallback to a full fetch only if no data was returned
        const response = await apiService.getDeliberation(id);
        setDeliberation(response.data);
      }
      
      setSuccessMessage(`Deliberation ${action} successful!`);
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error(`Failed to ${action} deliberation:`, err);
      setError(`Failed to ${action} deliberation. Please try again.`);
    } finally {
      setActionLoading('');
    }
  };
  
  // Handle the confirmation to end a deliberation
  const handleEndConfirmation = async () => {
    if (!id) return;
    
    try {
      setActionLoading('complete');
      setOpenEndConfirmDialog(false);
      
      // Use the completeDeliberation function which targets the correct endpoint
      const response = await apiService.completeDeliberation(id);
      
      // Update with the returned data
      if (response && response.data) {
        setDeliberation(response.data);
        setSuccessMessage('Deliberation ended successfully!');
      } else {
        // Fallback to a full fetch only if no data was returned
        const refreshResponse = await apiService.getDeliberation(id);
        setDeliberation(refreshResponse.data);
        setSuccessMessage('Deliberation ended successfully!');
      }
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error(`Failed to end deliberation:`, err);
      setError(`Failed to end deliberation. Please try again.`);
    } finally {
      setActionLoading('');
    }
  };
  
  // Invite participant
  const handleInviteParticipant = async () => {
    if (!id || !inviteEmail.trim()) return;
    
    setInviteLoading(true);
    setInviteError('');
    
    try {
      await apiService.inviteParticipants(id, [inviteEmail]);
      
      // Refresh participants list
      const response = await apiService.getParticipants(id);
      setParticipants(response.data.participants || []);
      
      setInviteEmail('');
      setOpenInviteDialog(false);
      setSuccessMessage('Invitation sent successfully!');
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      console.error('Failed to invite participant:', err);
      setInviteError(err.response?.data?.detail || 'Failed to send invitation. Please try again.');
    } finally {
      setInviteLoading(false);
    }
  };
  
  // Copy participation link
  const handleCopyLink = async () => {
    const participationLink = `${window.location.origin}/participate/${id}`;
    try {
      await navigator.clipboard.writeText(participationLink);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link:", err);
      setError('Failed to copy link to clipboard');
    }
  };
  
  // Menu handlers
  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setMenuAnchorEl(event.currentTarget);
  };
  
  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };
  
  // Tab change handler
  const handleTabChange = (event: React.SyntheticEvent, newValue: TabOption) => {
    setActiveTab(newValue);
  };
  
  // Response data preparation for charts
  const prepareResponseData = () => {
    if (!responses.length) return [];
    
    const voteCountMap: Record<string, number> = {};
    
    responses.forEach(response => {
      const vote = response.vote;
      voteCountMap[vote] = (voteCountMap[vote] || 0) + 1;
    });
    
    return Object.entries(voteCountMap).map(([name, value]) => ({ name, value }));
  };
  
  const prepareTemporalResponseData = () => {
    if (!responses.length) return [];
    
    const now = new Date();
    let timeUnit: string;
    let timeRange: number;
    let groupingFn: (date: Date) => string;
    let cutoffDate: Date;
    
    switch (timePeriod) {
      case 'hours':
        timeUnit = 'hour';
        timeRange = 24; // Last 24 hours
        cutoffDate = new Date(now.getTime() - (24 * 60 * 60 * 1000));
        groupingFn = (date: Date) => {
          const hour = date.getHours();
          return `${hour}:00`;
        };
        break;
      case 'days':
        timeUnit = 'day';
        timeRange = 7; // Last 7 days
        cutoffDate = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
        groupingFn = (date: Date) => {
          return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        };
        break;
      case 'weeks':
        timeUnit = 'week';
        timeRange = 12; // Last 12 weeks
        cutoffDate = new Date(now.getTime() - (12 * 7 * 24 * 60 * 60 * 1000));
        groupingFn = (date: Date) => {
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          return `Week of ${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
        };
        break;
      case 'all':
        // For 'all' mode, determine the best time unit based on the response span
        if (responses.length === 0) {
          return [];
        }
        
        const responseDates = responses.map(r => new Date(r.created_at));
        const earliestDate = new Date(Math.min(...responseDates.map(d => d.getTime())));
        const latestDate = new Date(Math.max(...responseDates.map(d => d.getTime())));
        const spanInDays = (latestDate.getTime() - earliestDate.getTime()) / (1000 * 60 * 60 * 24);
        
        // Determine appropriate grouping based on span
        if (spanInDays <= 2) {
          // Less than 2 days: group by hour
          timeUnit = 'hour';
          groupingFn = (date: Date) => {
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + 
                   ' ' + date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
          };
        } else if (spanInDays <= 60) {
          // Less than 2 months: group by day
          timeUnit = 'day';
          groupingFn = (date: Date) => {
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          };
        } else if (spanInDays <= 365) {
          // Less than 1 year: group by week
          timeUnit = 'week';
          groupingFn = (date: Date) => {
            const weekStart = new Date(date);
            weekStart.setDate(date.getDate() - date.getDay());
            return `Week of ${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
          };
        } else {
          // More than 1 year: group by month
          timeUnit = 'month';
          groupingFn = (date: Date) => {
            return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
          };
        }
        
        // For 'all' mode, we don't need cutoffDate filtering - use all responses
        cutoffDate = earliestDate;
        timeRange = 0; // Not used for 'all' mode
        break;
      default:
        timeUnit = 'day';
        timeRange = 7;
        cutoffDate = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
        groupingFn = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }

    // Handle 'all' mode differently - use all responses and create dynamic buckets
    if (timePeriod === 'all') {
      // For 'all' mode, group all responses by their dates
      const timeBuckets: Record<string, number> = {};
      const labelToDate: Record<string, Date> = {};
      
      responses.forEach(response => {
        const responseDate = new Date(response.created_at);
        const label = groupingFn(responseDate);
        timeBuckets[label] = (timeBuckets[label] || 0) + 1;
        
        // Keep track of the earliest date for each label for sorting
        if (!labelToDate[label] || responseDate < labelToDate[label]) {
          labelToDate[label] = responseDate;
        }
      });
      
      // Sort the labels chronologically using the stored dates
      const sortedLabels = Object.keys(timeBuckets).sort((a, b) => {
        return labelToDate[a].getTime() - labelToDate[b].getTime();
      });
      
      return sortedLabels.map(label => ({
        name: label,
        value: timeBuckets[label]
      }));
    }

    // Check if there are any responses within the selected time period
    const responsesInPeriod = responses.filter(response => {
      const responseDate = new Date(response.created_at);
      return responseDate >= cutoffDate;
    });

    // If no responses in the selected time period, return empty array
    if (responsesInPeriod.length === 0) {
      return [];
    }
    
    // Create time buckets for fixed time periods
    const timeBuckets: Record<string, number> = {};
    const timeLabels: string[] = [];
    
    for (let i = timeRange - 1; i >= 0; i--) {
      const timePoint = new Date(now);
      
      switch (timePeriod) {
        case 'hours':
          timePoint.setHours(now.getHours() - i);
          break;
        case 'days':
          timePoint.setDate(now.getDate() - i);
          break;
        case 'weeks':
          timePoint.setDate(now.getDate() - (i * 7));
          break;
      }
      
      const label = groupingFn(timePoint);
      timeLabels.push(label);
      timeBuckets[label] = 0;
    }
    
    // Count responses in each time bucket (only those within the period)
    responsesInPeriod.forEach(response => {
      const responseDate = new Date(response.created_at);
      const label = groupingFn(responseDate);
      
      if (timeBuckets[label] !== undefined) {
        timeBuckets[label]++;
      }
    });
    
    // Convert to chart data format
    return timeLabels.map(label => ({
      name: label,
      value: timeBuckets[label]
    }));
  };
  
  // Function to format module status information
  const formatModuleStatus = (moduleStatus: Record<string, any>): string => {
    if (!moduleStatus) return 'No status data';
    
    const statusSummary: string[] = [];
    
    Object.values(moduleStatus).forEach((status: any) => {
      if (status && typeof status === 'object') {
        const moduleTitle = status.title || status.id || 'Unknown';
        
        if (!status.isVisible) {
          statusSummary.push(`${moduleTitle}: Hidden`);
        } else if (status.isDisabled) {
          statusSummary.push(`${moduleTitle}: Disabled`);
        } else {
          statusSummary.push(`${moduleTitle}: Visible`);
        }
      }
    });
    
    return statusSummary.length > 0 ? statusSummary.join('; ') : 'All modules visible';
  };
  
  // Helper function to render different types of module values
  const renderModuleValue = (value: any, moduleType: string): React.ReactNode => {
    if (value === undefined || value === null) {
      return <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>No response</Typography>;
    }

    // Handle different module types
    switch (moduleType) {
      case 'text':
        // Return text with ellipsis if too long
        return typeof value === 'string' 
          ? (value.length > 50 
              ? <Tooltip title={value}><Typography>{value.substring(0, 50)}...</Typography></Tooltip> 
              : value)
          : String(value);

      case 'likert':
        // For Likert scale, show as a rating bar
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography>{value}</Typography>
            <Box sx={{ 
              width: '100px', 
              height: '8px', 
              bgcolor: 'grey.200', 
              borderRadius: 1,
              position: 'relative',
              overflow: 'hidden'
            }}>
              <Box sx={{ 
                position: 'absolute',
                height: '100%',
                bgcolor: 'primary.main',
                width: `${(Number(value) / 5) * 100}%`, // Assuming 5 is max
                borderRadius: 1
              }} />
            </Box>
          </Box>
        );

      case 'select':
        // For select, handle both single and multiple select
        if (Array.isArray(value)) {
          // Multiple select - show as chips
          return (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {value.length === 0 
                ? <Typography variant="body2" color="text.secondary">None selected</Typography>
                : value.map((item, index) => (
                    <Chip 
                      key={index} 
                      label={item} 
                      size="small" 
                      sx={{ maxWidth: '150px', fontSize: '0.75rem' }}
                    />
                  ))
              }
            </Box>
          );
        } else {
          // Single select
          return value 
            ? <Chip label={value} size="small" sx={{ maxWidth: '150px' }} />
            : <Typography variant="body2" color="text.secondary">Not selected</Typography>;
        }

      case 'vote':
        // For vote modules, show vote and comment
        return (
          <Box>
            <Chip 
              label={value.vote || "No vote"} 
              size="small" 
              color="primary" 
              variant="outlined"
              sx={{ mb: 1 }}
            />
            {value.comment && (
              <Typography variant="body2" sx={{ fontStyle: 'italic' }}>
                "{value.comment.length > 30 ? `${value.comment.substring(0, 30)}...` : value.comment}"
              </Typography>
            )}
          </Box>
        );

      case 'distribution':
        // For distribution, show a simplified representation
        return (
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Typography variant="body2">
              Position: {value.position !== undefined ? value.position : 'Not set'}
            </Typography>
          </Box>
        );

      case 'ai_chatbot':
        // For AI chatbot, show conversation length and message timestamps
        if (value.messages && Array.isArray(value.messages)) {
          const userMessageCount = value.messages.filter((m: any) => m.role === 'user').length;
          const messagesWithTimestamps = value.messages.filter((m: any) => m.timestamp && m.role !== 'system');
          
          return (
            <Tooltip title={
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 'bold', mb: 1 }}>Message Timeline:</Typography>
                {messagesWithTimestamps.length > 0 ? (
                  messagesWithTimestamps.map((msg: any, idx: number) => (
                    <Typography key={idx} variant="body2" sx={{ fontSize: '0.75rem' }}>
                      {msg.role === 'user' ? '👤' : '🤖'} {new Date(msg.timestamp).toLocaleTimeString()}
                    </Typography>
                  ))
                ) : (
                  <Typography variant="body2" sx={{ fontSize: '0.75rem' }}>No timestamps available</Typography>
                )}
              </Box>
            }>
              <Box sx={{ cursor: 'pointer' }}>
                <Typography variant="body2">
                  {userMessageCount} user message{userMessageCount !== 1 ? 's' : ''}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                  {value.messages.length} total messages
                </Typography>
                {messagesWithTimestamps.length > 0 && (
                  <Typography variant="body2" color="primary" sx={{ fontSize: '0.75rem' }}>
                    Click for timeline
                  </Typography>
                )}
              </Box>
            </Tooltip>
          );
        }
        return 'No conversation';

      case 'comment_voting':
        // For comment voting, show vote summary
        if (typeof value === 'object' && value !== null) {
          const voteEntries = Object.entries(value).filter(([key]) => !key.startsWith('_'));
          
          if (voteEntries.length === 0) {
            return <Typography variant="body2" color="text.secondary">No votes</Typography>;
          }

          const voteCounts = { approve: 0, disapprove: 0, pass: 0 };
          voteEntries.forEach(([_, voteData]: [string, any]) => {
            if (voteData && typeof voteData === 'object' && voteData.type) {
              voteCounts[voteData.type as keyof typeof voteCounts] = (voteCounts[voteData.type as keyof typeof voteCounts] || 0) + 1;
            }
          });

          return (
            <Tooltip title={
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 'bold', mb: 1 }}>Vote Details:</Typography>
                <Typography variant="body2" sx={{ fontSize: '0.75rem' }}>
                  {voteCounts.approve} Approve, {voteCounts.disapprove} Disapprove, {voteCounts.pass} Pass
                </Typography>
                <Typography variant="body2" sx={{ fontSize: '0.75rem', mt: 1 }}>
                  Total: {voteEntries.length} votes
                </Typography>
              </Box>
            }>
              <Box sx={{ cursor: 'pointer' }}>
                <Typography variant="body2">
                  {voteEntries.length} vote{voteEntries.length !== 1 ? 's' : ''}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                  {voteCounts.approve}A {voteCounts.disapprove}D {voteCounts.pass}P
                </Typography>
              </Box>
            </Tooltip>
          );
        }
        return <Typography variant="body2" color="text.secondary">No votes</Typography>;

      default:
        // For any other type, convert to string
        if (typeof value === 'object') {
          return (
            <Tooltip title={JSON.stringify(value, null, 2)}>
              <Button size="small" variant="outlined" sx={{ fontSize: '0.75rem' }}>
                View Data
              </Button>
            </Tooltip>
          );
        }
        return String(value);
    }
  };
  
  // Analytics functions
  const handleModuleSelect = (event: SelectChangeEvent) => {
    const moduleId = event.target.value;
    setSelectedModule(moduleId);
    if (moduleId) {
      generateAnalyticsData(moduleId);
    } else {
      setAnalyticsData([]);
    }
  };
  
  const handleChartTypeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setChartType(event.target.value as ChartType);
  };
  
  const generateAnalyticsData = (moduleId: string) => {
    if (!responses.length || !moduleId) return;
    
    setLoadingAnalytics(true);
    setAnalyticsError('');
    
    try {
      // Find the module to understand its type
      const selectedModuleConfig = deliberation?.config?.modules.find(m => m.id === moduleId);
      
      if (!selectedModuleConfig) {
        setAnalyticsError('Module configuration not found');
        setLoadingAnalytics(false);
        return;
      }
      
      // Process data based on module type
      let processedData: any[] = [];
      
      switch (selectedModuleConfig.type) {
        case 'text':
          // For text modules, show response count and maybe word cloud data in the future
          processedData = [
            { name: 'Responses', value: responses.filter(r => r.response_metadata?.[moduleId]).length },
            { name: 'No Response', value: responses.filter(r => !r.response_metadata?.[moduleId]).length }
          ];
          break;
          
        case 'likert':
          // For Likert scale, show distribution of ratings
          const likertValues: Record<string, number> = {};
          
          // Get the actual steps from the module configuration
          const steps = (selectedModuleConfig as any).steps || 5;
          const minLabel = (selectedModuleConfig as any).minLabel || 'Strongly Disagree';
          const maxLabel = (selectedModuleConfig as any).maxLabel || 'Strongly Agree';
          
          // Initialize all possible Likert values based on actual steps
          for (let i = 1; i <= steps; i++) {
            likertValues[i.toString()] = 0;
          }
          
          // Count occurrences of each value
          responses.forEach(response => {
            const value = response.response_metadata?.[moduleId];
            if (value !== undefined && value !== null) {
              likertValues[value.toString()] = (likertValues[value.toString()] || 0) + 1;
            }
          });
          
          // Convert to array format for charts with meaningful labels
          processedData = Object.entries(likertValues)
            .map(([rating, count]) => {
              const numRating = parseInt(rating);
              let displayName = rating;
              
              // Add meaningful labels for min/max values
              if (numRating === 1) {
                displayName = `1 (${minLabel.replace(/<[^>]*>/g, '')})`;
              } else if (numRating === steps) {
                displayName = `${steps} (${maxLabel.replace(/<[^>]*>/g, '')})`;
              }
              
              return {
                name: displayName,
                value: count,
                sortOrder: numRating // Keep numeric order for sorting
              };
            })
            .sort((a, b) => a.sortOrder - b.sortOrder); // Sort by Likert scale order
          break;
          
        case 'select':
          // For select modules, show distribution of selected options
          const selectValues: Record<string, number> = {};
          
          responses.forEach(response => {
            const value = response.response_metadata?.[moduleId];
            
            if (Array.isArray(value)) {
              // Handle multi-select
              value.forEach(option => {
                selectValues[option] = (selectValues[option] || 0) + 1;
              });
            } else if (value) {
              // Handle single select
              selectValues[value] = (selectValues[value] || 0) + 1;
            }
          });
          
          processedData = Object.entries(selectValues).map(([option, count]) => ({
            name: option,
            value: count
          }));
          break;
          
        case 'vote':
          // For vote modules, show distribution of votes
          const voteValues: Record<string, number> = {};
          
          responses.forEach(response => {
            const voteData = response.response_metadata?.[moduleId];
            if (voteData && voteData.vote) {
              voteValues[voteData.vote] = (voteValues[voteData.vote] || 0) + 1;
            }
          });
          
          processedData = Object.entries(voteValues).map(([vote, count]) => ({
            name: vote,
            value: count
          }));
          break;
          
        case 'distribution':
          // For distribution modules, show distribution of positions
          const positions: number[] = [];
          
          responses.forEach(response => {
            const distData = response.response_metadata?.[moduleId];
            if (distData && distData.position !== undefined) {
              positions.push(distData.position);
            }
          });
          
          // Group positions into buckets for better visualization
          const bucketSize = 10; // 0-10, 11-20, etc.
          const buckets: Record<string, number> = {};
          
          positions.forEach(position => {
            const bucketIndex = Math.floor(position / bucketSize);
            const bucketName = `${bucketIndex * bucketSize}-${(bucketIndex + 1) * bucketSize - 1}`;
            buckets[bucketName] = (buckets[bucketName] || 0) + 1;
          });
          
          processedData = Object.entries(buckets).map(([range, count]) => ({
            name: range,
            value: count
          }));
          break;
          
        case 'ai_chatbot':
          // For AI chatbot, show message counts or sentiment analysis in the future
          const messageCounts: Record<string, number> = {
            'No messages': 0,
            '1-2 messages': 0,
            '3-5 messages': 0,
            '6+ messages': 0
          };
          
          responses.forEach(response => {
            const chatData = response.response_metadata?.[moduleId];
            if (!chatData || !chatData.messages || !Array.isArray(chatData.messages)) {
              messageCounts['No messages']++;
            } else {
              const userMsgCount = chatData.messages.filter((m: any) => m.role === 'user').length;
              
              if (userMsgCount <= 0) {
                messageCounts['No messages']++;
              } else if (userMsgCount <= 2) {
                messageCounts['1-2 messages']++;
              } else if (userMsgCount <= 5) {
                messageCounts['3-5 messages']++;
              } else {
                messageCounts['6+ messages']++;
              }
            }
          });
          
          processedData = Object.entries(messageCounts)
            .filter(([_, count]) => count > 0) // Only include categories with data
            .map(([range, count]) => ({
              name: range,
              value: count
            }));
          break;
          
        default:
          // For other module types
          processedData = [
            { name: 'Responses', value: responses.filter(r => r.response_metadata?.[moduleId]).length },
            { name: 'No Response', value: responses.filter(r => !r.response_metadata?.[moduleId]).length }
          ];
      }
      
      setAnalyticsData(processedData);
    } catch (error) {
      console.error('Error generating analytics data:', error);
      setAnalyticsError('Failed to generate analytics data');
    } finally {
      setLoadingAnalytics(false);
    }
  };
  
  // Helper function to render different chart types
  const renderChart = () => {
    if (!analyticsData.length) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
          <Typography variant="body1" color="text.secondary">
            {selectedModule ? 'No data available for this module' : 'Select a module to view analytics'}
          </Typography>
        </Box>
      );
    }
    
    // Find the selected module to get its details
    const moduleConfig = deliberation?.config?.modules.find(m => m.id === selectedModule);
    const moduleType = moduleConfig?.type || '';
    
    // Determine if this chart type is suitable for this data
    const isChartTypeSuitable = () => {
      // Some chart types don't work well with certain data
      if (chartType === ChartType.LINE || chartType === ChartType.AREA) {
        // Line and area charts need sequential data
        // For simplicity, allow them for likert scales and distributions
        return moduleType === 'likert' || moduleType === 'distribution';
      }
      return true;
    };
    
    // If chart type is not suitable, default to bar chart
    const effectiveChartType = isChartTypeSuitable() ? chartType : ChartType.BAR;
    
    // Render the selected chart type
    switch (effectiveChartType) {
      case ChartType.PIE:
        return (
          <ResponsiveContainer width="100%" height={400}>
            <PieChart>
              <Pie
                data={analyticsData}
                cx="50%"
                cy="50%"
                labelLine={true}
                outerRadius={150}
                fill="#8884d8"
                dataKey="value"
                label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
              >
                {analyticsData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip formatter={(value) => [`${value} responses`, 'Count']} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        );
        
      case ChartType.LINE:
        return (
          <ResponsiveContainer width="100%" height={400}>
            <LineChart
              data={analyticsData}
              margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="name"
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis />
              <RechartsTooltip formatter={(value) => [`${value} responses`, 'Count']} />
              <Legend />
              <Line type="monotone" dataKey="value" stroke="#8884d8" strokeWidth={2} name="Responses" />
            </LineChart>
          </ResponsiveContainer>
        );
        
      case ChartType.SCATTER:
        // For scatter charts, we need to transform the data
        const scatterData = analyticsData.map((item, index) => ({
          x: index + 1, // using index as x value for positioning
          y: item.value,
          z: item.value, // z value for bubble size
          name: item.name
        }));
        
        return (
          <ResponsiveContainer width="100%" height={400}>
            <ScatterChart
              margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                type="number" 
                dataKey="x" 
                name="Category"
                tickFormatter={(value) => {
                  const item = scatterData.find(d => d.x === value);
                  return item ? item.name : value;
                }}
              />
              <YAxis type="number" dataKey="y" name="Count" />
              <ZAxis type="number" dataKey="z" range={[50, 200]} />
              <RechartsTooltip 
                cursor={{ strokeDasharray: '3 3' }} 
                formatter={(value, name, props) => {
                  if (name === 'y') {
                    const item = scatterData.find(d => d.x === props.payload.x);
                    return [`${value} responses`, item?.name || ''];
                  }
                  return [value, name];
                }}
              />
              <Legend />
              <Scatter name="Responses" data={scatterData} fill="#8884d8" />
            </ScatterChart>
          </ResponsiveContainer>
        );
        
      case ChartType.AREA:
        return (
          <ResponsiveContainer width="100%" height={400}>
            <AreaChart
              data={analyticsData}
              margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="name"
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis />
              <RechartsTooltip formatter={(value) => [`${value} responses`, 'Count']} />
              <Legend />
              <Area type="monotone" dataKey="value" stroke="#8884d8" fill="#8884d8" name="Responses" />
            </AreaChart>
          </ResponsiveContainer>
        );
        
      case ChartType.BAR:
      default:
        return (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart
              data={analyticsData}
              margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="name"
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis />
              <RechartsTooltip formatter={(value) => [`${value} responses`, 'Count']} />
              <Legend />
              <Bar dataKey="value" name="Responses" fill="#8884d8">
                {analyticsData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );
    }
  };
  
  // Helper function to get appropriate chart types for module type
  const getRecommendedChartTypes = () => {
    const moduleConfig = deliberation?.config?.modules.find(m => m.id === selectedModule);
    const moduleType = moduleConfig?.type || '';
    
    switch (moduleType) {
      case 'likert':
      case 'distribution':
        return [ChartType.BAR, ChartType.LINE, ChartType.AREA, ChartType.PIE];
      case 'select':
      case 'vote':
        return [ChartType.BAR, ChartType.PIE];
      case 'text':
      case 'ai_chatbot':
      default:
        return [ChartType.BAR, ChartType.PIE];
    }
  };
  
  // Add this function to handle CSV export
  const handleExportData = async () => {
    try {
      // Show loading
      setActionLoading('export');
      
      // Use the API service to download CSV
      const response = await apiService.exportDeliberationData(id as string);
      
      // Create a download URL and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // Create filename based on deliberation title
      const fileName = `${deliberation?.title || 'deliberation'}_responses.csv`;
      link.setAttribute('download', fileName);
      
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      // Hide loading
      setActionLoading('');
    } catch (error) {
      console.error('Error exporting data:', error);
      setActionLoading('');
      // Show error notification
      enqueueSnackbar('Failed to export data. Please try again.', { variant: 'error' });
    }
  };

  // Response selection handlers
  const handleSelectResponse = (responseId: number) => {
    setSelectedResponses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(responseId)) {
        newSet.delete(responseId);
      } else {
        newSet.add(responseId);
      }
      return newSet;
    });
  };

  const handleSelectAllResponses = () => {
    if (selectedResponses.size === responses.length) {
      setSelectedResponses(new Set());
    } else {
      setSelectedResponses(new Set(responses.map(r => r.id)));
    }
  };

  const handleDeleteSelectedResponses = () => {
    if (selectedResponses.size === 0) return;
    setDeleteConfirmDialog({ open: true, responseIds: Array.from(selectedResponses) });
  };

  const handleConfirmDelete = async () => {
    try {
      setDeletingResponses(true);
      
      if (deleteConfirmDialog.responseIds.length === 1) {
        await apiService.deleteResponse(deleteConfirmDialog.responseIds[0]);
      } else {
        await apiService.deleteResponsesBatch(deleteConfirmDialog.responseIds);
      }
      
      enqueueSnackbar(
        `Successfully deleted ${deleteConfirmDialog.responseIds.length} response(s)`,
        { variant: 'success' }
      );
      
      // Clear selection
      setSelectedResponses(new Set());
      
      // Close dialog
      setDeleteConfirmDialog({ open: false, responseIds: [] });
      
      // Refresh responses and response count
      const [responsesResponse, responseCountResponse] = await Promise.all([
        apiService.getResponses(id || ''),
        apiService.getResponseCount(id || '')
      ]);
      
      setResponses(responsesResponse.data || []);
      setTotalResponseCount(responseCountResponse.data?.total_responses || 0);
      
      setDeletingResponses(false);
    } catch (error: any) {
      console.error('Error deleting responses:', error);
      setDeletingResponses(false);
      enqueueSnackbar(
        error.response?.data?.detail || 'Failed to delete responses. Please try again.',
        { variant: 'error' }
      );
    }
  };

  // Add this function to handle YAML export
  const handleExportYaml = async () => {
    try {
      // Show loading
      setActionLoading('export-yaml');
      
      // Use the API service to download YAML
      const response = await apiService.exportDeliberationYaml(id as string);
      
      // Create a download URL and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // Create filename based on deliberation title
      const fileName = `${deliberation?.title || 'deliberation'}_config.yaml`;
      link.setAttribute('download', fileName);
      
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      // Hide loading
      setActionLoading('');
      enqueueSnackbar('Configuration exported successfully', { variant: 'success' });
    } catch (error) {
      console.error('Error exporting YAML:', error);
      setActionLoading('');
      // Show error notification
      enqueueSnackbar('Failed to export configuration. Please try again.', { variant: 'error' });
    }
  };

  // Add this function to handle PDF export
  const handleExportPdf = async () => {
    try {
      // Show loading
      setActionLoading('export-pdf');
      
      // Use the API service to download PDF
      const response = await apiService.exportDeliberationPdf(id as string);
      
      // Create a download URL and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // Create filename based on deliberation title
      const fileName = `${deliberation?.title || 'deliberation'}_preview.pdf`;
      link.setAttribute('download', fileName);
      
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      // Hide loading
      setActionLoading('');
      enqueueSnackbar('PDF exported successfully', { variant: 'success' });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      setActionLoading('');
      // Show error notification
      enqueueSnackbar('Failed to export PDF. Please try again.', { variant: 'error' });
    }
  };
  
  // Moderation functions
  const fetchFlaggedResponses = async () => {
    if (!id) return;
    
    try {
      setLoadingFlaggedResponses(true);
      setModerationError('');
      
      const response = await apiService.getFlaggedResponses(id);
      setFlaggedResponses(response.data || []);
    } catch (err) {
      console.error('Failed to fetch flagged responses:', err);
      setModerationError('Failed to load flagged responses. Please try again.');
    } finally {
      setLoadingFlaggedResponses(false);
    }
  };
  
  const handleFlagResponse = async (responseId: number, reason?: string) => {
    try {
      setFlaggingResponse(responseId);
      
      await apiService.flagResponse(responseId, reason);
      
      // Update the specific response in moduleResponses
      setModuleResponses(prevResponses => 
        prevResponses.map(item => 
          item.response.id === responseId 
            ? { ...item, response: { ...item.response, is_flagged: true, flag_reason: reason } }
            : item
        )
      );
      
      // Update the response in the main responses list
      setResponses(prevResponses => 
        prevResponses.map(r => 
          r.id === responseId 
            ? { ...r, is_flagged: true, flag_reason: reason }
            : r
        )
      );
      
      // Refresh flagged responses
      await fetchFlaggedResponses();
      
      // Update moderation sheet if it's open for this response
      if (moderationSheet.open && moderationSheet.response?.id === responseId) {
        setModerationSheet(prev => ({
          ...prev,
          response: prev.response ? {
            ...prev.response,
            is_flagged: true,
            flag_reason: reason || null
          } : null
        }));
      }
      
      enqueueSnackbar('Response flagged successfully', { variant: 'success' });
    } catch (err) {
      console.error('Failed to flag response:', err);
      enqueueSnackbar('Failed to flag response. Please try again.', { variant: 'error' });
    } finally {
      setFlaggingResponse(null);
    }
  };
  
  const handleUnflagResponse = async (responseId: number) => {
    try {
      setUnflaggingResponse(responseId);
      
      await apiService.unflagResponse(responseId);
      
      // Update the specific response in moduleResponses
      setModuleResponses(prevResponses => 
        prevResponses.map(item => 
          item.response.id === responseId 
            ? { ...item, response: { ...item.response, is_flagged: false, flag_reason: null, flagged_at: null, flagged_by: null } }
            : item
        )
      );
      
      // Update the response in the main responses list
      setResponses(prevResponses => 
        prevResponses.map(r => 
          r.id === responseId 
            ? { ...r, is_flagged: false, flag_reason: null, flagged_at: null, flagged_by: null }
            : r
        )
      );
      
      // Remove from flagged responses
      setFlaggedResponses(prevFlagged => 
        prevFlagged.filter(r => r.id !== responseId)
      );
      
      // Update moderation sheet if it's open for this response
      if (moderationSheet.open && moderationSheet.response?.id === responseId) {
        setModerationSheet(prev => ({
          ...prev,
          response: prev.response ? {
            ...prev.response,
            is_flagged: false,
            flag_reason: null,
            flagged_at: null,
            flagged_by: null
          } : null
        }));
      }
      
      enqueueSnackbar('Response unflagged successfully', { variant: 'success' });
    } catch (err) {
      console.error('Failed to unflag response:', err);
      enqueueSnackbar('Failed to unflag response. Please try again.', { variant: 'error' });
    } finally {
      setUnflaggingResponse(null);
    }
  };
  
    const handleOpenFlagDialog = (responseId: number, responseText: string) => {
    setFlagDialog({ open: true, responseId, responseText });
    setFlagReason('');
  };

  const handleCloseFlagDialog = () => {
    setFlagDialog({ open: false, responseId: null, responseText: '' });
    setFlagReason('');
  };

  const handleConfirmFlag = async () => {
    if (flagDialog.responseId) {
      await handleFlagResponse(flagDialog.responseId, flagReason);
      handleCloseFlagDialog();
    }
  };

  // Immediate flag without dialog
  const handleImmediateFlag = async (responseId: number) => {
    await handleFlagResponse(responseId);
  };

  // Reason dialog handlers
  const handleOpenReasonDialog = (responseId: number, currentReason: string = '') => {
    setReasonDialog({ open: true, responseId, currentReason });
    setFlagReason(currentReason);
  };

  const handleCloseReasonDialog = () => {
    setReasonDialog({ open: false, responseId: null, currentReason: '' });
    setFlagReason('');
  };

  const handleSaveReason = async () => {
    if (reasonDialog.responseId) {
      try {
        const trimmedReason = flagReason.trim() || undefined;
        await apiService.flagResponse(reasonDialog.responseId, trimmedReason);
        
        // Update the specific response in moduleResponses
        setModuleResponses(prevResponses => 
          prevResponses.map(item => 
            item.response.id === reasonDialog.responseId 
              ? { ...item, response: { ...item.response, flag_reason: trimmedReason || null } }
              : item
          )
        );
        
        // Update the response in the main responses list
        setResponses(prevResponses => 
          prevResponses.map(r => 
            r.id === reasonDialog.responseId 
              ? { ...r, flag_reason: trimmedReason || null }
              : r
          )
        );
        
        // Refresh flagged responses
        await fetchFlaggedResponses();
        
        // Update moderation sheet if it's open for this response
        if (moderationSheet.open && moderationSheet.response?.id === reasonDialog.responseId) {
          setModerationSheet(prev => ({
            ...prev,
            response: prev.response ? {
              ...prev.response,
              flag_reason: trimmedReason || null
            } : null
          }));
        }
        
        enqueueSnackbar('Reason updated successfully', { variant: 'success' });
        handleCloseReasonDialog();
      } catch (err) {
        console.error('Failed to update reason:', err);
        enqueueSnackbar('Failed to update reason. Please try again.', { variant: 'error' });
      }
    }
  };

  // Module selection for moderation
  const handleModerationModuleSelect = (moduleId: string) => {
    setSelectedModerationModule(moduleId);
    
    // Filter responses that have content for this module
    const filteredResponses = responses
      .filter(response => 
        response.response_metadata && 
        response.response_metadata[moduleId] !== undefined
      )
      .map(response => ({
        response,
        moduleContent: response.response_metadata[moduleId]
      }));
    
    setModuleResponses(filteredResponses);
  };

  // Open moderation sheet
  const handleOpenModerationSheet = (response: Response) => {
    setModerationSheet({ open: true, response });
  };

  // Close moderation sheet
  const handleCloseModerationSheet = () => {
    setModerationSheet({ open: false, response: null });
  };

  // Get available text modules
  const getTextModules = () => {
    if (!deliberation?.config?.modules) return [];
    
    return deliberation.config.modules
      .filter(module => 
        module.type === 'text' || 
        module.type === 'vote' || 
        module.moduleType === 'text' ||
        module.moduleType === 'vote'
      )
      .map(module => ({
        id: module.id,
        title: module.title || module.question || `Module ${module.id}`,
        type: module.type || module.moduleType
      }));
  };

  // Get module content display
  const getModuleContentDisplay = (content: any, moduleType: string) => {
    if (!content) return 'No content';
    
    if (typeof content === 'string') return content;
    if (content.value) return content.value;
    if (content.vote) return `Vote: ${content.vote}${content.comment ? ` - ${content.comment}` : ''}`;
    
    return JSON.stringify(content);
  };
  
  // Fetch flagged responses when moderation tab is active
  useEffect(() => {
    if (activeTab === TabOption.MODERATION) {
      fetchFlaggedResponses();
    }
  }, [activeTab, id]);
  
  // Render loading state
  if (loading) {
    return (
      <Container>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh', flexDirection: 'column' }}>
          <CircularProgress size={60} />
          <Typography variant="h6" sx={{ mt: 2 }}>
            Loading deliberation dashboard...
          </Typography>
        </Box>
      </Container>
    );
  }
  
  // Render error state
  if (error) {
    return (
      <Container>
        <Alert severity="error" sx={{ mt: 4 }}>
          {error}
        </Alert>
        <Button 
          variant="outlined" 
          sx={{ mt: 2 }}
          onClick={() => navigate('/dashboard')}
          startIcon={<BackIcon />}
        >
          Back to Dashboard
        </Button>
      </Container>
    );
  }
  
  // Render main dashboard
  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        {/* Title and Actions */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Box>
            <Typography variant="h2" component="h1" sx={{ fontWeight: 700, mb: 1.5, fontSize: '2.75rem' }}>
              {deliberation?.title}
            </Typography>
            
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Chip 
                label={deliberation?.status?.toUpperCase() || ''}
                sx={{ 
                  fontWeight: 500,
                  bgcolor: deliberation?.status === 'active' ? '#e6f4ea' : 
                           deliberation?.status === 'paused' ? '#fff3e0' : 
                           deliberation?.status === 'completed' ? '#e8eaed' : 
                           deliberation?.status === 'draft' ? '#e8f0fe' : '#e8eaed',
                  color: deliberation?.status === 'active' ? '#137333' : 
                         deliberation?.status === 'paused' ? '#b06000' : 
                         deliberation?.status === 'completed' ? '#5f6368' : 
                         deliberation?.status === 'draft' ? '#1967d2' : '#5f6368',
                }}
              />
              <Typography variant="body1" color="text.secondary">
                Created on {new Date(deliberation?.created_at || '').toLocaleDateString()}
              </Typography>
            </Box>
            
            {deliberation?.description && (
              <Typography variant="body1" color="text.secondary" sx={{ maxWidth: '800px', mt: 2 }}>
                {deliberation.description}
              </Typography>
            )}
          </Box>
          
          {/* Action buttons */}
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            {deliberation?.status === 'draft' && (
              <Button
                variant="contained"
                startIcon={actionLoading === 'launch' ? <CircularProgress size={18} color="inherit" /> : <StartIcon />}
                onClick={(event) => handleStatusChange('launch', event)}
                disabled={!!actionLoading}
                sx={{ 
                  borderRadius: 1, 
                  px: 2.5,
                  py: 0.75,
                  fontSize: '0.875rem',
                  bgcolor: '#60797e',
                  '&:hover': {
                    bgcolor: '#4e666b'
                  },
                  textTransform: 'none'
                }}
              >
                Launch
              </Button>
            )}
            
            {deliberation?.status === 'active' && (
              <Button
                variant="outlined"
                startIcon={actionLoading === 'pause' ? <CircularProgress size={18} color="inherit" /> : <PauseIcon />}
                onClick={(event) => handleStatusChange('pause', event)}
                disabled={!!actionLoading}
                sx={{ 
                  borderRadius: 1, 
                  px: 2.5,
                  py: 0.75,
                  fontSize: '0.875rem',
                  color: '#8c6d3f',
                  borderColor: '#8c6d3f',
                  '&:hover': {
                    bgcolor: 'rgba(140, 109, 63, 0.04)',
                    borderColor: '#805e2e'
                  },
                  textTransform: 'none'
                }}
              >
                Pause
              </Button>
            )}
            
            {deliberation?.status === 'paused' && (
              <Button
                variant="outlined"
                startIcon={actionLoading === 'resume' ? <CircularProgress size={18} color="inherit" /> : <StartIcon />}
                onClick={(event) => handleStatusChange('resume', event)}
                disabled={!!actionLoading}
                sx={{ 
                  borderRadius: 1, 
                  px: 2.5,
                  py: 0.75,
                  fontSize: '0.875rem',
                  color: '#3d7a7a',
                  borderColor: '#3d7a7a',
                  '&:hover': {
                    bgcolor: 'rgba(61, 122, 122, 0.04)',
                    borderColor: '#2d6363'
                  },
                  textTransform: 'none'
                }}
              >
                Resume
              </Button>
            )}
            
            {(deliberation?.status === 'active' || deliberation?.status === 'paused') && (
              <Button
                variant="outlined"
                startIcon={actionLoading === 'complete' ? <CircularProgress size={18} color="inherit" /> : <StopIcon />}
                onClick={(event) => handleStatusChange('complete', event)}
                disabled={!!actionLoading}
                sx={{ 
                  borderRadius: 1, 
                  px: 2.5,
                  py: 0.75,
                  fontSize: '0.875rem',
                  color: '#8b5e58',
                  borderColor: '#8b5e58',
                  '&:hover': {
                    bgcolor: 'rgba(139, 94, 88, 0.04)',
                    borderColor: '#774b46'
                  },
                  textTransform: 'none'
                }}
              >
                End Study
              </Button>
            )}
            
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Tooltip title="Share participation link">
                <IconButton
                  onClick={handleCopyLink}
                  size="small"
                  sx={{ 
                    color: '#5f6b7c',
                    border: '1px solid',
                    borderColor: 'rgba(0, 0, 0, 0.12)',
                    p: 1,
                    '&:hover': {
                      bgcolor: 'rgba(95, 107, 124, 0.04)'
                    }
                  }}
                >
                  <ShareIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="Edit deliberation design">
                <IconButton
                  onClick={() => navigate(`/edit/${id}`)}
                  size="small"
                  sx={{ 
                    color: '#5f6b7c',
                    border: '1px solid',
                    borderColor: 'rgba(0, 0, 0, 0.12)',
                    p: 1,
                    '&:hover': {
                      bgcolor: 'rgba(95, 107, 124, 0.04)'
                    }
                  }}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="More actions">
                <IconButton 
                  onClick={handleMenuOpen}
                  size="small"
                  sx={{ 
                    color: '#5f6b7c',
                    border: '1px solid',
                    borderColor: 'rgba(0, 0, 0, 0.12)',
                    p: 1,
                    '&:hover': {
                      bgcolor: 'rgba(95, 107, 124, 0.04)'
                    }
                  }}
                >
                  <MoreIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </Box>
        
        {/* Tabs */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
          <Tabs 
            value={activeTab} 
            onChange={handleTabChange}
            sx={{
              '& .MuiTab-root': {
                minHeight: '48px',
                textTransform: 'none',
                fontSize: '1rem',
                fontWeight: 500,
                py: 1.5,
                color: '#5f6368'
              },
              '& .Mui-selected': {
                color: '#1967d2'
              },
              '& .MuiTabs-indicator': {
                backgroundColor: '#1967d2'
              }
            }}
          >
            <Tab label="Overview" />
            <Tab label="Responses" />
            <Tab label="Participants" />
            <Tab label="Modules" />
            <Tab label="Settings" />
            <Tab label="Analytics" />
            <Tab label="Moderation" />
            <Tab label="Space" />
          </Tabs>
        </Box>
      </Box>
      
      {/* Success message */}
      {successMessage && (
        <Alert 
          severity="success" 
          sx={{ 
            mb: 3, 
            borderRadius: 2,
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' 
          }}
        >
          {successMessage}
        </Alert>
      )}
      
      {/* Tab panels */}
      <Box sx={{ mb: 4 }}>
        {/* Overview tab */}
        {activeTab === TabOption.OVERVIEW && (
          <Grid container spacing={3}>
            {/* Stats cards */}
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%', borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                    Participants
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <PersonIcon fontSize="large" sx={{ mr: 1, color: '#1967d2' }} />
                    <Typography variant="h4" sx={{ fontWeight: 600 }}>{participants.length}</Typography>
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {participants.filter(p => p.has_responded).length} of {participants.length} have responded
                  </Typography>
                  
                  {participants.length > 0 && (
                    <Box sx={{ mb: 2 }}>
                      <LinearProgress 
                        variant="determinate" 
                        value={(participants.filter(p => p.has_responded).length / participants.length) * 100}
                        sx={{ 
                          height: 6, 
                          borderRadius: 3,
                          bgcolor: 'rgba(25, 103, 210, 0.1)',
                          '& .MuiLinearProgress-bar': {
                            bgcolor: '#1967d2'
                          }
                        }}
                      />
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                        {participants.length > 0 ? Math.round((participants.filter(p => p.has_responded).length / participants.length) * 100) : 0}% response rate
                      </Typography>
                    </Box>
                  )}
                  
                  <Button 
                    variant="outlined" 
                    startIcon={<GroupAddIcon />}
                    onClick={() => setOpenInviteDialog(true)}
                    size="small"
                    sx={{ 
                      borderRadius: 1.5,
                      color: '#1967d2',
                      borderColor: '#1967d2',
                      '&:hover': {
                        borderColor: '#174ea6',
                        bgcolor: 'rgba(66, 133, 244, 0.04)'
                      }
                    }}
                  >
                    Invite More
                  </Button>
                </CardContent>
              </Card>
            </Grid>
            
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%', borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                    Responses
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <AnalyticsIcon fontSize="large" sx={{ mr: 1, color: '#1967d2' }} />
                    <Typography variant="h4" sx={{ fontWeight: 600 }}>{totalResponseCount}</Typography>
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary">
                    {deliberation?.status === 'completed' ? 'Final response count' : 'Responses collected so far'}
                  </Typography>
                  
                  <Button 
                    variant="outlined" 
                    startIcon={actionLoading === 'export' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                    sx={{ 
                      mt: 2, 
                      borderRadius: 1.5,
                      color: '#1967d2',
                      borderColor: '#1967d2',
                      '&:hover': {
                        borderColor: '#174ea6',
                        bgcolor: 'rgba(66, 133, 244, 0.04)'
                      },
                      '&.Mui-disabled': {
                        borderColor: 'rgba(25, 103, 210, 0.3)',
                        color: 'rgba(25, 103, 210, 0.3)'
                      }
                    }}
                    size="small"
                    disabled={totalResponseCount === 0 || !!actionLoading}
                    onClick={handleExportData}
                  >
                    Export Data
                  </Button>
                </CardContent>
              </Card>
            </Grid>
            
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%', borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                    Modules
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <ModulesIcon fontSize="large" sx={{ mr: 1, color: '#1967d2' }} />
                    <Typography variant="h4" sx={{ fontWeight: 600 }}>{deliberation?.config?.modules?.length || 0}</Typography>
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary">
                    Across {deliberation?.config?.totalPages || 0} pages
                  </Typography>
                  
                  <Button 
                    variant="outlined" 
                    startIcon={<EditIcon />}
                    sx={{ mt: 2, borderRadius: 1.5 }}
                    size="small"
                    onClick={() => navigate(`/edit/${id}`)}
                  >
                    Edit Design
                  </Button>
                </CardContent>
              </Card>
            </Grid>
            
            {/* Charts */}
            <Grid item xs={12} md={6}>
              <Card sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                    Response Distribution
                  </Typography>
                  
                  {responses.length > 0 ? (
                    <Box sx={{ height: 300 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={prepareResponseData()}
                            cx="50%"
                            cy="50%"
                            labelLine={true}
                            outerRadius={100}
                            fill="#8884d8"
                            dataKey="value"
                            label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                          >
                            {prepareResponseData().map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </Box>
                  ) : (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200 }}>
                      <Typography variant="body1" color="text.secondary">
                        No response data available yet
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
            
            <Grid item xs={12} md={6}>
              <Card sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      Responses Over Time
                    </Typography>
                    <FormControl size="small" sx={{ minWidth: 120 }}>
                      <Select
                        value={timePeriod}
                        onChange={(e) => setTimePeriod(e.target.value as 'hours' | 'days' | 'weeks' | 'all')}
                        displayEmpty
                        sx={{ fontSize: '0.875rem' }}
                      >
                        <MenuItem value="hours">Last 24 Hours</MenuItem>
                        <MenuItem value="days">Last 7 Days</MenuItem>
                        <MenuItem value="weeks">Last 12 Weeks</MenuItem>
                        <MenuItem value="all">All Time</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>
                  
                  {(() => {
                    const temporalData = prepareTemporalResponseData();
                    return temporalData.length > 0 ? (
                      <Box sx={{ height: 300 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={temporalData}
                            margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis 
                              dataKey="name"
                              angle={-45}
                              textAnchor="end"
                              height={80}
                            />
                            <YAxis />
                            <RechartsTooltip />
                            <Line 
                              type="monotone" 
                              dataKey="value" 
                              stroke="#1967d2" 
                              strokeWidth={2}
                              dot={{ fill: '#1967d2', strokeWidth: 2, r: 4 }}
                              activeDot={{ r: 6 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </Box>
                    ) : (
                      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200 }}>
                        <Typography variant="body1" color="text.secondary">
                          No response data available for the selected time period
                        </Typography>
                      </Box>
                    );
                  })()}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}
        
        {/* Responses tab */}
        {activeTab === TabOption.RESPONSES && (
          <Paper sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
            <Box p={3}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                  Responses ({totalResponseCount})
                  {selectedResponses.size > 0 && (
                    <Chip 
                      label={`${selectedResponses.size} selected`} 
                      size="small" 
                      color="primary" 
                      sx={{ ml: 2 }}
                    />
                  )}
                </Typography>
                
                {responses.length > 0 && (
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    {selectedResponses.size > 0 && (
                      <Button 
                        variant="contained" 
                        color="error"
                        startIcon={<DeleteIcon />}
                        sx={{ borderRadius: 1.5 }}
                        onClick={handleDeleteSelectedResponses}
                      >
                        Delete Selected ({selectedResponses.size})
                      </Button>
                    )}
                    <Button 
                      variant="outlined" 
                      startIcon={actionLoading === 'export' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                      sx={{ borderRadius: 1.5 }}
                      disabled={!!actionLoading}
                      onClick={handleExportData}
                    >
                      Export Data
                    </Button>
                  </Box>
                )}
              </Box>
              
              {responses.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <TableContainer>
                    <Table size="medium">
                      <TableHead>
                        <TableRow>
                          <TableCell padding="checkbox">
                            <Checkbox
                              indeterminate={selectedResponses.size > 0 && selectedResponses.size < responses.length}
                              checked={responses.length > 0 && selectedResponses.size === responses.length}
                              onChange={handleSelectAllResponses}
                            />
                          </TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Session ID</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Submitted</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Page Visits</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Access Type</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Group/Participant</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Code</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Participation URL</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Status</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Flag Reason</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Module Status</TableCell>
                          {/* Dynamic columns for each module */}
                          {deliberation?.config?.modules && 
                            deliberation.config.modules
                              .filter(module => module.type !== 'plaintext') // Filter out modules that don't collect user input
                              .sort((a, b) => {
                                // Sort first by page index, then by position on page
                                const pageIndexDiff = a.pageIndex - b.pageIndex;
                                if (pageIndexDiff !== 0) return pageIndexDiff;
                                
                                // For modules on the same page, find their index in the array
                                const modulesOnSamePage = deliberation.config.modules.filter(m => m.pageIndex === a.pageIndex);
                                const indexA = modulesOnSamePage.findIndex(m => m.id === a.id);
                                const indexB = modulesOnSamePage.findIndex(m => m.id === b.id);
                                return indexA - indexB;
                              })
                              .map(module => (
                                <TableCell 
                                  key={module.id} 
                                  sx={{ 
                                    fontWeight: 'bold',
                                    whiteSpace: 'nowrap',
                                    minWidth: '150px' 
                                  }}
                                  title={`Module Type: ${module.type}`}
                                >
                                  {getModuleDisplayName(deliberation.config.modules, module)}
                                </TableCell>
                              ))
                          }
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {responses.map((response) => (
                          <TableRow key={response.id} hover>
                            <TableCell padding="checkbox">
                              <Checkbox
                                checked={selectedResponses.has(response.id)}
                                onChange={() => handleSelectResponse(response.id)}
                              />
                            </TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>{response.session_id.substring(0, 8)}...</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>{new Date(response.created_at).toLocaleString()}</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {response.response_metadata?._page_visits ? (
                                <Box>
                                  {Object.entries(response.response_metadata._page_visits)
                                    .sort(([a], [b]) => parseInt(a) - parseInt(b))
                                    .map(([pageIndex, timestamp]) => (
                                      <Typography key={pageIndex} variant="body2" sx={{ fontSize: '0.75rem' }}>
                                        Page {parseInt(pageIndex) + 1}: {new Date(timestamp as string).toLocaleTimeString()}
                                      </Typography>
                                    ))
                                  }
                                </Box>
                              ) : (
                                <Typography variant="body2" color="text.secondary">No data</Typography>
                              )}
                            </TableCell>
                            
                            {/* Access Control Information */}
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {response.response_metadata?._access_control ? (
                                <Chip 
                                  label={
                                    response.response_metadata._access_control.type === 'group_code' ? 'Group Code' :
                                    response.response_metadata._access_control.type === 'individual_participation_code' ? 'Individual Code' :
                                    'Public'
                                  }
                                  color={
                                    response.response_metadata._access_control.type === 'group_code' ? 'primary' :
                                    response.response_metadata._access_control.type === 'individual_participation_code' ? 'secondary' :
                                    'default'
                                  }
                                  size="small"
                                  sx={{ fontWeight: 500 }}
                                />
                              ) : (
                                <Typography variant="body2" color="text.secondary">-</Typography>
                              )}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {response.response_metadata?._access_control?.group_name ? (
                                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                  {response.response_metadata._access_control.group_name}
                                </Typography>
                              ) : response.response_metadata?._access_control?.participant_name ? (
                                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                  {response.response_metadata._access_control.participant_name}
                                </Typography>
                              ) : (
                                <Typography variant="body2" color="text.secondary">-</Typography>
                              )}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {response.response_metadata?._access_control?.participation_code ? (
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                                  {response.response_metadata._access_control.participation_code}
                                </Typography>
                              ) : (
                                <Typography variant="body2" color="text.secondary">-</Typography>
                              )}
                            </TableCell>

                            {/* Participation URL */}
                            <TableCell sx={{ whiteSpace: 'nowrap', maxWidth: '200px' }}>
                              {response.response_metadata?._participation_url ? (
                                <Tooltip title={response.response_metadata._participation_url} arrow>
                                  <Typography 
                                    variant="body2" 
                                    sx={{ 
                                      fontFamily: 'monospace', 
                                      fontSize: '0.75rem',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      cursor: 'pointer',
                                      color: 'primary.main',
                                      '&:hover': { textDecoration: 'underline' }
                                    }}
                                    onClick={() => window.open(response.response_metadata._participation_url, '_blank')}
                                  >
                                    {(() => {
                                      try {
                                        const url = new URL(response.response_metadata._participation_url);
                                        return url.pathname + url.search;
                                      } catch {
                                        return response.response_metadata._participation_url.length > 30 
                                          ? response.response_metadata._participation_url.substring(0, 30) + '...'
                                          : response.response_metadata._participation_url;
                                      }
                                    })()}
                                  </Typography>
                                </Tooltip>
                              ) : (
                                <Typography variant="body2" color="text.secondary">-</Typography>
                              )}
                            </TableCell>

                            {/* Flag Status */}
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {response.is_flagged ? (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                  <Chip 
                                    label="Flagged" 
                                    color="error" 
                                    size="small" 
                                    sx={{ fontWeight: 500 }}
                                  />
                                  {response.flagged_at && (
                                    <Typography variant="caption" color="text.secondary">
                                      {new Date(response.flagged_at).toLocaleDateString()}
                                    </Typography>
                                  )}
                                </Box>
                              ) : (
                                <Chip 
                                  label="Normal" 
                                  color="success" 
                                  size="small" 
                                  variant="outlined"
                                  sx={{ fontWeight: 500 }}
                                />
                              )}
                            </TableCell>

                            {/* Flag Reason */}
                            <TableCell sx={{ maxWidth: '200px' }}>
                              {response.flag_reason ? (
                                <Tooltip title={response.flag_reason} arrow>
                                  <Typography 
                                    variant="body2" 
                                    sx={{ 
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    {response.flag_reason}
                                  </Typography>
                                </Tooltip>
                              ) : (
                                <Typography variant="body2" color="text.secondary">-</Typography>
                              )}
                            </TableCell>

                            {/* Module Status */}
                            <TableCell sx={{ maxWidth: '300px' }}>
                              {response.response_metadata?._module_status ? (
                                <Tooltip title={formatModuleStatus(response.response_metadata._module_status)} arrow>
                                  <Typography 
                                    variant="body2" 
                                    sx={{ 
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    {formatModuleStatus(response.response_metadata._module_status)}
                                  </Typography>
                                </Tooltip>
                              ) : (
                                <Typography variant="body2" color="text.secondary">No status data</Typography>
                              )}
                            </TableCell>
                            
                            {/* Render each module value from response metadata */}
                            {deliberation?.config?.modules && 
                              deliberation.config.modules
                                .filter(module => module.type !== 'plaintext')
                                .sort((a, b) => {
                                  const pageIndexDiff = a.pageIndex - b.pageIndex;
                                  if (pageIndexDiff !== 0) return pageIndexDiff;
                                  
                                  const modulesOnSamePage = deliberation.config.modules.filter(m => m.pageIndex === a.pageIndex);
                                  const indexA = modulesOnSamePage.findIndex(m => m.id === a.id);
                                  const indexB = modulesOnSamePage.findIndex(m => m.id === b.id);
                                  return indexA - indexB;
                                })
                                .map(module => {
                                  const value = response.response_metadata?.[module.id];
                                  return (
                                    <TableCell key={module.id}>
                                      {renderModuleValue(value, module.type)}
                                    </TableCell>
                                  );
                                })
                            }
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                  <Typography variant="body1" color="text.secondary">
                    No responses have been collected yet
                  </Typography>
                </Box>
              )}
            </Box>
          </Paper>
        )}
        
        {/* Participants tab */}
        {activeTab === TabOption.PARTICIPANTS && (
          <Paper sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
            <Box p={3}>
              <ParticipantManagement 
                deliberationId={id!}
                onRefresh={() => {
                  // Refresh the overall deliberation data
                  if (id) {
                    const fetchData = async () => {
                      try {
                        const [deliberationResponse, responseResponse, participantResponse] = await Promise.all([
                          apiService.getDeliberation(id),
                          apiService.getResponses(id),
                          apiService.getParticipants(id)
                        ]);
                        
                        setDeliberation(deliberationResponse.data);
                        setResponses(responseResponse.data);
                        setParticipants(participantResponse.data.participants || []);
                      } catch (error) {
                        console.error('Error refreshing data:', error);
                      }
                    };
                    fetchData();
                  }
                }}
              />
            </Box>
          </Paper>
        )}
        
        {/* Modules tab */}
        {activeTab === TabOption.MODULES && (
          <Paper sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
            <Box p={3}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  Modules ({deliberation?.config?.modules?.length || 0})
                </Typography>
                
                <Button 
                  variant="contained" 
                  startIcon={<EditIcon />}
                  onClick={() => navigate(`/edit/${id}`)}
                  sx={{ borderRadius: 1.5 }}
                >
                  Edit Design
                </Button>
              </Box>
              
              {deliberation?.config?.modules && deliberation.config.modules.length > 0 ? (
                <Grid container spacing={2}>
                  {deliberation.config.modules.map((module, index) => (
                    <Grid item xs={12} sm={6} md={4} key={module.id || index}>
                      <Card 
                        variant="outlined" 
                        sx={{ 
                          borderRadius: 2,
                          transition: 'all 0.2s ease',
                          '&:hover': {
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                          }
                        }}
                      >
                        <CardContent>
                          <Typography variant="subtitle1" sx={{ fontWeight: 'bold', mb: 1 }}>
                            {deliberation?.config?.modules ? getModuleDisplayName(deliberation.config.modules, module) : module.title || `Module ${index + 1}`}
                          </Typography>
                          
                          <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                            <Chip 
                              label={module.type} 
                              size="small" 
                              color="primary" 
                              variant="outlined"
                              sx={{ fontWeight: 500 }}
                            />
                            <Chip 
                              label={`Page ${module.pageIndex + 1}`} 
                              size="small" 
                              variant="outlined"
                              sx={{ fontWeight: 500 }}
                            />
                          </Box>
                          
                          {module.description && (
                            <Typography 
                              variant="body2" 
                              color="text.secondary"
                              component="div"
                              sx={{ 
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                lineHeight: 1.4
                              }}
                              dangerouslySetInnerHTML={{ __html: module.description }}
                            />
                          )}
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                  <Typography variant="body1" color="text.secondary">
                    No modules have been added yet
                  </Typography>
                </Box>
              )}
            </Box>
          </Paper>
        )}
        
        {/* Settings tab */}
        {activeTab === TabOption.SETTINGS && (
          <Paper sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
            <Box p={3}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                Deliberation Settings
              </Typography>
              
              <List>
                <ListItem sx={{ py: 2 }}>
                  <ListItemIcon>
                    <ShareIcon color="primary" />
                  </ListItemIcon>
                  <ListItemText 
                    primary={<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Participation Link</Typography>} 
                    secondary={`${window.location.origin}/participate/${id}`}
                  />
                  <Button 
                    variant="outlined" 
                    size="small"
                    onClick={handleCopyLink}
                    sx={{ borderRadius: 1.5 }}
                  >
                    {linkCopied ? 'Copied!' : 'Copy'}
                  </Button>
                </ListItem>
                
                <Divider component="li" />
                
                <ListItem sx={{ py: 2 }}>
                  <ListItemIcon>
                    <SettingsIcon color="primary" />
                  </ListItemIcon>
                  <ListItemText 
                    primary={<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Status</Typography>}
                    secondary={`This deliberation is currently ${deliberation?.status}`}
                  />
                  {deliberation?.status === 'draft' && (
                    <Button 
                      variant="contained" 
                      color="success"
                      size="small"
                      onClick={(event) => handleStatusChange('launch', event)}
                      disabled={!!actionLoading}
                      sx={{ borderRadius: 1.5 }}
                    >
                      Launch
                    </Button>
                  )}
                  
                  {deliberation?.status === 'active' && (
                    <Button 
                      variant="contained" 
                      color="warning"
                      size="small"
                      onClick={(event) => handleStatusChange('pause', event)}
                      disabled={!!actionLoading}
                      sx={{ borderRadius: 1.5 }}
                    >
                      Pause
                    </Button>
                  )}
                  
                  {deliberation?.status === 'paused' && (
                    <Button 
                      variant="contained" 
                      color="success"
                      size="small"
                      onClick={(event) => handleStatusChange('resume', event)}
                      disabled={!!actionLoading}
                      sx={{ borderRadius: 1.5 }}
                    >
                      Resume
                    </Button>
                  )}
                  
                  {(deliberation?.status === 'active' || deliberation?.status === 'paused') && (
                    <Button 
                      variant="contained" 
                      color="error"
                      size="small"
                      onClick={(event) => handleStatusChange('complete', event)}
                      disabled={!!actionLoading}
                      sx={{ borderRadius: 1.5, ml: 1 }}
                    >
                      End Study
                    </Button>
                  )}
                </ListItem>
                
                <Divider component="li" />
                
                <ListItem sx={{ py: 2 }}>
                  <ListItemIcon>
                    <EditIcon color="primary" />
                  </ListItemIcon>
                  <ListItemText 
                    primary={<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Design</Typography>}
                    secondary="Edit the pages, modules, and configuration of this deliberation"
                  />
                  <Button 
                    variant="outlined" 
                    size="small"
                    onClick={() => navigate(`/edit/${id}`)}
                    sx={{ borderRadius: 1.5 }}
                  >
                    Edit Design
                  </Button>
                </ListItem>
                
                {(deliberation?.status === 'active' || deliberation?.status === 'paused') && (
                  <>
                    <Divider component="li" textAlign="left">
                      <Typography variant="caption" color="error" sx={{ fontWeight: 500, px: 1 }}>
                        Destructive Actions
                      </Typography>
                    </Divider>
                    
                    <ListItem sx={{ py: 2 }}>
                      <ListItemIcon>
                        <StopIcon color="error" />
                      </ListItemIcon>
                      <ListItemText 
                        primary={<Typography variant="subtitle1" sx={{ fontWeight: 600 }}>End Deliberation</Typography>}
                        secondary="This will permanently close the deliberation and prevent any further responses"
                      />
                      <Button 
                        variant="contained" 
                        color="error"
                        size="small"
                        onClick={(event) => handleStatusChange('complete', event)}
                        disabled={!!actionLoading}
                        sx={{ borderRadius: 1.5 }}
                      >
                        End Study
                      </Button>
                    </ListItem>
                  </>
                )}
              </List>
            </Box>
          </Paper>
        )}
        
        {/* Analytics tab */}
        {activeTab === TabOption.ANALYTICS && (
          <Paper sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
            <Box p={3}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                Module Analytics
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Select a module and chart type to visualize response data.
              </Typography>
              
              <Grid container spacing={3}>
                {/* Module selection and chart controls */}
                <Grid item xs={12} md={4}>
                  <Card sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
                    <CardContent>
                      <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                        Visualization Controls
                      </Typography>
                      
                      {/* Module selector */}
                      <FormControl fullWidth sx={{ mb: 3 }}>
                        <InputLabel id="module-select-label">Select Module</InputLabel>
                        <Select
                          labelId="module-select-label"
                          id="module-select"
                          value={selectedModule}
                          label="Select Module"
                          onChange={handleModuleSelect}
                        >
                          <MenuItem value="">
                            <em>Select a module</em>
                          </MenuItem>
                          {deliberation?.config?.modules
                            .filter(module => module.type !== 'plaintext') // Filter out modules that don't collect user input
                            .sort((a, b) => {
                              // Sort by page index
                              const pageIndexDiff = a.pageIndex - b.pageIndex;
                              if (pageIndexDiff !== 0) return pageIndexDiff;
                              
                              // For modules on the same page, find their index in the array
                              const modulesOnSamePage = deliberation.config.modules.filter(m => m.pageIndex === a.pageIndex);
                              const indexA = modulesOnSamePage.findIndex(m => m.id === a.id);
                              const indexB = modulesOnSamePage.findIndex(m => m.id === b.id);
                              return indexA - indexB;
                            })
                            .map(module => (
                              <MenuItem key={module.id} value={module.id}>
                                {deliberation?.config?.modules ? getModuleDisplayName(deliberation.config.modules, module) : module.title} ({module.type})
                              </MenuItem>
                            ))}
                        </Select>
                        <FormHelperText>
                          Select a module to visualize its response data
                        </FormHelperText>
                      </FormControl>
                      
                      {/* Chart type selector - only show if a module is selected */}
                      {selectedModule && (
                        <FormControl component="fieldset" sx={{ mb: 2 }}>
                          <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600 }}>
                            Chart Type
                          </Typography>
                          <RadioGroup
                            row
                            name="chart-type-group"
                            value={chartType}
                            onChange={handleChartTypeChange}
                          >
                            {getRecommendedChartTypes().includes(ChartType.BAR) && (
                              <FormControlLabel 
                                value={ChartType.BAR} 
                                control={<Radio />} 
                                label={
                                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <StackedBarChartIcon fontSize="small" sx={{ mr: 0.5 }} />
                                    Bar
                                  </Box>
                                }
                              />
                            )}
                            {getRecommendedChartTypes().includes(ChartType.PIE) && (
                              <FormControlLabel 
                                value={ChartType.PIE} 
                                control={<Radio />} 
                                label={
                                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <PieChartIcon fontSize="small" sx={{ mr: 0.5 }} />
                                    Pie
                                  </Box>
                                }
                              />
                            )}
                            {getRecommendedChartTypes().includes(ChartType.LINE) && (
                              <FormControlLabel 
                                value={ChartType.LINE} 
                                control={<Radio />} 
                                label={
                                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <LineChartIcon fontSize="small" sx={{ mr: 0.5 }} />
                                    Line
                                  </Box>
                                }
                              />
                            )}
                            {getRecommendedChartTypes().includes(ChartType.SCATTER) && (
                              <FormControlLabel 
                                value={ChartType.SCATTER} 
                                control={<Radio />} 
                                label={
                                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <BubbleChartIcon fontSize="small" sx={{ mr: 0.5 }} />
                                    Scatter
                                  </Box>
                                }
                              />
                            )}
                            {getRecommendedChartTypes().includes(ChartType.AREA) && (
                              <FormControlLabel 
                                value={ChartType.AREA} 
                                control={<Radio />} 
                                label="Area"
                              />
                            )}
                          </RadioGroup>
                        </FormControl>
                      )}
                      
                      {/* Download data button - only shown if data is available */}
                      {analyticsData.length > 0 && (
                        <Button
                          variant="outlined"
                          startIcon={<DownloadIcon />}
                          fullWidth
                          sx={{ mt: 2, borderRadius: 1.5 }}
                          onClick={() => {
                            // Create CSV data
                            const csvContent = 
                              "data:text/csv;charset=utf-8," + 
                              "Category,Value\n" + 
                              analyticsData.map(item => `${item.name},${item.value}`).join("\n");
                            
                            // Create download link
                            const encodedUri = encodeURI(csvContent);
                            const link = document.createElement("a");
                            link.setAttribute("href", encodedUri);
                            link.setAttribute("download", `${selectedModule}_data.csv`);
                            document.body.appendChild(link);
                            
                            // Download it
                            link.click();
                            
                            // Clean up
                            document.body.removeChild(link);
                          }}
                        >
                          Download Data
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                  
                  {/* Module info card - shown when a module is selected */}
                  {selectedModule && (
                    <Card sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)', mt: 3 }}>
                      <CardContent>
                        <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                          Module Information
                        </Typography>
                        
                        {(() => {
                          const moduleConfig = deliberation?.config?.modules.find(m => m.id === selectedModule);
                          if (!moduleConfig) return null;
                          
                          return (
                            <>
                              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                {moduleConfig.title || 'Untitled Module'}
                              </Typography>
                              
                              <Box sx={{ display: 'flex', gap: 1, my: 1 }}>
                                <Chip 
                                  label={moduleConfig.type} 
                                  size="small" 
                                  color="primary" 
                                  variant="outlined"
                                />
                                <Chip 
                                  label={`Page ${moduleConfig.pageIndex + 1}`} 
                                  size="small" 
                                  variant="outlined"
                                />
                              </Box>
                              
                              {moduleConfig.description && (
                                <Typography 
                                  variant="body2" 
                                  color="text.secondary"
                                  component="div"
                                  sx={{ 
                                    mt: 1,
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-word',
                                    lineHeight: 1.4
                                  }}
                                  dangerouslySetInnerHTML={{ __html: moduleConfig.description }}
                                />
                              )}
                              
                              <Divider sx={{ my: 2 }} />
                              
                              <Typography variant="body2">
                                <strong>Response count:</strong> {analyticsData.reduce((sum, item) => sum + item.value, 0)}
                              </Typography>
                            </>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  )}
                </Grid>
                
                {/* Chart visualization */}
                <Grid item xs={12} md={8}>
                  <Card sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
                    <CardContent>
                      <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                        {selectedModule 
                          ? `Visualization: ${deliberation?.config?.modules.find(m => m.id === selectedModule)?.title || selectedModule}`
                          : 'Visualization'
                        }
                      </Typography>
                      
                      {/* Loading state */}
                      {loadingAnalytics && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
                          <CircularProgress />
                        </Box>
                      )}
                      
                      {/* Error state */}
                      {analyticsError && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                          {analyticsError}
                        </Alert>
                      )}
                      
                      {/* Chart */}
                      {!loadingAnalytics && !analyticsError && renderChart()}
                      
                      {/* Data interpretation - shown when a module is selected and data is available */}
                      {selectedModule && analyticsData.length > 0 && !loadingAnalytics && (
                        <Accordion 
                          sx={{ 
                            mt: 2, 
                            boxShadow: 'none',
                            '&:before': { display: 'none' },
                            border: '1px solid',
                            borderColor: 'divider',
                            borderRadius: 1
                          }}
                        >
                          <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
                            sx={{ borderRadius: 1 }}
                          >
                            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                              Data Interpretation
                            </Typography>
                          </AccordionSummary>
                          <AccordionDetails>
                            {(() => {
                              const moduleConfig = deliberation?.config?.modules.find(m => m.id === selectedModule);
                              if (!moduleConfig) return null;
                              
                              // Get total responses
                              const totalResponses = analyticsData.reduce((sum, item) => sum + item.value, 0);
                              
                              // Get most common response
                              const mostCommon = [...analyticsData].sort((a, b) => b.value - a.value)[0];
                              
                              // Get least common response
                              const leastCommon = [...analyticsData].sort((a, b) => a.value - b.value)[0];
                              
                              return (
                                <>
                                  <Typography variant="body2" paragraph>
                                    <strong>Summary:</strong> This module received responses from {totalResponses} participants.
                                  </Typography>
                                  
                                  {mostCommon && (
                                    <Typography variant="body2" paragraph>
                                      <strong>Most common response:</strong> "{mostCommon.name}" with {mostCommon.value} responses
                                      ({((mostCommon.value / totalResponses) * 100).toFixed(1)}% of total).
                                    </Typography>
                                  )}
                                  
                                  {leastCommon && leastCommon.value > 0 && (
                                    <Typography variant="body2" paragraph>
                                      <strong>Least common response:</strong> "{leastCommon.name}" with {leastCommon.value} responses
                                      ({((leastCommon.value / totalResponses) * 100).toFixed(1)}% of total).
                                    </Typography>
                                  )}
                                  
                                  {moduleConfig.type === 'likert' && (
                                    <Typography variant="body2" paragraph>
                                      <strong>Average rating:</strong> {
                                        (analyticsData.reduce((sum, item) => {
                                          // Extract the numeric value from the name (e.g., "Rating 4" -> 4)
                                          const rating = parseInt(item.name.replace('Rating ', ''));
                                          return sum + (rating * item.value);
                                        }, 0) / totalResponses).toFixed(2)
                                      } out of 5
                                    </Typography>
                                  )}
                                </>
                              );
                            })()}
                          </AccordionDetails>
                        </Accordion>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </Box>
          </Paper>
        )}
        
        {/* Moderation tab */}
        {activeTab === TabOption.MODERATION && (
          <Paper sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
            <Box p={3}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                Content Moderation
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Select a text module to moderate its content. Flagged responses will be hidden from participants.
              </Typography>
              
              {/* Module selector */}
              <Box sx={{ mb: 3 }}>
                <FormControl fullWidth sx={{ maxWidth: 400 }}>
                  <InputLabel id="moderation-module-select-label">Select Module to Moderate</InputLabel>
                  <Select
                    labelId="moderation-module-select-label"
                    value={selectedModerationModule}
                    label="Select Module to Moderate"
                    onChange={(e) => handleModerationModuleSelect(e.target.value)}
                    sx={{ borderRadius: 1.5 }}
                  >
                    {getTextModules().map((module) => (
                      <MenuItem key={module.id} value={module.id}>
                        {deliberation?.config?.modules ? getModuleDisplayName(deliberation.config.modules, module) : module.title} ({module.type})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>

              {/* Module content moderation */}
              {selectedModerationModule && (
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        {getTextModules().find(m => m.id === selectedModerationModule)?.title || selectedModerationModule}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {showFlaggedOnly 
                          ? `${moduleResponses.filter(item => item.response.is_flagged).length} flagged responses`
                          : `${moduleResponses.length} total responses (${moduleResponses.filter(item => item.response.is_flagged).length} flagged)`
                        }
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={showFlaggedOnly}
                            onChange={(e) => setShowFlaggedOnly(e.target.checked)}
                            size="small"
                          />
                        }
                        label="Show flagged only"
                        sx={{ margin: 0 }}
                      />
                    </Box>
                  </Box>

                  {moduleResponses.length === 0 ? (
                    <Alert severity="info">
                      No responses found for this module.
                    </Alert>
                  ) : (
                    <Box sx={{ 
                      display: 'grid', 
                      gap: 2, 
                      gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                      maxHeight: '70vh',
                      overflowY: 'auto',
                      pr: 1
                    }}>
                                             {moduleResponses
                         .filter(({ response }) => showFlaggedOnly ? response.is_flagged : true)
                         .map(({ response, moduleContent }) => (
                        <Card 
                          key={response.id} 
                          variant="outlined" 
                          sx={{ 
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            border: response.is_flagged ? '2px solid #f44336' : '1px solid #e0e0e0',
                            backgroundColor: response.is_flagged ? 'rgba(244, 67, 54, 0.04)' : 'white',
                            '&:hover': {
                              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)',
                              transform: 'translateY(-2px)'
                            }
                          }}
                          onClick={() => handleOpenModerationSheet(response)}
                        >
                          <CardContent sx={{ p: 2 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                              <Typography variant="caption" color="text.secondary">
                                ID: {response.id}
                              </Typography>
                              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                {response.is_flagged && (
                                  <Box sx={{ display: 'flex', gap: 0.5 }}>
                                    <Chip label="Flagged" color="error" size="small" />
                                    {response.flag_reason && (
                                      <Chip 
                                        label="Has Reason" 
                                        color="warning" 
                                        size="small" 
                                        variant="outlined"
                                      />
                                    )}
                                  </Box>
                                )}
                                <Typography variant="caption" color="text.secondary">
                                  {new Date(response.created_at).toLocaleDateString()}
                                </Typography>
                              </Box>
                            </Box>
                            
                            <Typography variant="body2" sx={{ 
                              mb: 1,
                              display: '-webkit-box',
                              WebkitLineClamp: response.is_flagged && response.flag_reason ? 2 : 4,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              minHeight: response.is_flagged && response.flag_reason ? '40px' : '60px'
                            }}>
                              {getModuleContentDisplay(moduleContent, getTextModules().find(m => m.id === selectedModerationModule)?.type || 'text')}
                            </Typography>
                            
                            {/* Show flag reason if exists */}
                            {response.is_flagged && response.flag_reason && (
                              <Typography variant="caption" sx={{ 
                                color: '#d32f2f',
                                fontStyle: 'italic',
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                mb: 1
                              }}>
                                🚩 {response.flag_reason}
                              </Typography>
                            )}
                            
                            <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
                              {response.is_flagged ? (
                                <>
                                  <Button
                                    variant="outlined"
                                    color="success"
                                    size="small"
                                    disabled={unflaggingResponse === response.id}
                                    startIcon={unflaggingResponse === response.id ? <CircularProgress size={16} /> : null}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleUnflagResponse(response.id);
                                    }}
                                    sx={{ borderRadius: 1 }}
                                  >
                                    Unflag
                                  </Button>
                                  <Button
                                    variant="outlined"
                                    color="primary"
                                    size="small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenReasonDialog(response.id, response.flag_reason || '');
                                    }}
                                    sx={{ borderRadius: 1 }}
                                  >
                                    {response.flag_reason ? 'Edit Reason' : 'Add Reason'}
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  variant="outlined"
                                  color="error"
                                  size="small"
                                  disabled={flaggingResponse === response.id}
                                  startIcon={flaggingResponse === response.id ? <CircularProgress size={16} /> : null}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleImmediateFlag(response.id);
                                  }}
                                  sx={{ borderRadius: 1 }}
                                >
                                  Flag
                                </Button>
                              )}
                            </Box>
                          </CardContent>
                        </Card>
                      ))}
                    </Box>
                  )}
                </Box>
              )}

              {/* Flagged responses summary */}
              {flaggedResponses.length > 0 && (
                <Box sx={{ mt: 3, p: 2, backgroundColor: 'rgba(244, 67, 54, 0.08)', borderRadius: 1 }}>
                  <Typography variant="subtitle2" sx={{ color: '#d32f2f', fontWeight: 600 }}>
                    {flaggedResponses.length} Response{flaggedResponses.length !== 1 ? 's' : ''} Currently Flagged
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    These responses are hidden from participants and can be unflagged using the buttons above.
                  </Typography>
                </Box>
              )}
            </Box>
          </Paper>
        )}
        
                 {/* Space tab */}
         {activeTab === TabOption.SPACE && (
           <Paper sx={{ borderRadius: 2, boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)' }}>
             <Box p={3}>
               <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                 <SpaceIcon />
                 Deliberation Space
               </Typography>
               
               {deliberation?.config?.space?.enabled ? (
                 <Box>
                   <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                     Your deliberation space is enabled and available for participants to view live status and insights.
                   </Typography>
                   
                   <Grid container spacing={3}>
                     <Grid item xs={12} md={6}>
                       <Card variant="outlined" sx={{ p: 2 }}>
                         <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                           Space Information
                         </Typography>
                         <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                           <strong>Title:</strong> {deliberation.config.space.title}
                         </Typography>
                         <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                           <strong>Description:</strong> {deliberation.config.space.description}
                         </Typography>
                         <Typography variant="body2" color="text.secondary">
                           <strong>Modules:</strong> {deliberation.config.space.modules?.length || 0} configured
                         </Typography>
                       </Card>
                     </Grid>
                     
                     <Grid item xs={12} md={6}>
                       <Card variant="outlined" sx={{ p: 2 }}>
                         <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                           Access Control
                         </Typography>
                         {(() => {
                           // Check both possible locations for access control
                           const accessControl = deliberation.config.space?.accessControl || (deliberation.config as any).accessControl;
                           
                           if (!accessControl) {
                             return (
                               <Typography variant="body2" color="text.secondary">
                                 Access control information not available
                               </Typography>
                             );
                           }
                           
                           return (
                             <>
                               <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                 {accessControl.type === 'public' && (
                                   <>
                                     <PublicIcon color="primary" fontSize="small" />
                                     <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                       Public Access
                                     </Typography>
                                   </>
                                 )}
                                 {accessControl.type === 'group_code' && (
                                   <>
                                     <GroupIcon color="primary" fontSize="small" />
                                     <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                       Group Code Access
                                     </Typography>
                                   </>
                                 )}
                                 {accessControl.type === 'individual_participation_code' && (
                                   <>
                                     <PersonIcon color="primary" fontSize="small" />
                                     <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                       Individual Access
                                     </Typography>
                                   </>
                                 )}
                               </Box>
                               
                               <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                 {accessControl.type === 'public' && 
                                   'Anyone with the space link can view the live deliberation status.'
                                 }
                                 {accessControl.type === 'group_code' && 
                                   'Only users with valid group codes can view the space.'
                                 }
                                 {accessControl.type === 'individual_participation_code' && 
                                   'Only users with valid individual participation codes can view the space.'
                                 }
                               </Typography>
                               
                               {accessControl.type === 'group_code' && accessControl.groups?.length > 0 && (
                                 <Box sx={{ mt: 2 }}>
                                   <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, fontSize: '0.875rem' }}>
                                     Group Codes:
                                   </Typography>
                                   <Stack spacing={1}>
                                     {accessControl.groups.map((group: any) => (
                                       <Box 
                                         key={group.id}
                                         sx={{ 
                                           display: 'flex', 
                                           justifyContent: 'space-between', 
                                           alignItems: 'center',
                                           p: 1,
                                           bgcolor: 'background.default',
                                           borderRadius: 1,
                                           border: '1px solid',
                                           borderColor: 'divider'
                                         }}
                                       >
                                         <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>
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
                                               fontSize: '0.75rem'
                                             }}
                                           >
                                             {group.code}
                                           </Typography>
                                           <Tooltip title="Copy code">
                                             <IconButton 
                                               size="small"
                                               onClick={() => {
                                                 navigator.clipboard.writeText(group.code);
                                                 enqueueSnackbar('Code copied to clipboard!', { variant: 'success' });
                                               }}
                                             >
                                               <ShareIcon fontSize="small" />
                                             </IconButton>
                                           </Tooltip>
                                         </Box>
                                       </Box>
                                     ))}
                                   </Stack>
                                 </Box>
                               )}
                             </>
                           );
                         })()}
                       </Card>
                     </Grid>
                     
                     <Grid item xs={12} md={6}>
                       <Card variant="outlined" sx={{ p: 2 }}>
                         <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                           Quick Actions
                         </Typography>
                         <Stack spacing={2}>
                           <Button
                             variant="contained"
                             startIcon={<SpaceIcon />}
                             onClick={() => navigate(`/space/${id}`)}
                             fullWidth
                             sx={{ textTransform: 'none' }}
                           >
                             View Live Space
                           </Button>
                           <Button
                             variant="outlined"
                             startIcon={<EditIcon />}
                             onClick={() => navigate(`/edit/${id}`)}
                             fullWidth
                             sx={{ textTransform: 'none' }}
                           >
                             Edit Space Configuration
                           </Button>
                           <Button
                             variant="outlined"
                             startIcon={<ShareIcon />}
                             onClick={() => {
                               const spaceLink = `${window.location.origin}/space/${id}`;
                               navigator.clipboard.writeText(spaceLink).then(() => {
                                 enqueueSnackbar('Space link copied to clipboard!', { variant: 'success' });
                               }).catch(() => {
                                 enqueueSnackbar('Failed to copy link', { variant: 'error' });
                               });
                             }}
                             fullWidth
                             sx={{ textTransform: 'none' }}
                           >
                             Copy Space Link
                           </Button>
                         </Stack>
                       </Card>
                     </Grid>
                   </Grid>
                 </Box>
               ) : (
                 <Box>
                   <Alert severity="info" sx={{ mb: 3 }}>
                     <Typography variant="body2">
                       The space feature is not enabled for this deliberation. Enable it in the deliberation settings to allow participants to view live status and insights.
                     </Typography>
                   </Alert>
                   
                   <Button
                     variant="contained"
                     startIcon={<SettingsIcon />}
                     onClick={() => navigate(`/edit/${id}`)}
                     sx={{ textTransform: 'none' }}
                   >
                     Enable Space Feature
                   </Button>
                 </Box>
               )}
             </Box>
           </Paper>
         )}
      </Box>
      
      {/* Invite participant dialog */}
      <Dialog 
        open={openInviteDialog} 
        onClose={() => setOpenInviteDialog(false)}
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>Invite Participant</DialogTitle>
        <DialogContent sx={{ width: '400px', maxWidth: '100%' }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Enter the email address of the person you'd like to invite to participate in this deliberation.
          </Typography>
          <TextField
            autoFocus
            margin="dense"
            label="Email Address"
            type="email"
            fullWidth
            variant="outlined"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            error={!!inviteError}
            helperText={inviteError}
            sx={{ 
              mt: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: 1.5
              }
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button 
            onClick={() => setOpenInviteDialog(false)}
            variant="text"
            sx={{ borderRadius: 1.5 }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleInviteParticipant} 
            variant="contained"
            disabled={inviteLoading}
            startIcon={inviteLoading ? <CircularProgress size={20} /> : null}
            sx={{ borderRadius: 1.5 }}
          >
            Invite
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* End confirmation dialog */}
      <Dialog
        open={openEndConfirmDialog}
        onClose={() => setOpenEndConfirmDialog(false)}
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>End Deliberation Study</DialogTitle>
        <DialogContent sx={{ width: '450px', maxWidth: '100%' }}>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Are you sure you want to end the study "{deliberation?.title}"?</strong>
          </Typography>
          <Typography variant="body2" color="text.secondary">
            This will:
            <ul>
              <li>Close the deliberation to all participants</li>
              <li>Prevent any new responses from being submitted</li>
              <li>Mark the deliberation as completed</li>
              <li>Make all current data final</li>
            </ul>
          </Typography>
          <Box sx={{ mt: 2, p: 2, bgcolor: '#fff9c4', borderRadius: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
              This action cannot be undone. Currently collected data will remain available.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button 
            onClick={() => setOpenEndConfirmDialog(false)}
            variant="text"
            sx={{ borderRadius: 1.5 }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleEndConfirmation} 
            variant="contained"
            color="error"
            disabled={!!actionLoading}
            startIcon={actionLoading ? <CircularProgress size={20} /> : null}
            sx={{ borderRadius: 1.5 }}
          >
            End Study
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Delete responses confirmation dialog */}
      <Dialog
        open={deleteConfirmDialog.open}
        onClose={() => !deletingResponses && setDeleteConfirmDialog({ open: false, responseIds: [] })}
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>Delete Responses</DialogTitle>
        <DialogContent sx={{ width: '450px', maxWidth: '100%' }}>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Are you sure you want to delete {deleteConfirmDialog.responseIds.length} response(s)?</strong>
          </Typography>
          <Box sx={{ mt: 2, p: 2, bgcolor: '#ffebee', borderRadius: 1 }}>
            <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>
              ⚠️ This action cannot be undone. The response data will be permanently removed.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button 
            onClick={() => setDeleteConfirmDialog({ open: false, responseIds: [] })}
            variant="text"
            sx={{ borderRadius: 1.5 }}
            disabled={deletingResponses}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleConfirmDelete} 
            variant="contained"
            color="error"
            disabled={deletingResponses}
            startIcon={deletingResponses ? <CircularProgress size={20} /> : <DeleteIcon />}
            sx={{ borderRadius: 1.5 }}
          >
            {deletingResponses ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Flag response dialog */}
      <Dialog
        open={flagDialog.open}
        onClose={handleCloseFlagDialog}
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>Flag Response as Harmful</DialogTitle>
        <DialogContent sx={{ width: '450px', maxWidth: '100%' }}>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Are you sure you want to flag this response as harmful?</strong>
          </Typography>
          
          <Box sx={{ p: 2, bgcolor: '#f5f5f5', borderRadius: 1, mb: 2 }}>
            <Typography variant="body2">
              <strong>Response content:</strong>
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {flagDialog.responseText}
            </Typography>
          </Box>
          
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Reason for flagging (optional)"
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            placeholder="e.g., Contains hate speech, inappropriate language, spam, etc."
            sx={{ 
              mt: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: 1.5
              }
            }}
          />
          
          <Box sx={{ mt: 2, p: 2, bgcolor: '#fff3e0', borderRadius: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
              Flagged responses will be hidden from participants and will not appear in comment voting modules.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button 
            onClick={handleCloseFlagDialog}
            variant="text"
            sx={{ borderRadius: 1.5 }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleConfirmFlag} 
            variant="contained"
            color="error"
            disabled={flaggingResponse === flagDialog.responseId}
            startIcon={flaggingResponse === flagDialog.responseId ? <CircularProgress size={20} /> : null}
            sx={{ borderRadius: 1.5 }}
          >
            Flag Response
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Moderation sheet dialog */}
      <Dialog
        open={moderationSheet.open}
        onClose={handleCloseModerationSheet}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)',
            maxHeight: '80vh'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Response Details
            </Typography>
            <Typography variant="body2" color="text.secondary">
              ID: {moderationSheet.response?.id} • {new Date(moderationSheet.response?.created_at || '').toLocaleString()}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {moderationSheet.response?.is_flagged && (
              <Chip label="Flagged" color="error" size="small" />
            )}
          </Box>
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {moderationSheet.response && (
            <Box>
              {/* Module content */}
              {selectedModerationModule && moderationSheet.response.response_metadata?.[selectedModerationModule] && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                    {getTextModules().find(m => m.id === selectedModerationModule)?.title || selectedModerationModule}
                  </Typography>
                  <Paper sx={{ p: 2, backgroundColor: '#f8f9fa', borderRadius: 1 }}>
                    <Typography variant="body1">
                      {getModuleContentDisplay(
                        moderationSheet.response.response_metadata[selectedModerationModule],
                        getTextModules().find(m => m.id === selectedModerationModule)?.type || 'text'
                      )}
                    </Typography>
                  </Paper>
                </Box>
              )}

              {/* Vote information */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                  Vote
                </Typography>
                <Chip label={moderationSheet.response.vote} size="medium" />
              </Box>

              {/* Opinion text */}
              {moderationSheet.response.opinion_text && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                    Opinion
                  </Typography>
                  <Paper sx={{ p: 2, backgroundColor: '#f8f9fa', borderRadius: 1 }}>
                    <Typography variant="body1">
                      {moderationSheet.response.opinion_text}
                    </Typography>
                  </Paper>
                </Box>
              )}

              {/* All module responses */}
              {moderationSheet.response.response_metadata && Object.keys(moderationSheet.response.response_metadata).filter(key => !key.startsWith('_')).length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                    All Module Responses
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {Object.entries(moderationSheet.response.response_metadata)
                      .filter(([key]) => !key.startsWith('_'))
                      .map(([moduleId, content]) => {
                        const module = getTextModules().find(m => m.id === moduleId);
                        return (
                          <Paper key={moduleId} sx={{ p: 2, backgroundColor: '#f8f9fa', borderRadius: 1 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                              {module?.title || moduleId}
                            </Typography>
                            <Typography variant="body2">
                              {getModuleContentDisplay(content, module?.type || 'text')}
                            </Typography>
                          </Paper>
                        );
                      })}
                  </Box>
                </Box>
              )}

              {/* Flag information */}
              {moderationSheet.response.is_flagged && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                    Flag Information
                  </Typography>
                  <Paper sx={{ p: 2, backgroundColor: 'rgba(244, 67, 54, 0.08)', borderRadius: 1 }}>
                    {moderationSheet.response.flag_reason && (
                      <Typography variant="body2" sx={{ mb: 1 }}>
                        <strong>Reason:</strong> {moderationSheet.response.flag_reason}
                      </Typography>
                    )}
                    <Typography variant="body2">
                      <strong>Flagged on:</strong> {new Date(moderationSheet.response.flagged_at || '').toLocaleString()}
                    </Typography>
                  </Paper>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button 
            onClick={handleCloseModerationSheet}
            variant="text"
            sx={{ borderRadius: 1.5 }}
          >
            Close
          </Button>
          {moderationSheet.response && (
            <>
              {moderationSheet.response.is_flagged ? (
                <Button 
                  onClick={() => {
                    handleUnflagResponse(moderationSheet.response!.id);
                    handleCloseModerationSheet();
                  }}
                  variant="contained"
                  color="success"
                  disabled={unflaggingResponse === moderationSheet.response.id}
                  startIcon={unflaggingResponse === moderationSheet.response.id ? <CircularProgress size={20} /> : null}
                  sx={{ borderRadius: 1.5 }}
                >
                  Unflag Response
                </Button>
                             ) : (
                 <Button 
                   onClick={() => {
                     handleImmediateFlag(moderationSheet.response!.id);
                     handleCloseModerationSheet();
                   }}
                   variant="contained"
                   color="error"
                   disabled={flaggingResponse === moderationSheet.response.id}
                   startIcon={flaggingResponse === moderationSheet.response.id ? <CircularProgress size={20} /> : null}
                   sx={{ borderRadius: 1.5 }}
                 >
                   Flag Response
                 </Button>
               )}
               {moderationSheet.response?.is_flagged && (
                 <Button 
                   onClick={() => {
                     handleOpenReasonDialog(moderationSheet.response!.id, moderationSheet.response?.flag_reason || '');
                     handleCloseModerationSheet();
                   }}
                   variant="outlined"
                   color="primary"
                   sx={{ borderRadius: 1.5 }}
                 >
                   {moderationSheet.response.flag_reason ? 'Edit Reason' : 'Add Reason'}
                 </Button>
               )}
            </>
          )}
        </DialogActions>
      </Dialog>

      {/* Add/Edit Reason dialog */}
      <Dialog
        open={reasonDialog.open}
        onClose={handleCloseReasonDialog}
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>
          {reasonDialog.currentReason ? 'Edit Flag Reason' : 'Add Flag Reason'}
        </DialogTitle>
        <DialogContent sx={{ width: '450px', maxWidth: '100%' }}>
          <Typography variant="body1" sx={{ mb: 2 }}>
            {reasonDialog.currentReason ? 'Update the reason for flagging this response:' : 'Add a reason for flagging this response:'}
          </Typography>
          
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Reason for flagging"
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            placeholder="e.g., Contains hate speech, inappropriate language, spam, harassment, etc."
            sx={{ 
              mt: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: 1.5
              }
            }}
          />
          
          <Box sx={{ mt: 2, p: 2, bgcolor: '#e3f2fd', borderRadius: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
              💡 Adding a reason helps other moderators understand why content was flagged and improves moderation consistency.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button 
            onClick={handleCloseReasonDialog}
            variant="text"
            sx={{ borderRadius: 1.5 }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSaveReason} 
            variant="contained"
            color="primary"
            sx={{ borderRadius: 1.5 }}
          >
            {reasonDialog.currentReason ? 'Update Reason' : 'Save Reason'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Actions menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
        PaperProps={{
          elevation: 2,
          sx: {
            borderRadius: 1.5,
            minWidth: 200,
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
            mt: 1
          }
        }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem 
          onClick={() => { handleCopyLink(); handleMenuClose(); }}
          sx={{ py: 1.25, fontSize: '0.875rem' }}
        >
          <ListItemIcon>
            <ShareIcon fontSize="small" sx={{ color: '#5f6b7c' }} />
          </ListItemIcon>
          <ListItemText primary="Copy Link" />
        </MenuItem>
        
        <MenuItem 
          onClick={() => { navigate(`/edit/${id}`); handleMenuClose(); }}
          sx={{ py: 1.25, fontSize: '0.875rem' }}
        >
          <ListItemIcon>
            <EditIcon fontSize="small" sx={{ color: '#5f6b7c' }} />
          </ListItemIcon>
          <ListItemText primary="Edit Design" />
        </MenuItem>
        
        <MenuItem 
          onClick={() => { setOpenInviteDialog(true); handleMenuClose(); }}
          sx={{ py: 1.25, fontSize: '0.875rem' }}
        >
          <ListItemIcon>
            <GroupAddIcon fontSize="small" sx={{ color: '#5f6b7c' }} />
          </ListItemIcon>
          <ListItemText primary="Invite Participants" />
        </MenuItem>
        
        <Divider sx={{ my: 0.5 }} />
        
        <MenuItem 
          onClick={() => { handleExportYaml(); handleMenuClose(); }}
          sx={{ py: 1.25, fontSize: '0.875rem' }}
          disabled={!!actionLoading}
        >
          <ListItemIcon>
            {actionLoading === 'export-yaml' ? 
              <CircularProgress size={18} sx={{ color: '#5f6b7c' }} /> : 
              <YamlIcon fontSize="small" sx={{ color: '#5f6b7c' }} />
            }
          </ListItemIcon>
          <ListItemText primary="Export Configuration (YAML)" />
        </MenuItem>
        
        <MenuItem 
          onClick={() => { handleExportPdf(); handleMenuClose(); }}
          sx={{ py: 1.25, fontSize: '0.875rem' }}
          disabled={!!actionLoading}
        >
          <ListItemIcon>
            {actionLoading === 'export-pdf' ? 
              <CircularProgress size={18} sx={{ color: '#5f6b7c' }} /> : 
              <PdfIcon fontSize="small" sx={{ color: '#5f6b7c' }} />
            }
          </ListItemIcon>
          <ListItemText primary="Export Preview (PDF)" />
        </MenuItem>
        
        <Divider sx={{ my: 0.5 }} />
        
        <MenuItem 
          onClick={() => { navigate('/dashboard'); handleMenuClose(); }}
          sx={{ py: 1.25, fontSize: '0.875rem' }}
        >
          <ListItemIcon>
            <BackIcon fontSize="small" sx={{ color: '#72777d' }} />
          </ListItemIcon>
          <ListItemText primary="Back to Dashboard" />
        </MenuItem>
      </Menu>
    </Container>
  );
};

export default DeliberationDashboard; 