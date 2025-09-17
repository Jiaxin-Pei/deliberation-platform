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
  Person as PersonIcon,
  NavigateBefore,
  NavigateNext,
} from '@mui/icons-material';
import BaseModule from './BaseModule';
import { CommentVotingModule as CommentVotingModuleType, ModuleBase, TextModule, LikertModule, SeedComment } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';
import { apiService } from '../../utils/api';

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
  };
  voteStats?: {
    approve: number;
    disapprove: number;
    pass: number;
    total: number;
    approval_rate: number;
    score: number;
  };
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
  const [sortOrder, setSortOrder] = useState<string>(module.sortOrder || 'random');
  const [votesRequired, setVotesRequired] = useState<number>(module.minCommentsToVote || 3);
  const [votesCompleted, setVotesCompleted] = useState<number>(0);
  const [showValidationError, setShowValidationError] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [voteStatistics, setVoteStatistics] = useState<Record<string, any>>({});
  const commentsPerPage = module.commentsPerPage || 5;
  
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
      // Filter out metadata keys (starting with '_') when counting votes
      const voteKeys = Object.keys(value).filter(key => !key.startsWith('_'));
      setUserVotes(value);
      setVotesCompleted(voteKeys.length);
    }
  }, [value]);
  
  // Fetch vote statistics
  const fetchVoteStatistics = async () => {
    // Skip if editing, but always fetch if using vote-based sorting even if not displaying stats
    const needsVoteStats = (module.displayVoteStats && module.displayVoteStats.length > 0) || 
                          (sortOrder && (sortOrder.includes('votes_') || sortOrder.includes('score_')));
    
    if (isEditing || !needsVoteStats) return;
    
    const urlParts = window.location.pathname.split('/');
    const deliberationId = urlParts.find((part, idx) => 
      urlParts[idx - 1] === 'deliberation' || urlParts[idx - 1] === 'participate'
    );
    
    if (!deliberationId) return;
    
    try {
      const response = await apiService.getCommentVoteStatistics(deliberationId, module.id);
      const stats = response.data || {};
      setVoteStatistics(stats);
      
      // Update comments with their statistics and re-sort if needed
      setComments(prevComments => {
        const updatedComments = prevComments.map(comment => ({
          ...comment,
          voteStats: stats[comment.text] || undefined
        }));
        
        // Re-sort comments if using vote-based sorting
        if (sortOrder && (sortOrder.includes('votes_') || sortOrder.includes('score_'))) {
          return sortComments(updatedComments, sortOrder);
        }
        
        return updatedComments;
      });
    } catch (error) {
      console.error('Failed to fetch vote statistics:', error);
    }
  };
  
    // Fetch comments from the API and include seed comments
  useEffect(() => {
    const fetchComments = async () => {
      try {
        setLoading(true);
        setError(null);
        
        let processedComments: CommentWithVotes[] = [];
        
        // Only fetch API comments if there's a text module and we're not in editing mode
        if (sourceTextModule && !isEditing) {
          // In participation mode, fetch real comments from API
          // Get deliberation ID from URL
          const urlParts = window.location.pathname.split('/');
          const deliberationId = urlParts.find((part, idx) => 
            urlParts[idx - 1] === 'deliberation' || urlParts[idx - 1] === 'participate'
          );
          
          if (deliberationId) {
            // Cache key for localStorage fallback
            const commentsKey = `deliberation_${deliberationId}_comments_${sourceTextModule.id}`;
            
            try {
              // Always fetch fresh comments from the API first
              console.log(`Fetching fresh comments for module ${sourceTextModule.id}`);
              const response = await apiService.getModuleResponses(deliberationId, sourceTextModule.id);
              
              if (Array.isArray(response.data)) {
                // Process API comments
                processedComments = response.data.map((item: any) => {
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
                
                // Update localStorage cache with fresh data
                localStorage.setItem(commentsKey, JSON.stringify(processedComments));
                console.log(`Cached ${processedComments.length} fresh comments for module ${sourceTextModule.id}`);
              }
            } catch (apiError) {
              console.error(`Failed to fetch fresh comments, trying cache:`, apiError);
              
              // Fallback to cached comments if API fails
              const cachedComments = localStorage.getItem(commentsKey);
              if (cachedComments) {
                try {
                  processedComments = JSON.parse(cachedComments);
                  console.log(`Using ${processedComments.length} cached comments as fallback for module ${sourceTextModule.id}`);
                } catch (parseError) {
                  console.error('Error parsing cached comments:', parseError);
                  setError('Failed to load comments. Please try again later.');
                }
              } else {
                setError('Failed to load comments. Please try again later.');
              }
            }
          }
        }
        
        // Always add seed comments to the list if they exist (both in editing and participation mode)
        if (module.seedComments && module.seedComments.length > 0) {
          const seedCommentsWithVotes: CommentWithVotes[] = module.seedComments.map((seedComment: SeedComment) => ({
            ...seedComment,
            votes: {
              approve: 0,
              disapprove: 0,
              pass: 0
            }
          }));
         
          // Combine seed comments with API comments
          processedComments = [...processedComments, ...seedCommentsWithVotes];
          console.log(`Added ${module.seedComments.length} seed comments to the list`);
        }
        
        // Store the total number of available comments in moduleValues for validation
        if (onChange) {
          const countUpdate = { _commentCount: processedComments.length };
          onChange({ ...userVotes, ...countUpdate });
        }
        
        // Set comments first (will be sorted after vote stats if needed)
        setComments(processedComments);
        setCurrentPage(0); // Reset to first page when new comments are loaded
        
        // Fetch vote statistics after comments are loaded
        await fetchVoteStatistics();
        
        // If not using vote-based sorting, sort now
        if (!sortOrder || (!sortOrder.includes('votes_') && !sortOrder.includes('score_'))) {
          const sortedComments = sortComments(processedComments, sortOrder);
          setComments(sortedComments);
        }
        
      } catch (err) {
        console.error(`Unexpected error during comment fetch:`, err);
        setError('Failed to load comments. Please try again later.');
        if (onChange) {
          onChange({ ...userVotes, _commentCount: 0 });
        }
      } finally {
        setLoading(false);
      }
    };
    
    fetchComments();
  }, [sourceTextModule?.id, isEditing, sortOrder, module.seedComments]);
  

  
  // Update comments when sort order changes without re-fetching
  useEffect(() => {
    if (comments.length > 0) {
      // If switching to vote-based sorting, fetch vote statistics first
      const needsVoteStats = sortOrder && (sortOrder.includes('votes_') || sortOrder.includes('score_'));
      
      if (needsVoteStats && Object.keys(voteStatistics).length === 0) {
        // Fetch vote statistics first, then sort
        fetchVoteStatistics();
      } else {
        // Sort with existing data
        setComments(sortComments([...comments], sortOrder));
        setCurrentPage(0); // Reset to first page when sort order changes
      }
    }
  }, [sortOrder]);
  
  // Generate a deterministic seed for random sorting based on user session and deliberation
  const generateUserSeed = (): number => {
    // Get deliberation ID from URL
    const urlParts = window.location.pathname.split('/');
    const deliberationId = urlParts.find((part, idx) => 
      urlParts[idx - 1] === 'deliberation' || urlParts[idx - 1] === 'participate'
    ) || 'default';
    
    // Get or create a user session ID
    let userSessionId = localStorage.getItem('userSessionId');
    if (!userSessionId) {
      userSessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('userSessionId', userSessionId);
    }
    
    // Create a deterministic seed from deliberation ID, module ID, and user session
    const seedString = `${deliberationId}-${module.id}-${userSessionId}`;
    let hash = 0;
    for (let i = 0; i < seedString.length; i++) {
      const char = seedString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  };

  // Seeded random number generator (Linear Congruential Generator)
  const seededRandom = (seed: number) => {
    let currentSeed = seed;
    return () => {
      currentSeed = (currentSeed * 1664525 + 1013904223) % Math.pow(2, 32);
      return currentSeed / Math.pow(2, 32);
    };
  };

  // Fisher-Yates shuffle with seeded random
  const shuffleWithSeed = (array: CommentWithVotes[], seed: number): CommentWithVotes[] => {
    const shuffled = [...array];
    const random = seededRandom(seed);
    
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    return shuffled;
  };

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
    } else if (order === 'votes_asc') {
      // Sort by total votes (lowest to highest)
      return [...commentsToSort].sort((a, b) => {
        const aTotal = a.voteStats?.total || 0;
        const bTotal = b.voteStats?.total || 0;
        return aTotal - bTotal;
      });
    } else if (order === 'votes_desc') {
      // Sort by total votes (highest to lowest)
      return [...commentsToSort].sort((a, b) => {
        const aTotal = a.voteStats?.total || 0;
        const bTotal = b.voteStats?.total || 0;
        return bTotal - aTotal;
      });
    } else if (order === 'score_asc') {
      // Sort by score (lowest to highest)
      return [...commentsToSort].sort((a, b) => {
        const aScore = a.voteStats?.score || 0;
        const bScore = b.voteStats?.score || 0;
        return aScore - bScore;
      });
    } else if (order === 'score_desc') {
      // Sort by score (highest to lowest)
      return [...commentsToSort].sort((a, b) => {
        const aScore = a.voteStats?.score || 0;
        const bScore = b.voteStats?.score || 0;
        return bScore - aScore;
      });
    } else if (order === 'random') {
      // Use deterministic random shuffle based on user session
      const seed = generateUserSeed();
      return shuffleWithSeed(commentsToSort, seed);
    }
    return commentsToSort;
  };
  
  // Handle voting on a comment
  const handleVote = (commentId: string, voteType: 'approve' | 'disapprove' | 'pass') => {
    if (isEditing) return;
    
    // Find the comment to get its text
    const commentToVote = comments.find(comment => comment.id === commentId);
    if (!commentToVote) return;
    
    // Update local user votes
    const newUserVotes = {
      ...userVotes,
      [commentId]: {
        commentId,
        type: voteType,
        commentText: commentToVote.text // Save the comment text with the vote
      }
    };
    
    // Count only actual votes (exclude metadata keys that start with '_')
    const voteCount = Object.keys(newUserVotes).filter(key => !key.startsWith('_')).length;
    
    setUserVotes(newUserVotes);
    setVotesCompleted(voteCount);
    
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
    
    // Call onChange to persist the votes, preserving the _commentCount property
    if (onChange) {
      // Preserve any metadata like _commentCount
      const metadataKeys = Object.keys(userVotes).filter(key => key.startsWith('_'));
      const metadata = metadataKeys.reduce((obj, key) => {
        obj[key] = userVotes[key];
        return obj;
      }, {} as Record<string, any>);
      
      onChange({ ...newUserVotes, ...metadata, _commentCount: comments.length });
    }
  };
  
  // Render sample comments in preview mode
  const renderPreviewComments = () => {
    let sampleComments: CommentWithVotes[] = [];
    
    // Add seed comments if they exist
    if (module.seedComments && module.seedComments.length > 0) {
      const seedCommentsWithVotes: CommentWithVotes[] = module.seedComments.map((seedComment: SeedComment) => ({
        ...seedComment,
        votes: {
          approve: Math.floor(Math.random() * 10),
          disapprove: Math.floor(Math.random() * 5),
          pass: Math.floor(Math.random() * 3)
        }
      }));
      sampleComments = [...sampleComments, ...seedCommentsWithVotes];
    }
    
    // Add some example user-generated comments
    const exampleComments: CommentWithVotes[] = [
      {
        id: 'example_1',
        text: 'This is a sample comment that participants will vote on. The content will come from your selected text module.',
        userId: 'user1',
        createdAt: new Date().toISOString(),
        votes: { approve: 5, disapprove: 2, pass: 1 }
      },
      {
        id: 'example_2',
        text: 'Participants will be asked to approve, disapprove, or pass on each comment.',
        userId: 'user2',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        votes: { approve: 3, disapprove: 4, pass: 2 }
      },
      {
        id: 'example_3',
        text: 'You can customize the labels for the voting buttons in the module configuration.',
        userId: 'user3',
        createdAt: new Date(Date.now() - 7200000).toISOString(),
        votes: { approve: 7, disapprove: 1, pass: 0 }
      }
    ];
    
    sampleComments = [...sampleComments, ...exampleComments];
    
    // Apply sorting to preview comments (for random, just use a simple shuffle for preview)
    if (sortOrder === 'random') {
      sampleComments = [...sampleComments].sort(() => Math.random() - 0.5);
    } else {
      sampleComments = sortComments(sampleComments, sortOrder);
    }
    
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
              user
            </Typography>
            {comment.id.startsWith('seed_') && isPreview && (
              <Chip 
                label="Seed Comment" 
                size="small" 
                color="secondary" 
                variant="outlined"
                sx={{ fontSize: '0.7rem', height: 20 }}
              />
            )}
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
          
          {/* Display vote statistics if configured and available */}
          {!isPreview && module.displayVoteStats && module.displayVoteStats.length > 0 && comment.voteStats && (
            <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {module.displayVoteStats.map(statType => {
                let label = '';
                let value: string | number = '';
                let color: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' = 'default';
                
                switch (statType) {
                  case 'approve':
                    label = 'Approve';
                    value = comment.voteStats!.approve;
                    color = 'success';
                    break;
                  case 'disapprove':
                    label = 'Disapprove';
                    value = comment.voteStats!.disapprove;
                    color = 'error';
                    break;
                  case 'pass':
                    label = 'Pass';
                    value = comment.voteStats!.pass;
                    color = 'default';
                    break;
                  case 'total':
                    label = 'Total';
                    value = comment.voteStats!.total;
                    color = 'primary';
                    break;
                  case 'approval_rate':
                    label = 'Approval Rate';
                    value = `${Math.round(comment.voteStats!.approval_rate * 100)}%`;
                    color = comment.voteStats!.approval_rate > 0.5 ? 'success' : 'warning';
                    break;
                          case 'score':
                            label = 'Score';
                            value = comment.voteStats!.score > 0 ? `+${comment.voteStats!.score}` : `${comment.voteStats!.score}`;
                            color = comment.voteStats!.score > 0 ? 'success' : comment.voteStats!.score < 0 ? 'error' : 'default';
                            break;
                          default:
                            return null;
                }
                
                return (
                  <Chip
                    key={statType}
                    label={`${label}: ${value}`}
                    size="small"
                    color={color}
                    variant="outlined"
                  />
                );
              })}
            </Box>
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
    // Skip progress display in edit mode
    if (isEditing) return null;
    
    // Don't show progress if there are not enough comments to vote on
    if (comments.length < votesRequired) return null;
    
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
        
        {/* Validation message */}
        {showValidationError && votesCompleted < votesRequired && comments.length >= votesRequired && (
          <Alert severity="error" sx={{ mt: 2 }}>
            Please vote on at least {votesRequired} comments before proceeding to the next page.
          </Alert>
        )}
      </Box>
    );
  };
  
  // Use a side effect to check if page is trying to navigate with insufficient votes
  useEffect(() => {
    // If there are enough comments but not enough votes, show error
    const hasInsufficientVotes = !isEditing && 
                                 comments.length >= votesRequired && 
                                 votesCompleted < votesRequired;
    
    // Check if module is marked as required and validation is failing
    if (module.required && hasInsufficientVotes) {
      setShowValidationError(true);
    } else {
      setShowValidationError(false);
    }
  }, [votesCompleted, votesRequired, comments.length, isEditing, module.required]);

  // Check if the module has enough comments to require voting
  const hasEnoughCommentsToRequireVoting = comments.length >= votesRequired;
  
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
              onClick={() => {
                // Cycle through available sort options
                const sortOptions = ['time', 'opinion', 'votes_desc', 'votes_asc', 'score_desc', 'score_asc', 'random'];
                const currentIndex = sortOptions.indexOf(sortOrder);
                const nextIndex = (currentIndex + 1) % sortOptions.length;
                setSortOrder(sortOptions[nextIndex]);
              }}
              disabled={isEditing}
            >
              Sort: {(() => {
                switch(sortOrder) {
                  case 'time': return 'Time';
                  case 'opinion': return 'Opinion';
                  case 'votes_desc': return 'Votes ↓';
                  case 'votes_asc': return 'Votes ↑';
                  case 'score_desc': return 'Score ↓';
                  case 'score_asc': return 'Score ↑';
                  case 'random': return 'Random';
                  default: return 'Unknown';
                }
              })()}
            </Button>
          )}
        </Box>
      )}
      
      {/* Progress bar */}
      {renderProgressBar()}
      
      {/* Source module warnings */}
      {!sourceTextModule && (!module.seedComments || module.seedComments.length === 0) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This module requires either a text module to be linked or seed comments to be configured. Please edit the module settings to select a text module or add seed comments.
        </Alert>
      )}
      
      {!sourceTextModule && module.seedComments && module.seedComments.length > 0 && isEditing && (
        <Alert severity="info" sx={{ mb: 2 }}>
          This module is showing seed comments only. Link a text module to include participant-generated comments.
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
            {!sourceTextModule && (!module.seedComments || module.seedComments.length === 0) ? (
              <>This module needs either a text module to be linked or seed comments to be configured. Please check the module settings.</>
            ) : (
              <>Once other participants have submitted their responses, comments will appear here for you to vote on.</>
            )}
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
              Sort Order: {(() => {
                switch(sortOrder) {
                  case 'time': return 'By Time';
                  case 'opinion': return 'By Opinion';
                  case 'votes_desc': return 'By Total Votes (High to Low)';
                  case 'votes_asc': return 'By Total Votes (Low to High)';
                  case 'score_desc': return 'By Score (High to Low)';
                  case 'score_asc': return 'By Score (Low to High)';
                  case 'random': return 'Random (Shuffled per user)';
                  default: return 'Unknown';
                }
              })()}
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
          {/* Paginated comments */}
          {comments
            .slice(currentPage * commentsPerPage, (currentPage + 1) * commentsPerPage)
            .map(comment => renderCommentCard(comment))}
          
          {/* Pagination controls */}
          {comments.length > commentsPerPage && (
            <Box sx={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              mt: 3,
              mb: 2 
            }}>
              <Button
                onClick={() => setCurrentPage(prev => prev - 1)}
                disabled={currentPage === 0}
                startIcon={<NavigateBefore />}
                sx={{ visibility: currentPage === 0 ? 'hidden' : 'visible' }}
              >
                Previous
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'center' }}>
                Page {currentPage + 1} of {Math.ceil(comments.length / commentsPerPage)}
              </Typography>
              <Button
                onClick={() => setCurrentPage(prev => prev + 1)}
                disabled={currentPage >= Math.ceil(comments.length / commentsPerPage) - 1}
                endIcon={<NavigateNext />}
                sx={{ visibility: currentPage >= Math.ceil(comments.length / commentsPerPage) - 1 ? 'hidden' : 'visible' }}
              >
                Next
              </Button>
            </Box>
          )}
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