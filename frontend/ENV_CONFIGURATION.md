# Frontend Environment Configuration Guide

This guide explains how to configure the frontend environment variables for local development and production deployment.

## Configuration Files

The frontend application uses the following files for environment configuration:
- `.env`: Local environment variables (not committed to git)
- `.env.example`: Example configuration file with documentation
- `Dockerfile`: Contains production environment variable defaults

## Setting Up for Local Development

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. For local development, keep the default setting:
```
REACT_APP_API_BASE_URL=http://localhost:8000
```

This points to your local backend server running on port 8000.

## Setting Up for Production

When deploying to a production environment, set the API base URL to your domain:

```
REACT_APP_API_BASE_URL=https://your-domain.com/api
```

This assumes your API is served under the `/api` path on your domain.

## Environment Variables Reference

| Variable | Purpose | Example Values |
|----------|---------|----------------|
| `REACT_APP_API_BASE_URL` | The base URL for API requests | `http://localhost:8000` or `https://your-domain.com/api` |
| `REACT_APP_ENV` | The current environment | `development`, `production`, or `test` |
| `REACT_APP_VERSION` | Application version | `1.0.0` |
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