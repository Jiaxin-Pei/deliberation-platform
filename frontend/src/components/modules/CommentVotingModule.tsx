import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Typography, 
  Paper, 
  Button,
  Divider,
  IconButton,
  Grid,
  Card,
  CardContent,
  CardActions,
  CircularProgress,
  Chip,
  Alert,
  useTheme,
  alpha,
  Badge,
  Tooltip,
} from '@mui/material';
import {
  ThumbUp as ThumbUpIcon,
  ThumbDown as ThumbDownIcon,
  SkipNext as SkipNextIcon,
  Sort as SortIcon,
  Comment as CommentIcon,
  Schedule as ScheduleIcon,
  Person as PersonIcon
} from '@mui/icons-material';
import BaseModule from './BaseModule';
import { CommentVotingModule as CommentVotingModuleType, ModuleBase, TextModule, LikertModule } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';
import axios from 'axios';

// Define types for comments and votes
interface Comment {
  id: string;
  text: string;
  userId: string;
  createdAt: string;
  likertValue?: number;
  metadata?: Record<string, any>;
}

interface CommentWithVotes extends Comment {
  votes: {
    approve: number;
    disapprove: number;
    pass: number;
  }
}

interface Vote {
  commentId: string;
  type: 'approve' | 'disapprove' | 'pass';
}

interface CommentVotingModuleProps {
  module: CommentVotingModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  value?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  existingModuleIds?: string[];
  moduleValues?: Record<string, any>;
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

const CommentVotingModule: React.FC<CommentVotingModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  value = {},
  onChange,
  existingModuleIds = [],
  moduleValues = {},
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();
  
  // State for comments and voting
  const [comments, setComments] = useState<CommentWithVotes[]>([]);
  const [sourceTextModule, setSourceTextModule] = useState<TextModule | null>(null);
  const [sourceLikertModule, setSourceLikertModule] = useState<LikertModule | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [userVotes, setUserVotes] = useState<Record<string, Vote>>({});
  const [sortOrder, setSortOrder] = useState<string>(module.sortOrder || 'time');
  const [votesRequired, setVotesRequired] = useState<number>(module.minCommentsToVote || 3);
  const [votesCompleted, setVotesCompleted] = useState<number>(0);
  
  // Labels for vote buttons
  const approveLabel = module.approveLabel || 'Approve';
  const disapproveLabel = module.disapproveLabel || 'Disapprove';
  const passLabel = module.passLabel || 'Pass';
  
  // Find source modules
  useEffect(() => {
    if (!module.sourceTextModule || existingModules.length === 0) {
      setSourceTextModule(null);
      return;
    }
    
    const textModule = existingModules.find(
      m => m.id === module.sourceTextModule && m.type === 'text'
    );
    
    if (textModule) {
      setSourceTextModule(textModule as TextModule);
    } else {
      setSourceTextModule(null);
    }
    
    if (module.sourceLikertModule) {
      const likertModule = existingModules.find(
        m => m.id === module.sourceLikertModule && m.type === 'likert'
      );
      
      if (likertModule) {
        setSourceLikertModule(likertModule as LikertModule);
      }
    } else {
      setSourceLikertModule(null);
    }
  }, [module.sourceTextModule, module.sourceLikertModule, existingModules]);
  
  // Load existing user votes from value prop
  useEffect(() => {
    if (value && Object.keys(value).length > 0) {
      setUserVotes(value);
      setVotesCompleted(Object.keys(value).length);
    }
  }, [value]);
  
