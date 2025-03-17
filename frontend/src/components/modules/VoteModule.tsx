import React from 'react';
import { 
  Box, 
  IconButton, 
  Typography, 
  useTheme, 
  alpha, 
  Stack, 
  Paper,
  Badge
} from '@mui/material';
import {
  ThumbUp, 
  ThumbDown,
  RemoveCircleOutline
} from '@mui/icons-material';
import BaseModule from './BaseModule';
import { VoteModule as VoteModuleType, ModuleBase } from '../../types/modules';
import { processModuleReferences } from '../../utils/moduleReferences';

interface Comment {
  id: string;
  text: string;
  votes: {
    up: number;
    down: number;
    neutral: number;
  };
}

interface VoteModuleProps {
  module: VoteModuleType;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  comments?: Comment[];
  onVote?: (commentId: string, voteType: 'up' | 'down' | 'neutral') => void;
  existingModuleIds?: string[];
  moduleValues?: Record<string, any>;
  value?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  existingModules?: ModuleBase[];
  showDebug?: boolean;
}

const VoteModule: React.FC<VoteModuleProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing = false,
  isDragging = false,
  comments = [],
  onVote,
  existingModuleIds = [],
  moduleValues = {},
  value = {},
  onChange,
  existingModules = [],
  showDebug = false
}) => {
  const theme = useTheme();

  // Process module references in comment text
  const renderCommentText = (text: string) => {
    if (isEditing || !text.includes('{')) {
      return text;
    }

    // For preview mode, we'll use dangerouslySetInnerHTML to render the processed HTML
    return (
      <Typography 
        component="span" 
        dangerouslySetInnerHTML={{ __html: processModuleReferences(text, moduleValues, module.id) }}
        sx={{
          '& span': { 
            display: 'inline',
            lineHeight: 'inherit'
          }
        }}
      />
    );
  };

  // Handle vote changes
  const handleVote = (commentId: string, voteType: 'up' | 'down' | 'neutral') => {
    if (isEditing || !onChange) return;
    
    // Update the vote count in the value object
    const newValue = {
      ...value,
      [commentId]: {
        ...value[commentId],
        [voteType]: ((value[commentId]?.[voteType] || 0) + 1)
      }
    };
    
    onChange(newValue);
    onVote?.(commentId, voteType);
  };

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
    >
      <Stack spacing={2}>
        {!comments || comments.length === 0 ? (
          <Typography color="text.secondary">
            No comments available for voting yet.
          </Typography>
        ) : (
          comments.map((comment) => (
            <Paper
              key={comment.id}
              variant="outlined"
              sx={{ p: 2 }}
            >
              <Typography gutterBottom>
                {renderCommentText(comment.text)}
              </Typography>
              <Box 
                sx={{ 
                  display: 'flex', 
                  alignItems: 'center',
                  gap: 2,
                  mt: 1
                }}
              >
                {module.upvoteEnabled && (
                  <Badge 
                    badgeContent={value[comment.id]?.up || 0} 
                    color="primary"
                    max={999}
                  >
                    <IconButton
                      color="primary"
                      onClick={() => handleVote(comment.id, 'up')}
                      disabled={isEditing}
                    >
                      <ThumbUp />
                    </IconButton>
                  </Badge>
                )}

                {module.downvoteEnabled && (
                  <Badge 
                    badgeContent={value[comment.id]?.down || 0} 
                    color="error"
                    max={999}
                  >
                    <IconButton
                      color="error"
                      onClick={() => handleVote(comment.id, 'down')}
                      disabled={isEditing}
                    >
                      <ThumbDown />
                    </IconButton>
                  </Badge>
                )}

                {module.neutralEnabled && (
                  <Badge 
                    badgeContent={value[comment.id]?.neutral || 0} 
                    color="default"
                    max={999}
                  >
                    <IconButton
                      onClick={() => handleVote(comment.id, 'neutral')}
                      disabled={isEditing}
                    >
                      <RemoveCircleOutline />
                    </IconButton>
                  </Badge>
                )}
              </Box>
            </Paper>
          ))
        )}
      </Stack>
      
      {showDebug && !isEditing && (
        <Box sx={{ mt: 2, p: 2, borderRadius: 1, bgcolor: alpha(theme.palette.info.light, 0.1), border: '1px dashed', borderColor: 'info.light' }}>
          <Typography variant="subtitle2" color="info.main">Debug Info</Typography>
          <Typography variant="body2">Module ID: {module.id}</Typography>
          <Typography variant="body2">Vote Options: 
            {module.upvoteEnabled ? ' Upvote' : ''}
            {module.downvoteEnabled ? ' Downvote' : ''}
            {module.neutralEnabled ? ' Neutral' : ''}
          </Typography>
          <Typography variant="body2">Comments: {comments?.length || 0}</Typography>
          <Typography variant="body2">Total Votes: {
            Object.values(value || {}).reduce((sum, votes) => {
              const total = ((votes?.up || 0) + (votes?.down || 0) + (votes?.neutral || 0));
              return sum + total;
            }, 0)
          }</Typography>
        </Box>
      )}
    </BaseModule>
  );
};

export default VoteModule; 