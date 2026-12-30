# Enterprise Knowledge Copilot – Frontend

## Overview

Enterprise Knowledge Copilot is an AI-powered enterprise knowledge management platform that allows users to manage organizational documents and interact with an AI assistant to retrieve relevant information.

The frontend provides a user-friendly interface for authentication, project management, document management, and AI-powered knowledge interactions.

## Technology Stack

- React.js
- TypeScript
- JavaScript
- HTML5
- CSS3
- REST API Integration

## Key Features

- User authentication and access management.
- Project management and project selection.
- Document upload and management.
- Document version visibility.
- AI-powered knowledge assistant.
- RAG-based question and answer interface.
- Streaming AI responses.
- RAG evaluation interface.
- User-friendly and responsive interface.
- Role-based UI access.

## Prerequisites

- Node.js
- npm
- Backend application running
- Access to the configured backend API

## Installation

```bash
# Navigate to the frontend directory
cd EnterpriseKnowledgeCopilotFrontend

# Install dependencies
npm install
```

## Configuration

Configure the backend API base URL using the appropriate frontend environment variables.

Example:

```env
VITE_API_BASE_URL=http://localhost:8080
```

Ensure the configured URL matches the backend application port.

## Running the Application

```bash
# Start the development server
npm run dev
```

## Production Build

```bash
# Generate production build
npm run build

# Preview production build
npm run preview
```

## Backend Integration

The frontend communicates with the Spring Boot backend through REST APIs for authentication, project operations, document management, and AI-powered knowledge retrieval.

---

**Enterprise Knowledge Copilot**  
A modern interface for enterprise AI-powered knowledge management.
