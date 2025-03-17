import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Paper,
  Grid,
  CircularProgress,
  Alert,
  Tabs,
  Tab,
  Divider
} from '@mui/material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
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
  session_id: string;
  opinion_text: string;
  vote: string;
  created_at: string;
  updated_at: string;
  response_metadata: Record<string, any>;
}

interface Participant {
  id: string;
  email: string;
  status: string;
  joined_at: string;
}

const ViewResults: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [deliberation, setDeliberation] = useState<Deliberation | null>(null);
  const [responses, setResponses] = useState<Response[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // First get the deliberation details
        const deliberationResponse = await axios.get(`http://localhost:8000/api/deliberations/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        
        setDeliberation(deliberationResponse.data);
        
        // Then try to get responses and participants, but don't fail if they return 404
        try {
          const responsesResponse = await axios.get(`http://localhost:8000/api/responses/deliberation/${id}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          });
          setResponses(responsesResponse.data);
        } catch (err: any) {
          console.error("Failed to fetch responses:", err);
          if (err.response?.status !== 404) {
            setError('Error loading responses data');
          }
          // If it's a 404, just keep the responses array empty
          setResponses([]);
        }
        
        try {
          const participantsResponse = await axios.get(`http://localhost:8000/api/participants/deliberation/${id}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          });
          setParticipants(participantsResponse.data);
        } catch (err: any) {
          console.error("Failed to fetch participants:", err);
          if (err.response?.status !== 404) {
            setError('Error loading participants data');
          }
          // If it's a 404, just keep the participants array empty
          setParticipants([]);
        }
      } catch (err: any) {
        console.error("Failed to fetch deliberation:", err);
        setError(err.response?.data?.detail || 'Failed to load deliberation data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const getVotingData = () => {
    if (responses.length === 0) {
      return [];
    }

    const votingCounts = responses.reduce((acc, response) => {
      acc[response.vote] = (acc[response.vote] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(votingCounts).map(([response, count]) => ({
      response,
      count
    }));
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
        <Paper sx={{ p: 3 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            {deliberation.title}
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Typography variant="body1" paragraph>
            {deliberation.description}
          </Typography>

          <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
            <Tabs value={activeTab} onChange={handleTabChange}>
              <Tab label="Voting Results" />
              <Tab label="Discussion Responses" />
              <Tab label="Participant Overview" />
            </Tabs>
          </Box>

          {activeTab === 0 && (
            <Box sx={{ height: 400 }}>
              <Typography variant="h6" gutterBottom>
                Voting Results
              </Typography>
              <Typography variant="body1" paragraph>
                {deliberation.voting_question}
              </Typography>
              {responses.length === 0 ? (
                <Alert severity="info">
                  No responses have been submitted yet.
                </Alert>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={getVotingData()}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="response" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="count" fill="#8884d8" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Box>
          )}

          {activeTab === 1 && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Discussion Responses
              </Typography>
              <Typography variant="body1" paragraph>
                {deliberation.key_discussion_question}
              </Typography>
              {responses.length === 0 ? (
                <Alert severity="info">
                  No responses have been submitted yet.
                </Alert>
              ) : (
                <Grid container spacing={3}>
                  {responses.map((response) => (
                    <Grid item xs={12} key={response.id}>
                      <Paper sx={{ p: 2 }}>
                        <Typography variant="body1" paragraph>
                          {response.opinion_text}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Submitted on {new Date(response.created_at).toLocaleDateString()}
                        </Typography>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              )}
            </Box>
          )}

          {activeTab === 2 && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Participant Overview
              </Typography>
              {participants.length === 0 ? (
                <Alert severity="info">
                  No participants have been added yet.
                </Alert>
              ) : (
                <Grid container spacing={2}>
                  {participants.map((participant) => {
                    const participantResponse = responses.find(
                      (r) => r.session_id === participant.id
                    );
                    return (
                      <Grid item xs={12} sm={6} md={4} key={participant.id}>
                        <Paper sx={{ p: 2 }}>
                          <Typography variant="subtitle1">{participant.email}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            Status: {participant.status}
                          </Typography>
                          {participantResponse && (
                            <Typography variant="body2" color="text.secondary">
                              Vote: {participantResponse.vote}
                            </Typography>
                          )}
                        </Paper>
                      </Grid>
                    );
                  })}
                </Grid>
              )}
            </Box>
          )}
        </Paper>
      </Box>
    </Container>
  );
};

export default ViewResults; 