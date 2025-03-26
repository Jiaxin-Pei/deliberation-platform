import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  AppBar,
  Box,
  CssBaseline,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Button,
  Divider,
  useTheme,
  useMediaQuery,
  Avatar,
  Menu,
  MenuItem,
  Badge,
  ListItemButton,
  Collapse,
  Tooltip,
  Paper,
  Breadcrumbs,
  Container
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  Add as AddIcon,
  People as PeopleIcon,
  Assessment as AssessmentIcon,
  ExitToApp as LogoutIcon,
  AccountCircle as AccountCircleIcon,
  Settings as SettingsIcon,
  ExpandLess as ExpandLessIcon,
  ExpandMore as ExpandMoreIcon,
  Notifications as NotificationsIcon,
  CheckCircle as CheckCircleIcon,
  BarChart as BarChartIcon,
  FormatListBulleted as ModulesIcon,
  Lightbulb as LightbulbIcon,
  HelpOutline as HelpIcon,
  NavigateNext as NavigateNextIcon,
  Ballot as BallotIcon,
  KeyboardArrowLeft as KeyboardArrowLeftIcon,
  KeyboardArrowRight as KeyboardArrowRightIcon
} from '@mui/icons-material';
import { useAuth } from '../hooks/useAuth';
import axios from 'axios';

const drawerWidth = 280;
const collapsedDrawerWidth = 68;

interface LayoutProps {
  children: React.ReactNode;
}

// Extended interfaces for type safety
interface UserProfile {
  email?: string;
  id?: string;
}

interface Deliberation {
  id: string;
  title: string;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [notificationAnchorEl, setNotificationAnchorEl] = useState<null | HTMLElement>(null);
  const [notificationsCount, setNotificationsCount] = useState(0);
  const [expandDeliberations, setExpandDeliberations] = useState(false);
  const [recentDeliberations, setRecentDeliberations] = useState<Deliberation[]>([]);
  
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  const isProfileMenuOpen = Boolean(anchorEl);
  const isNotificationsMenuOpen = Boolean(notificationAnchorEl);
  
  // Get user display name from email or use default
  const getUserDisplayName = () => {
    if (!user?.email) return 'User';
    return user.email.split('@')[0];
  };
  
  // Get avatar letter from email or use default
  const getAvatarLetter = () => {
    if (!user?.email) return 'U';
    return user.email[0].toUpperCase();
  };
  
  // Get page title based on path
  const getPageTitle = () => {
    const path = location.pathname;
    const pathParts = path.split('/').filter(Boolean);
    
    if (path === '/' || path === '/dashboard') return 'Dashboard';
    if (path === '/create') return 'Create Deliberation';
    
    if (pathParts[0] === 'deliberation' && pathParts.length > 1) {
      // Find deliberation title in recent deliberations
      const deliberation = recentDeliberations.find(d => d.id === pathParts[1]);
      return deliberation ? `Deliberation: ${deliberation.title}` : 'Deliberation Details';
    }
    
    return 'Deliberation Platform';
  };
  