  // Fetch comments from the API
  useEffect(() => {
    const fetchComments = async () => {
      if (!sourceTextModule || isEditing) {
        setLoading(false);
        return;
      }
      
      try {
        setLoading(true);
        setError(null);
        
        // Get deliberation ID from URL
        const urlParts = window.location.pathname.split('/');
        const deliberationId = urlParts.find((part, idx) => 
          urlParts[idx - 1] === 'deliberation' || urlParts[idx - 1] === 'participate'
        );
        
        if (!deliberationId) {
          console.log('Could not extract deliberation ID from URL');
          setLoading(false);
          return;
        }
        
        // Fetch text module responses (comments)
        const token = localStorage.getItem('token');
        const response = await axios.get(
          `http://localhost:8000/api/responses/deliberation/${deliberationId}/module/${sourceTextModule.id}`,
          token ? { headers: { Authorization: `Bearer ${token}` } } : {}
        );
        
        if (Array.isArray(response.data)) {
          // Process comments
          let processedComments: CommentWithVotes[] = response.data.map((item: any) => {
            let text = '';
            if (typeof item === 'string') {
              text = item;
            } else if (typeof item === 'object' && item !== null) {
              if ('value' in item) {
                text = String(item.value);
              } else if ('text' in item) {
                text = String(item.text);
              }
            }
            
            // Create comment object with placeholder votes
            return {
              id: item.id || Math.random().toString(36).substring(2),
              text: text,
              userId: item.user_id || 'anonymous',
              createdAt: item.created_at || new Date().toISOString(),
              likertValue: item.likert_value || null,
              metadata: item.metadata || {},
              votes: {
                approve: 0,
                disapprove: 0,
                pass: 0
              }
            };
          }).filter(comment => comment.text.trim() !== '');
          
          // Sort comments based on sortOrder
          processedComments = sortComments(processedComments, sortOrder);
          
          setComments(processedComments);
        } else {
          setComments([]);
        }
      } catch (err) {
        console.error(`Failed to fetch comments:`, err);
        setError('Failed to load comments. Please try again later.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchComments();
  }, [sourceTextModule, isEditing, sortOrder]);
  
  // Sort comments based on the selected order
  const sortComments = (commentsToSort: CommentWithVotes[], order: string): CommentWithVotes[] => {
    if (order === 'time') {
      return [...commentsToSort].sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else if (order === 'opinion' && sourceLikertModule) {
      return [...commentsToSort].sort((a, b) => {
        // Sort by likert value if available
        if (a.likertValue !== undefined && b.likertValue !== undefined) {
          return b.likertValue - a.likertValue;
        }
        return 0;
      });
    }
    return commentsToSort;
  };
  
  // Handle voting on a comment
  const handleVote = (commentId: string, voteType: 'approve' | 'disapprove' | 'pass') => {
    if (isEditing) return;
    
    // Update local user votes
    const newUserVotes = {
      ...userVotes,
      [commentId]: {
        commentId,
        type: voteType
      }
    };
    
    setUserVotes(newUserVotes);
    setVotesCompleted(Object.keys(newUserVotes).length);
    
    // Update comments list to reflect the vote
    const updatedComments = comments.map(comment => {
      if (comment.id === commentId) {
        // Remove any previous vote by this user
        const previousVote = userVotes[commentId]?.type;
        const updatedVotes = { ...comment.votes };
        
        if (previousVote) {
          updatedVotes[previousVote] = Math.max(0, updatedVotes[previousVote] - 1);
        }
        
        // Add the new vote
        updatedVotes[voteType] = updatedVotes[voteType] + 1;
        
        return {
          ...comment,
          votes: updatedVotes
        };
      }
      return comment;
    });
    
    setComments(updatedComments);
    
    // Call onChange to persist the votes
    if (onChange) {
      onChange(newUserVotes);
    }
  };
  
  // Render sample comments in preview mode
  const renderPreviewComments = () => {
    const sampleComments: CommentWithVotes[] = [
      {
        id: '1',
        text: 'This is a sample comment that participants will vote on. The content will come from your selected text module.',
        userId: 'user1',
        createdAt: new Date().toISOString(),
        votes: { approve: 5, disapprove: 2, pass: 1 }
      },
      {
        id: '2',
        text: 'Participants will be asked to approve, disapprove, or pass on each comment.',
        userId: 'user2',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        votes: { approve: 3, disapprove: 4, pass: 2 }
      },
      {
        id: '3',
        text: 'You can customize the labels for the voting buttons in the module configuration.',
        userId: 'user3',
        createdAt: new Date(Date.now() - 7200000).toISOString(),
        votes: { approve: 7, disapprove: 1, pass: 0 }
      }
    ];
    
    return sampleComments.map(comment => renderCommentCard(comment, true));
  };
  
  // Render a single comment card
  const renderCommentCard = (comment: CommentWithVotes, isPreview = false) => {
    const userVote = userVotes[comment.id]?.type;
    
    return (
      <Card key={comment.id} variant="outlined" sx={{ mb: 2, position: 'relative' }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center' }}>
              <PersonIcon sx={{ fontSize: 14, mr: 0.5 }} />
              {comment.userId}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center' }}>
              <ScheduleIcon sx={{ fontSize: 14, mr: 0.5 }} />
              {new Date(comment.createdAt).toLocaleString()}
            </Typography>
          </Box>
          
          <Typography variant="body1" sx={{ my: 1 }}>
            {processModuleReferences(comment.text, moduleValues)}
          </Typography>
          
          {comment.likertValue && sourceLikertModule && (
            <Chip 
              label={`Opinion: ${comment.likertValue}/${sourceLikertModule.steps}`} 
              size="small" 
              color="primary" 
              variant="outlined"
              sx={{ mt: 1 }}
            />
          )}
        </CardContent>
        
        <Divider />
        
        <CardActions sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Box>
            <Tooltip title={approveLabel}>
              <Badge 
                badgeContent={comment.votes.approve} 
                color="success"
                showZero={false}
                sx={{ mx: 1 }}
              >
                <IconButton
                  color={userVote === 'approve' ? 'success' : 'default'}
                  onClick={() => handleVote(comment.id, 'approve')}
                  disabled={isEditing || isPreview}
                >
                  <ThumbUpIcon />
                </IconButton>
              </Badge>
            </Tooltip>
            
            <Tooltip title={disapproveLabel}>
              <Badge 
                badgeContent={comment.votes.disapprove} 
                color="error"
                showZero={false}
                sx={{ mx: 1 }}
              >
                <IconButton
                  color={userVote === 'disapprove' ? 'error' : 'default'}
                  onClick={() => handleVote(comment.id, 'disapprove')}
                  disabled={isEditing || isPreview}
                >
                  <ThumbDownIcon />
                </IconButton>
              </Badge>
            </Tooltip>
            
            <Tooltip title={passLabel}>
              <Badge 
                badgeContent={comment.votes.pass} 
                color="default"
                showZero={false}
                sx={{ mx: 1 }}
              >
                <IconButton
                  color={userVote === 'pass' ? 'primary' : 'default'}
                  onClick={() => handleVote(comment.id, 'pass')}
                  disabled={isEditing || isPreview}
                >
                  <SkipNextIcon />
                </IconButton>
              </Badge>
            </Tooltip>
          </Box>
          
          {userVote && (
            <Typography variant="caption" color="text.secondary">
              You voted: {userVote === 'approve' ? approveLabel : userVote === 'disapprove' ? disapproveLabel : passLabel}
            </Typography>
          )}
        </CardActions>
      </Card>
    );
  };
  
  // Render the progress bar
  const renderProgressBar = () => {
    if (isEditing) return null;
    
    const percentage = Math.min(100, Math.round((votesCompleted / votesRequired) * 100));
    
    return (
      <Box sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="body2">
            Your voting progress: {votesCompleted}/{votesRequired} required
          </Typography>
          <Typography variant="body2">
            {percentage}%
          </Typography>
        </Box>
        <Box
          sx={{
            width: '100%',
            height: 8,
            bgcolor: alpha(theme.palette.primary.main, 0.2),
            borderRadius: 1,
            overflow: 'hidden'
          }}
        >
          <Box
            sx={{
              width: `${percentage}%`,
              height: '100%',
              bgcolor: 'primary.main',
              transition: 'width 0.3s ease'
            }}
          />
        </Box>
      </Box>
    );
  };
  
  // Render the module
  return (
    <BaseModule 
      module={module} 
      onDelete={onDelete}
      onUpdateId={onUpdateId}
      onUpdateModule={onUpdateModule}
      isEditing={isEditing}
      isDragging={isDragging}
      existingModuleIds={existingModuleIds}
      moduleValues={moduleValues}
      existingModules={existingModules}
      showDebug={showDebug}
    >
      {/* Sort controls */}
      {(comments.length > 0 || isEditing) && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <CommentIcon sx={{ mr: 1, color: 'text.secondary' }} />
            <Typography variant="subtitle1">
              {isEditing ? 'Comment Voting' : `Comments to vote on (${comments.length})`}
            </Typography>
          </Box>
          
          {sortOrder && (
            <Button
              startIcon={<SortIcon />}
              size="small"
              onClick={() => setSortOrder(sortOrder === 'time' ? 'opinion' : 'time')}
              disabled={!sourceLikertModule || isEditing}
            >
              Sort by {sortOrder === 'time' ? 'Time' : 'Opinion'}
            </Button>
          )}
        </Box>
      )}
      
      {/* Progress bar */}
      {renderProgressBar()}
      
      {/* Source module warnings */}
      {!sourceTextModule && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This module requires a text module to be linked. Please edit the module settings to select a text module.
        </Alert>
      )}
      
      {sortOrder === 'opinion' && !sourceLikertModule && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Sorting by opinion requires a likert module to be linked. Please edit the module settings or change the sort order.
        </Alert>
      )}
      
      {/* Loading state */}
      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
          <CircularProgress />
        </Box>
      )}
      
      {/* Error state */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      
      {/* No comments state */}
      {!loading && !error && comments.length === 0 && !isEditing && (
        <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="subtitle1" color="text.secondary">
            No comments available yet
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Once other participants have submitted their responses, comments will appear here for you to vote on.
          </Typography>
        </Paper>
      )}
      
      {/* Preview mode */}
      {isEditing && (
        <Box>
          <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: alpha(theme.palette.info.main, 0.05) }}>
            <Typography variant="subtitle2" color="info.main">
              Configuration Preview
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Source Text Module: {sourceTextModule ? sourceTextModule.title : 'Not selected'}
            </Typography>
            <Typography variant="body2">
              Source Likert Module: {sourceLikertModule ? sourceLikertModule.title : 'Not selected'}
            </Typography>
            <Typography variant="body2">
              Sort Order: {sortOrder === 'time' ? 'By Time' : 'By Opinion'}
            </Typography>
            <Typography variant="body2">
              Required Votes: {votesRequired}
            </Typography>
            <Typography variant="body2">
              Vote Labels: {approveLabel} / {disapproveLabel} / {passLabel}
            </Typography>
          </Paper>
          
          <Box>
            {renderPreviewComments()}
          </Box>
        </Box>
      )}
      
      {/* Comment list */}
      {!isEditing && !loading && !error && comments.length > 0 && (
        <Box>
          {comments.map(comment => renderCommentCard(comment))}
        </Box>
      )}
      
      {/* Debug information */}
      {showDebug && !isEditing && (
        <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
          <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
          <Typography variant="body2">Module ID: {module.id}</Typography>
          <Typography variant="body2">Source Text Module: {sourceTextModule?.id || 'None'}</Typography>
          <Typography variant="body2">Source Likert Module: {sourceLikertModule?.id || 'None'}</Typography>
          <Typography variant="body2">Sort Order: {sortOrder}</Typography>
          <Typography variant="body2">Comments: {comments.length}</Typography>
          <Typography variant="body2">Votes Cast: {votesCompleted}/{votesRequired}</Typography>
        </Box>
      )}
    </BaseModule>
  );
};

export default CommentVotingModule; 