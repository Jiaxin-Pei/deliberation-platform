import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  FormLabel,
  Alert,
  CircularProgress,
  Divider
} from '@mui/material';
import axios from 'axios';

interface Deliberation {
  id: string;
  title: string;
  description: string;
  status: string;
  key_discussion_question: string;
  voting_question: string;
  allow_open_text: boolean;
  allow_visualization: boolean;
  created_at: string;
  updated_at: string;
}

interface Response {
  id: string;
  deliberation_id: string;
  participant_id: string;
  discussion_response: string;
  voting_response: string;
  created_at: string;
  updated_at: string;
}

const ParticipateDeliberation: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [response, setResponse] = useState<Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [discussionResponse, setDiscussionResponse] = useState('');
  const [votingResponse, setVotingResponse] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [deliberationResponse, responseResponse] = await Promise.all([
          axios.get(`http://localhost:8000/api/deliberations/${id}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          }),
          axios.get(`http://localhost:8000/api/deliberations/${id}/response`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          })
        ]);

        setDeliberation(deliberationResponse.data);
        if (responseResponse.data) {
          setResponse(responseResponse.data);
          setDiscussionResponse(responseResponse.data.discussion_response);
          setVotingResponse(responseResponse.data.voting_response);
        }
      } catch (err) {
        setError('Failed to load deliberation data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleSubmit = async () => {
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      if (response) {
        // Update existing response
        await axios.put(
          `http://localhost:8000/api/deliberations/${id}/response`,
          {
            discussion_response: discussionResponse,
            voting_response: votingResponse
          },
          {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          }
        );
      } else {
        // Create new response
        await axios.post(
          `http://localhost:8000/api/deliberations/${id}/response`,
          {
            discussion_response: discussionResponse,
            voting_response: votingResponse
          },
          {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          }
        );
      }
      setSuccess('Your response has been saved successfully');
    } catch (err) {
      setError('Failed to save your response');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress />
      </Box>
    );
  }

  if (!deliberation) {
    return (
      <Container>
        <Alert severity="error">Deliberation not found</Alert>
      </Container>
    );
  }

  if (deliberation.status !== 'active') {
    return (
      <Container>
        <Alert severity="warning">
          This deliberation is not currently active. It may be in draft mode or has ended.
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ mt: 4 }}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            {deliberation.title}
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {success && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {success}
            </Alert>
          )}

          <Typography variant="body1" paragraph>
            {deliberation.description}
          </Typography>

          <Divider sx={{ my: 3 }} />

          <Box sx={{ mb: 4 }}>
            <Typography variant="h6" gutterBottom>
              Discussion Question
            </Typography>
            <Typography variant="body1" paragraph>
              {deliberation.key_discussion_question}
            </Typography>
            <TextField
              fullWidth
              multiline
              rows={6}
              label="Your Response"
              value={discussionResponse}
              onChange={(e) => setDiscussionResponse(e.target.value)}
              disabled={!deliberation.allow_open_text}
            />
          </Box>

          <Box sx={{ mb: 4 }}>
            <Typography variant="h6" gutterBottom>
              Voting Question
            </Typography>
            <Typography variant="body1" paragraph>
              {deliberation.voting_question}
            </Typography>
            <FormControl component="fieldset">
              <RadioGroup
                value={votingResponse}
                onChange={(e) => setVotingResponse(e.target.value)}
              >
                <FormControlLabel value="Yes" control={<Radio />} label="Yes" />
                <FormControlLabel value="No" control={<Radio />} label="No" />
                <FormControlLabel value="Undecided" control={<Radio />} label="Undecided" />
              </RadioGroup>
            </FormControl>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              color="primary"
              onClick={handleSubmit}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Response'}
            </Button>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default ParticipateDeliberation; 