  // Fetch recent deliberations
  useEffect(() => {
    const fetchRecentDeliberations = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        
        const response = await axios.get('http://localhost:8000/api/deliberations?limit=5', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        setRecentDeliberations(response.data.map((d: any) => ({ id: d.id, title: d.title })));
      } catch (error) {
        console.error('Failed to fetch recent deliberations', error);
      }
    };
    
    fetchRecentDeliberations();
  }, [location.pathname]);
  
  // Handle breadcrumb generation
  const renderBreadcrumbs = () => {
    const path = location.pathname;
    const pathParts = path.split('/').filter(Boolean);
    
    if (path === '/' || path === '/dashboard') {
      return (
        <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} aria-label="breadcrumb">
          <Typography color="primary">Dashboard</Typography>
        </Breadcrumbs>
      );
    }
    
    if (path === '/create') {
      return (
        <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} aria-label="breadcrumb">
          <Link to="/dashboard" style={{ textDecoration: 'none', color: 'inherit' }}>Dashboard</Link>
          <Typography color="primary">Create Deliberation</Typography>
        </Breadcrumbs>
      );
    }
    
    if (pathParts[0] === 'deliberation' && pathParts.length > 1) {
      return (
        <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} aria-label="breadcrumb">
          <Link to="/dashboard" style={{ textDecoration: 'none', color: 'inherit' }}>Dashboard</Link>
          <Typography color="primary">Deliberation Details</Typography>
        </Breadcrumbs>
      );
    }
    
    return null;
  };

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const toggleDrawerExpansion = () => {
    setDrawerExpanded(!drawerExpanded);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };
  
  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  
  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };
  
  const handleNotificationsOpen = (event: React.MouseEvent<HTMLElement>) => {
    setNotificationAnchorEl(event.currentTarget);
    setNotificationsCount(0);
  };
  
  const handleNotificationsClose = () => {
    setNotificationAnchorEl(null);
  };
  
  const handleToggleDeliberations = () => {
    setExpandDeliberations(!expandDeliberations);
  };

  const menuItems = [
    { text: 'Dashboard', icon: <DashboardIcon />, path: '/dashboard' },
    { text: 'Create Deliberation', icon: <AddIcon />, path: '/create' }
  ];
  
  const renderProfileMenu = (
    <Menu
      anchorEl={anchorEl}
      id="profile-menu"
      keepMounted
      open={isProfileMenuOpen}
      onClose={handleProfileMenuClose}
      PaperProps={{
        sx: {
          width: 220,
          maxWidth: '100%',
          mt: 1
        }
      }}
    >
      <Box sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Avatar sx={{ bgcolor: 'primary.main' }}>
          {getAvatarLetter()}
        </Avatar>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>{getUserDisplayName()}</Typography>
          <Typography variant="body2" color="text.secondary">{user?.email || 'user@example.com'}</Typography>
        </Box>
      </Box>
      <Divider />
      <MenuItem onClick={() => { navigate('/profile'); handleProfileMenuClose(); }}>
        <ListItemIcon>
          <AccountCircleIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>My Profile</ListItemText>
      </MenuItem>
      <MenuItem onClick={() => { navigate('/settings'); handleProfileMenuClose(); }}>
        <ListItemIcon>
          <SettingsIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Settings</ListItemText>
      </MenuItem>
      <Divider />
      <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
        <ListItemIcon sx={{ color: 'error.main' }}>
          <LogoutIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Logout</ListItemText>
      </MenuItem>
    </Menu>
  );
  
  const renderNotificationsMenu = (
    <Menu
      anchorEl={notificationAnchorEl}
      id="notifications-menu"
      keepMounted
      open={isNotificationsMenuOpen}
      onClose={handleNotificationsClose}
      PaperProps={{
        sx: {
          width: 320,
          maxWidth: '100%',
          mt: 1
        }
      }}
    >
      <Box sx={{ px: 2, py: 1.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>Notifications</Typography>
      </Box>
      <Divider />
      <MenuItem>
        <ListItemIcon>
          <CheckCircleIcon fontSize="small" color="success" />
        </ListItemIcon>
        <ListItemText primary="Your deliberation is now active" secondary="2 hours ago" />
      </MenuItem>
      <MenuItem>
        <ListItemIcon>
          <PeopleIcon fontSize="small" color="info" />
        </ListItemIcon>
        <ListItemText primary="New response recorded" secondary="4 hours ago" />
      </MenuItem>
      <Box sx={{ px: 2, py: 1, textAlign: 'center' }}>
        <Button size="small" onClick={() => { navigate('/notifications'); handleNotificationsClose(); }}>
          View All Notifications
        </Button>
      </Box>
    </Menu>
  );

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ 
        background: 'linear-gradient(45deg, #2563eb 30%, #60a5fa 90%)',
        color: 'white',
        px: drawerExpanded ? 3 : 2,
        py: 2,
        justifyContent: drawerExpanded ? 'flex-start' : 'center'
      }}>
        {drawerExpanded ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LightbulbIcon sx={{ fontSize: 28 }} />
            <Typography variant="h6" noWrap component="div" sx={{ fontWeight: 700 }}>
              deliberation.io
            </Typography>
          </Box>
        ) : (
          <LightbulbIcon sx={{ fontSize: 28 }} />
        )}
      </Toolbar>
      
      {/* User profile card in sidebar - only shown when expanded */}
      {drawerExpanded && (
        <Box sx={{ p: 2 }}>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: 'background.default' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar sx={{ bgcolor: 'primary.main' }}>
                {getAvatarLetter()}
              </Avatar>
              <Box sx={{ overflow: 'hidden' }}>
                <Typography variant="subtitle2" noWrap sx={{ fontWeight: 'bold' }}>
                  {getUserDisplayName()}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {user?.email || 'user@example.com'}
                </Typography>
              </Box>
            </Box>
          </Paper>
        </Box>
      )}
      
      <Divider />
      
      {/* Drawer expand/collapse toggle */}
      <Box sx={{ px: 2, pt: 1, pb: 0 }}>
        <IconButton 
          onClick={toggleDrawerExpansion} 
          sx={{ 
            mb: 1, 
            width: '100%', 
            borderRadius: 2,
            justifyContent: drawerExpanded ? 'flex-start' : 'center',
            '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.04)' },
          }}
        >
          {drawerExpanded ? (
            <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Collapse</Typography>
              <KeyboardArrowLeftIcon fontSize="small" />
            </Box>
          ) : (
            <KeyboardArrowRightIcon fontSize="small" />
          )}
        </IconButton>
      </Box>
      
      <List sx={{ flex: 1, px: 2 }} component="nav">
        {/* Main navigation menu items */}
        {menuItems.map((item) => (
          <ListItem
            disablePadding
            key={item.text}
            sx={{ mb: 0.5 }}
          >
            <ListItemButton
              onClick={() => {
                navigate(item.path);
                if (isMobile) {
                  setMobileOpen(false);
                }
              }}
              selected={location.pathname === item.path}
              sx={{
                borderRadius: 2,
                justifyContent: drawerExpanded ? 'flex-start' : 'center',
                minHeight: 44,
                px: drawerExpanded ? 3 : 2,
                '&.Mui-selected': {
                  backgroundColor: 'primary.light',
                  color: 'white',
                  '&:hover': {
                    backgroundColor: 'primary.main',
                  },
                  '& .MuiListItemIcon-root': {
                    color: 'white',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: drawerExpanded ? 40 : 0, mr: drawerExpanded ? 'auto' : 0 }}>
                {item.icon}
              </ListItemIcon>
              {drawerExpanded && <ListItemText primary={item.text} />}
            </ListItemButton>
          </ListItem>
        ))}
        
        {/* Recent deliberations dropdown - only show toggle if expanded */}
        <ListItem disablePadding sx={{ mb: 0.5 }}>
          <ListItemButton
            onClick={drawerExpanded ? handleToggleDeliberations : () => navigate('/dashboard')}
            sx={{ 
              borderRadius: 2,
              justifyContent: drawerExpanded ? 'flex-start' : 'center',
              minHeight: 44,
              px: drawerExpanded ? 3 : 2
            }}
          >
            <ListItemIcon sx={{ minWidth: drawerExpanded ? 40 : 0, mr: drawerExpanded ? 'auto' : 0 }}>
              <BallotIcon />
            </ListItemIcon>
            {drawerExpanded && (
              <>
                <ListItemText primary="My Deliberations" />
                {expandDeliberations ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </>
            )}
          </ListItemButton>
        </ListItem>
        
        {/* Only show expanded deliberations if drawer is expanded */}
        {drawerExpanded && (
          <Collapse in={expandDeliberations} timeout="auto" unmountOnExit>
            <List component="div" disablePadding>
              {recentDeliberations.length > 0 ? (
                recentDeliberations.map((deliberation) => (
                  <ListItemButton
                    key={deliberation.id}
                    sx={{ pl: 4, borderRadius: 2, my: 0.5 }}
                    onClick={() => {
                      navigate(`/deliberation/${deliberation.id}`);
                      if (isMobile) {
                        setMobileOpen(false);
                      }
                    }}
                    selected={location.pathname === `/deliberation/${deliberation.id}`}
                  >
                    <ListItemText 
                      primary={deliberation.title} 
                      primaryTypographyProps={{ 
                        noWrap: true,
                        fontSize: '0.875rem'
                      }}
                    />
                  </ListItemButton>
                ))
              ) : (
                <ListItemButton
                  sx={{ pl: 4, borderRadius: 2, my: 0.5 }}
                  onClick={() => navigate('/create')}
                >
                  <ListItemText 
                    primary="No deliberations yet" 
                    secondary="Click to create one"
                    primaryTypographyProps={{ fontSize: '0.875rem' }}
                  />
                </ListItemButton>
              )}
              
              <ListItemButton
                sx={{ pl: 4, borderRadius: 2, my: 0.5, color: 'primary.main' }}
                onClick={() => navigate('/dashboard')}
              >
                <ListItemText 
                  primary="View all deliberations" 
                  primaryTypographyProps={{ 
                    fontSize: '0.875rem',
                    fontWeight: 'medium'
                  }} 
                />
              </ListItemButton>
            </List>
          </Collapse>
        )}
        
        {/* Secondary features */}
        <Divider sx={{ my: 2 }} />
        
        <ListItem disablePadding sx={{ mb: 0.5 }}>
          <ListItemButton
            onClick={() => navigate('/analytics')}
            sx={{ 
              borderRadius: 2,
              justifyContent: drawerExpanded ? 'flex-start' : 'center',
              minHeight: 44,
              px: drawerExpanded ? 3 : 2
            }}
          >
            <ListItemIcon sx={{ minWidth: drawerExpanded ? 40 : 0, mr: drawerExpanded ? 'auto' : 0 }}>
              <BarChartIcon />
            </ListItemIcon>
            {drawerExpanded && <ListItemText primary="Analytics" />}
          </ListItemButton>
        </ListItem>
        
        <ListItem disablePadding sx={{ mb: 0.5 }}>
          <ListItemButton
            onClick={() => navigate('/settings')}
            sx={{ 
              borderRadius: 2,
              justifyContent: drawerExpanded ? 'flex-start' : 'center',
              minHeight: 44,
              px: drawerExpanded ? 3 : 2
            }}
          >
            <ListItemIcon sx={{ minWidth: drawerExpanded ? 40 : 0, mr: drawerExpanded ? 'auto' : 0 }}>
              <SettingsIcon />
            </ListItemIcon>
            {drawerExpanded && <ListItemText primary="Settings" />}
          </ListItemButton>
        </ListItem>
      </List>
      
      <Divider />
      <Box sx={{ p: 2 }}>
        {drawerExpanded ? (
          <>
            <Button
              variant="outlined"
              fullWidth
              startIcon={<HelpIcon />}
              sx={{ mb: 1.5, justifyContent: 'flex-start', textTransform: 'none' }}
              onClick={() => window.open('https://support.deliberation.io', '_blank')}
            >
              Help Center
            </Button>
            
            <Button
              variant="contained"
              color="error"
              fullWidth
              startIcon={<LogoutIcon />}
              onClick={handleLogout}
              sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
            >
              Logout
            </Button>
          </>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <Tooltip title="Help Center" placement="right">
              <IconButton 
                size="small"
                onClick={() => window.open('https://support.deliberation.io', '_blank')}
              >
                <HelpIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Logout" placement="right">
              <IconButton 
                size="small"
                color="error"
                onClick={handleLogout}
              >
                <LogoutIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        )}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <CssBaseline />
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${drawerExpanded ? drawerWidth : collapsedDrawerWidth}px)` },
          ml: { sm: `${drawerExpanded ? drawerWidth : collapsedDrawerWidth}px` },
          background: 'white',
          color: 'text.primary',
          boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ mr: 2, display: { sm: 'none' } }}
            >
              <MenuIcon />
            </IconButton>
            <Box>
              <Typography variant="h6" noWrap component="div" sx={{ fontWeight: 600 }}>
                {getPageTitle()}
              </Typography>
              {renderBreadcrumbs()}
            </Box>
          </Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Box sx={{ display: { xs: 'none', md: 'flex' } }}>
              <Button
                color="primary"
                onClick={() => navigate('/create')}
                startIcon={<AddIcon />}
                sx={{ mr: 1 }}
              >
                New Deliberation
              </Button>
            </Box>
            
            <Tooltip title="Notifications">
              <IconButton
                color="inherit"
                onClick={handleNotificationsOpen}
              >
                <Badge badgeContent={notificationsCount} color="error">
                  <NotificationsIcon />
                </Badge>
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Account">
              <IconButton
                edge="end"
                color="inherit"
                onClick={handleProfileMenuOpen}
                sx={{ ml: 1 }}
              >
                <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                  {getAvatarLetter()}
                </Avatar>
              </IconButton>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>
      
      {renderProfileMenu}
      {renderNotificationsMenu}
      
      <Box
        component="nav"
        sx={{ width: { sm: drawerExpanded ? drawerWidth : collapsedDrawerWidth }, flexShrink: { sm: 0 } }}
      >
        {isMobile ? (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={handleDrawerToggle}
            ModalProps={{
              keepMounted: true,
            }}
            sx={{
              display: { xs: 'block', sm: 'none' },
              '& .MuiDrawer-paper': {
                boxSizing: 'border-box',
                width: drawerWidth,
                borderRight: 'none',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
              },
            }}
          >
            {drawer}
          </Drawer>
        ) : (
          <Drawer
            variant="permanent"
            sx={{
              display: { xs: 'none', sm: 'block' },
              '& .MuiDrawer-paper': {
                boxSizing: 'border-box',
                width: drawerExpanded ? drawerWidth : collapsedDrawerWidth,
                borderRight: 'none',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
                transition: 'width 225ms cubic-bezier(0.4, 0, 0.6, 1) 0ms',
                overflowX: 'hidden',
              },
            }}
            open
          >
            {drawer}
          </Drawer>
        )}
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { sm: `calc(100% - ${drawerExpanded ? drawerWidth : collapsedDrawerWidth}px)` },
          mt: '64px',
          background: '#f8fafc',
          minHeight: 'calc(100vh - 64px)',
          display: 'flex',
          flexDirection: 'column',
          transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
        }}
      >
        <Container maxWidth="xl" sx={{ flexGrow: 1, py: 3 }}>
          {children}
        </Container>
        
        <Box 
          component="footer" 
          sx={{ 
            py: 2,
            textAlign: 'center',
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'white',
            mt: 'auto'
          }}
        >
          <Typography variant="body2" color="text.secondary">
            © {new Date().getFullYear()} Deliberation Platform. All rights reserved.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default Layout; 