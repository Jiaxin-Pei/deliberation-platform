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
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  Edit as EditIcon,
  Add as AddIcon,
  Person as PersonIcon,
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
  BubbleChartOutlined as BubbleChartIcon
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
  };
  created_at: string;
  updated_at: string;
  response_count?: number;
}

interface Response {
  id: string;
  deliberation_id: string;
  session_id: string;
  vote: string;
  opinion_text: string;
  created_at: string;
  updated_at: string;
  response_metadata: Record<string, any>;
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
  ANALYTICS = 5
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
  const { enqueueSnackbar } = useSnackbar();
  
  // State variables
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [responses, setResponses] = useState<Response[]>([]);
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
  const [timePeriod, setTimePeriod] = useState<'hours' | 'days' | 'weeks'>('days');
  
  // Analytics state
  const [selectedModule, setSelectedModule] = useState<string>('');
  const [chartType, setChartType] = useState<ChartType>(ChartType.BAR);
  const [analyticsData, setAnalyticsData] = useState<any[]>([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  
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
        
        // Fetch responses
        try {
          const responsesResponse = await apiService.getResponses(id || '');
          setResponses(responsesResponse.data || []);
          
          // Add detailed logging for diagnosis
          console.log('Response data:', responsesResponse.data);
          console.log('Total responses count:', responsesResponse.data?.length || 0);
          console.log('Participant data:', participants);
          console.log('Participants with responses:', participants.filter(p => p.has_responded).length);
          console.log('Total participants count:', participants.length);
        } catch (err) {
          console.error("Failed to fetch responses:", err);
          setResponses([]);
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
          console.log('Response count from API:', responses.length);
          console.log('Participants with responses:', (participants || []).filter(p => p.has_responded).length);
          console.log('Total participants count:', (participants || []).length);
          console.log('Participant count from API:', (participants || []).length);
          console.log('Participants with "has_responded" flag:', (participants || []).filter(p => p.has_responded).length);
          
          // Check if each response has a corresponding participant
          const responseSessionIds = responses.map(r => r.session_id);
          console.log('Unique session IDs in responses:', new Set(responseSessionIds).size);
          
          // Check for inconsistencies
          if ((participants || []).filter(p => p.has_responded).length !== responses.length) {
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
    
    switch (timePeriod) {
      case 'hours':
        timeUnit = 'hour';
        timeRange = 24; // Last 24 hours
        groupingFn = (date: Date) => {
          const hour = date.getHours();
          return `${hour}:00`;
        };
        break;
      case 'days':
        timeUnit = 'day';
        timeRange = 7; // Last 7 days
        groupingFn = (date: Date) => {
          return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        };
        break;
      case 'weeks':
        timeUnit = 'week';
        timeRange = 12; // Last 12 weeks
        groupingFn = (date: Date) => {
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          return `Week of ${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
        };
        break;
      default:
        timeUnit = 'day';
        timeRange = 7;
        groupingFn = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }
    
    // Create time buckets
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
    
    // Count responses in each time bucket
    responses.forEach(response => {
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
          
          // Initialize all possible Likert values from 1 to 5 (assuming standard 5-point scale)
          for (let i = 1; i <= 5; i++) {
            likertValues[i.toString()] = 0;
          }
          
          // Count occurrences of each value
          responses.forEach(response => {
            const value = response.response_metadata?.[moduleId];
            if (value !== undefined && value !== null) {
              likertValues[value.toString()] = (likertValues[value.toString()] || 0) + 1;
            }
          });
          
          // Convert to array format for charts
          processedData = Object.entries(likertValues).map(([rating, count]) => ({
            name: `Rating ${rating}`,
            value: count
          }));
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
                    <Typography variant="h4" sx={{ fontWeight: 600 }}>{responses.length}</Typography>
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
                    disabled={responses.length === 0 || !!actionLoading}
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
                        onChange={(e) => setTimePeriod(e.target.value as 'hours' | 'days' | 'weeks')}
                        displayEmpty
                        sx={{ fontSize: '0.875rem' }}
                      >
                        <MenuItem value="hours">Last 24 Hours</MenuItem>
                        <MenuItem value="days">Last 7 Days</MenuItem>
                        <MenuItem value="weeks">Last 12 Weeks</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>
                  
                  {responses.length > 0 ? (
                    <Box sx={{ height: 300 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={prepareTemporalResponseData()}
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
                        No response data available yet
                      </Typography>
                    </Box>
                  )}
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
                  Responses ({responses.length})
                </Typography>
                
                {responses.length > 0 && (
                  <Button 
                    variant="outlined" 
                    startIcon={actionLoading === 'export' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                    sx={{ borderRadius: 1.5 }}
                    disabled={!!actionLoading}
                    onClick={handleExportData}
                  >
                    Export Data
                  </Button>
                )}
              </Box>
              
              {responses.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <TableContainer>
                    <Table size="medium">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Session ID</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Submitted</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Page Visits</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Access Type</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Group/Participant</TableCell>
                          <TableCell sx={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>Code</TableCell>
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
                                  {module.title || module.id}
                                </TableCell>
                              ))
                          }
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {responses.map((response) => (
                          <TableRow key={response.id} hover>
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
                            {module.title || `Module ${index + 1}`}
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
                            <Typography variant="body2" color="text.secondary">
                              {module.description}
                            </Typography>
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
                                {module.title || module.id} ({module.type})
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
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                  {moduleConfig.description}
                                </Typography>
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