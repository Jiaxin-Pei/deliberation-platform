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
  CircularProgress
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

interface Participant {
  id: string;
  email: string;
  status: string;
  joined_at: string;
}

const ManageDeliberation: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openInviteDialog, setOpenInviteDialog] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLoading, setInviteLoading] = useState(false);

  useEffect(() => {
    const fetchDeliberation = async () => {
      try {
        const response = await axios.get(
          `http://localhost:8000/api/deliberations/${id}`,
          {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          }
        );
        setDeliberation(response.data);
      } catch (err) {
        setError('Failed to load deliberation');
      } finally {
        setLoading(false);
      }
    };

    const fetchParticipants = async () => {
      try {
        const response = await axios.get(
          `http://localhost:8000/api/deliberations/${id}/participants`,
          {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          }
        );
        setParticipants(response.data);
      } catch (err) {
        console.error('Failed to load participants:', err);
      }
    };

    fetchDeliberation();
    fetchParticipants();
  }, [id]);

  const handleInviteParticipant = async () => {
    setInviteLoading(true);
    try {
      await axios.post(
        `http://localhost:8000/api/deliberations/${id}/invite`,
        { email: inviteEmail },
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }
      );
      setInviteEmail('');
      setOpenInviteDialog(false);
    } catch (err) {
      setError('Failed to invite participant');
    } finally {
      setInviteLoading(false);
    }
  };

  const handleStartDeliberation = async () => {
    try {
      await axios.post(
        `http://localhost:8000/api/deliberations/${id}/start`,
        {},
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }
      );
      // Refresh deliberation data
      const response = await axios.get(
        `http://localhost:8000/api/deliberations/${id}`,
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }
      );
      setDeliberation(response.data);
    } catch (err) {
      setError('Failed to start deliberation');
    }
  };

  const handleEndDeliberation = async () => {
    try {
      await axios.post(
        `http://localhost:8000/api/deliberations/${id}/end`,
        {},
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }
      );
      // Refresh deliberation data
      const response = await axios.get(
        `http://localhost:8000/api/deliberations/${id}`,
        {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }
      );
      setDeliberation(response.data);
    } catch (err) {
      setError('Failed to end deliberation');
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

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4 }}>
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Paper sx={{ p: 3 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                <Typography variant="h4" component="h1">
                  {deliberation.title}
                </Typography>
                <Chip
                  label={deliberation.status}
                  color={
                    deliberation.status === 'draft'
                      ? 'default'
                      : deliberation.status === 'active'
                      ? 'success'
                      : 'error'
                  }
                />
              </Box>

              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              <Typography variant="body1" paragraph>
                {deliberation.description}
              </Typography>

              <Box sx={{ mt: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Key Discussion Question
                </Typography>
                <Typography variant="body1" paragraph>
                  {deliberation.key_discussion_question}
                </Typography>

                <Typography variant="h6" gutterBottom>
                  Voting Question
                </Typography>
                <Typography variant="body1" paragraph>
                  {deliberation.voting_question}
                </Typography>
              </Box>

              <Box sx={{ mt: 3 }}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => setOpenInviteDialog(true)}
                  sx={{ mr: 2 }}
                >
                  Invite Participant
                </Button>
                {deliberation.status === 'draft' && (
                  <Button
                    variant="contained"
                    color="success"
                    onClick={handleStartDeliberation}
                  >
                    Start Deliberation
                  </Button>
                )}
                {deliberation.status === 'active' && (
                  <Button
                    variant="contained"
                    color="error"
                    onClick={handleEndDeliberation}
                  >
                    End Deliberation
                  </Button>
                )}
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h5" gutterBottom>
                Participants
              </Typography>
              <Grid container spacing={2}>
                {participants.map((participant) => (
                  <Grid item xs={12} sm={6} md={4} key={participant.id}>
                    <Paper sx={{ p: 2 }}>
                      <Typography variant="subtitle1">{participant.email}</Typography>
                      <Chip
                        label={participant.status}
                        size="small"
                        color={
                          participant.status === 'pending'
                            ? 'warning'
                            : participant.status === 'active'
                            ? 'success'
                            : 'default'
                        }
                        sx={{ mt: 1 }}
                      />
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      <Dialog open={openInviteDialog} onClose={() => setOpenInviteDialog(false)}>
        <DialogTitle>Invite Participant</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Email Address"
            type="email"
            fullWidth
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenInviteDialog(false)}>Cancel</Button>
          <Button
            onClick={handleInviteParticipant}
            variant="contained"
            disabled={inviteLoading}
          >
            {inviteLoading ? 'Inviting...' : 'Invite'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ManageDeliberation; 