# Frontend Environment Configuration Guide

This guide explains how to configure the frontend environment variables for local development and production deployment.

## Configuration Files

The frontend application uses the following files for environment configuration:
- `.env`: Local environment variables (not committed to git)
- `.env.example`: Example configuration file with documentation
- `Dockerfile`: Contains production environment variable defaults

## Setting Up for Local Development

1. Create a `.env` file in the frontend directory:
```bash
touch .env
```

2. Add the following configuration for local development:
```
# API Configuration
REACT_APP_API_BASE_URL=http://localhost:8000

# Application Configuration
REACT_APP_ENV=development

# Beta Testing Message (appears below login/signup forms)
# Set to empty string to hide the message
REACT_APP_BETA_MESSAGE=Deliberation.io is under beta testing and active development. For tech support, please contact pedropei@stanford.edu

# Build Configuration
GENERATE_SOURCEMAP=true
```

The API base URL points to your local backend server running on port 8000.

## Setting Up for Production

When deploying to a production environment, configure the following variables:

```
# API Configuration
REACT_APP_API_BASE_URL=https://your-domain.com/api

# Application Configuration
REACT_APP_ENV=production

# Beta Testing Message (customize or remove for production)
REACT_APP_BETA_MESSAGE=Contact support@yourcompany.com for assistance

# Build Configuration (disable source maps for production)
GENERATE_SOURCEMAP=false
```

This assumes your API is served under the `/api` path on your domain. The beta message can be customized for production or set to an empty string to hide it completely.

## Environment Variables Reference

| Variable | Purpose | Example Values |
|----------|---------|----------------|
| `REACT_APP_API_BASE_URL` | The base URL for API requests | `http://localhost:8000` or `https://your-domain.com/api` |
| `REACT_APP_ENV` | The current environment | `development`, `production`, or `test` |
| `REACT_APP_VERSION` | Application version | `1.0.0` |
| `REACT_APP_BETA_MESSAGE` | Beta testing message shown below login/signup forms | Any text or empty string to hide |
| `GENERATE_SOURCEMAP` | Whether to generate source maps | `true` or `false` |

## How Environment Variables Are Used

The application uses environment variables through the API service in `src/utils/api.ts`. This service centralizes all API requests and handles:

- Base URL configuration
- Authentication headers
- Error handling
- Response formatting

The service is designed to fall back to `http://localhost:8000` when `REACT_APP_API_BASE_URL` is not set, making local development easier.

## Best Practices

1. **Never commit `.env` files to git** - they may contain sensitive information
2. **Always update `.env.example`** when adding new environment variables
3. **Use the `apiService` for all API calls** instead of direct axios calls
4. **For deployment, set environment variables in your CI/CD pipeline** or server configuration 