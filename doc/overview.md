# Deliberation Platform System Documentation

## Introduction

The Deliberation Platform is a modern web application designed to facilitate structured deliberation and decision-making processes. It provides a flexible framework for creating, managing, and participating in deliberation sessions where participants can share opinions, vote on ideas, and contribute to collective decision-making.

The platform is built with a modern tech stack including React/TypeScript for the frontend, FastAPI/PostgreSQL for the backend, and is containerized using Docker for easy deployment. It features a modular architecture that allows administrators to create customized deliberation flows through a variety of interactive components.

## Modules

The Deliberation Platform uses a modular system to build flexible, customizable deliberation experiences. Each module represents a specific type of interaction or content presentation. The available modules include:

### 1. Text Module
Allows participants to input free-form text responses, enabling them to explain their reasoning or provide detailed feedback on questions.

### 2. Likert Module
Presents a Likert scale question allowing participants to indicate their level of agreement or disagreement with a statement, typically on a 5 or 7-point scale.

### 3. Select Module
Provides single or multiple-choice selection questions where participants can choose from predefined options.

### 4. Distribution Module
Enables participants to distribute points or values across multiple options, useful for prioritization exercises or budget allocation simulations.

### 5. Plain Text Module
Displays static text content to participants, such as instructions, background information, or explanatory text.

### 6. AI Chatbot Module
Integrates an AI-powered chatbot that can engage with participants, answer questions, or facilitate discussions on complex topics.

### 7. Face of Crowd Module
Visualizes the distribution of responses from other participants, creating a "wisdom of the crowd" effect and allowing participants to see where their views stand in relation to others.

### 8. Comment Voting Module
Enables participants to view, submit, and vote on comments from other participants, facilitating idea ranking and collaborative filtering of contributions.

### Module Configuration

Modules can be:
- Arranged into multi-page deliberations
- Configured with custom settings and options
- Set as required or optional
- Connected to display dynamic content based on previous responses
- Ordered in a logical sequence to guide the deliberation process

## Administrator Features

The administrator interface provides powerful tools for creating and managing deliberation sessions:

### Deliberation Creation
- Create new deliberation sessions with custom titles and descriptions
- Build multi-page surveys with a drag-and-drop interface
- Add and configure various module types
- Preview the participant experience before publishing

### Participant Management
- Invite participants via email
- Track participation status (invited, responded, not responded)
- Manage access codes for secure participation
- Review individual and aggregate responses

### Deliberation Management
- Control deliberation status (draft, active, paused, completed)
- Monitor real-time participation metrics
- Export results for analysis
- Archive completed deliberations

### Analytics Dashboard
- View response distributions and summaries
- Analyze participation rates and engagement metrics
- Generate visualizations of deliberation outcomes
- Filter and segment results by various criteria

## Participant Experience

The participant interface is designed to be intuitive and engaging:

### Authentication & Access
- Login via unique access codes or email links
- No account creation required for one-time participants
- Session persistence for returning participants

### Deliberation Navigation
- Clear progress indicators showing completion status
- Multi-page navigation with forward/back controls
- Validation to ensure all required questions are answered
- Real-time saving of responses

### Interactive Response Types
- Text inputs for open-ended responses
- Slider controls for scale-based questions
- Selection mechanisms for choice questions
- Distribution tools for allocation exercises

### Social Features
- View aggregated responses from other participants
- Contribute comments and vote on others' ideas
- See real-time updates of "face of the crowd" visualizations
- Engage with AI-facilitated discussion on complex topics

## Technical Architecture

The platform is built with a modern, scalable architecture:

### Frontend
- React with TypeScript for type safety
- Material-UI for responsive, accessible interface components
- State management with React Context
- API integration with Axios

### Backend
- FastAPI for high-performance REST API
- PostgreSQL database for reliable data storage
- JWT authentication for secure access
- SQLAlchemy ORM for database interaction

### Deployment
- Docker containerization for consistent environments
- Docker Compose for multi-container orchestration
- Nginx for reverse proxy and static file serving
- Environment-based configuration for different deployment scenarios

### Security Features
- Encrypted communications (HTTPS)
- Secure authentication with time-limited tokens
- Role-based access controls
- Database encryption for sensitive data 