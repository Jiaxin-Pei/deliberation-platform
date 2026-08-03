# Build stage
FROM node:16-alpine as build

WORKDIR /app

# Copy package.json, package-lock.json, and npm config
COPY package*.json .npmrc ./

# Install dependencies (legacy-peer-deps needed: react-scripts 5.x vs typescript 5.x)
RUN npm ci

# Copy the rest of the app
COPY . .

# Create .env file with the API URL
# In production deployment, this should be set to your domain with /api path
# Example: REACT_APP_API_BASE_URL=https://your-domain.com/api
RUN echo "REACT_APP_API_BASE_URL=${REACT_APP_API_BASE_URL:-http://localhost:8000}" > .env
RUN echo "REACT_APP_ENV=production" >> .env
RUN echo "GENERATE_SOURCEMAP=false" >> .env

# Build the app
RUN npm run build

# Production stage
FROM nginx:alpine

# Copy the build output
COPY --from=build /app/build /usr/share/nginx/html

# Copy nginx configuration if needed
# COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"] 