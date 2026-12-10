# CyberSentinel Architecture

## Overview

CyberSentinel is a full-stack cybersecurity monitoring platform built with a modern, scalable architecture. The system follows a clean separation of concerns between the frontend (Angular) and backend (Express.js), with MongoDB as the data store.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          CyberSentinel Architecture                      │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────────┐         HTTPS/REST         ┌──────────────────┐  │
│  │  Angular Frontend │◄──────────────────────────►│  Express Backend  │  │
│  │                   │                            │                   │  │
│  │ • Dashboard       │                            │ • Auth & AuthZ    │  │
│  │ • Events Explorer │                            │ • Log Ingestion   │  │
│  │ • Alerts Center   │                            │ • Event Normalize │  │
│  │ • Incident Mgmt   │                            │ • Detection Eng.  │  │
│  │ • Rules Config    │                            │ • Alert Mgmt      │  │
│  │ • Log Imports     │                            │ • Incident Mgmt   │  │
│  │ • Reports         │                            │ • AI Service      │  │
│  │ • Administration  │                            │ • Audit Logging   │  │
│  └──────────────────┘                            └────────┬─────────┘  │
│                                                          │           │
│                                                          ▼           │
│                                               ┌──────────────────┐   │
│                                               │     MongoDB      │   │
│                                               │                  │   │
│                                               │ • Users          │   │
│                                               │ • Events         │   │
│                                               │ • Alerts         │   │
│                                               │ • Incidents      │   │
│                                               │ • DetectionRules │   │
│                                               │ • Imports        │   │
│                                               │ • AuditLogs      │   │
│                                               └──────────────────┘   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

## Backend Architecture

### Layered Structure

```
server/
├── src/
│   ├── config/           # Configuration (database, environment)
│   ├── controllers/      # Request/response handling
│   ├── middleware/       # Auth, validation, rate limiting, errors
│   ├── models/           # Mongoose schemas
│   ├── routes/           # API route definitions
│   ├── services/         # Business logic
│   ├── validators/       # Zod validation schemas
│   ├── utils/            # Shared utilities
│   └── app.js            # Application entry point
```

### Key Components

#### 1. Authentication & Authorization
- **JWT-based authentication** with HTTP-only, Secure, SameSite cookies
- **Access tokens** (1 hour expiry) + **Refresh tokens** (7 days)
- **Role-based access control** (Admin, Analyst, Viewer)
- **Middleware-enforced permissions** on all protected routes
- **Password hashing** with Argon2 (memory-hard, resistant to GPU attacks)

#### 2. Log Ingestion Pipeline
```
Upload → Validation → Parsing → Normalization → Storage → Detection
```
- **Supported formats**: JSON Lines, JSON Array, CSV
- **File validation**: MIME type, extension, size limits (10MB)
- **Record validation**: Schema validation per format
- **Error handling**: Per-record error reporting, partial imports
- **Audit trail**: Complete import metadata and statistics

#### 3. Event Normalization
- **Source-agnostic model**: Unified event schema regardless of source
- **Field mapping**: Configurable mappings per source type
- **Severity normalization**: Maps vendor severities to standard levels
- **Event type categorization**: Standardized event taxonomy
- **Tag generation**: Automatic tagging for filtering/search

#### 4. Detection Engine
- **Rule-based detection**: Transparent, explainable rules
- **Real-time evaluation**: Runs on each import batch
- **Rule types**:
  - Repeated authentication failures
  - Success after failures
  - Unusual login times
  - Disabled account activity
  - Unusual event volume
  - Privileged account changes
  - New source for account
- **Evidence preservation**: Links alerts to source events
- **Configurable thresholds**: Per-rule customization

#### 5. Alert & Incident Management
- **Alert lifecycle**: New → Acknowledged → Investigating → Resolved/False Positive
- **Assignment**: Analyst assignment with notifications
- **Notes**: Investigation notes with timestamps
- **Incident workflow**: New → Under Investigation → Contained → Resolved
- **Timeline**: Automatic audit trail of all actions

#### 6. AI Integration (Optional)
- **Backend-only**: API keys never exposed to frontend
- **Sanitization**: Input sanitization to prevent prompt injection
- **Redaction**: Sensitive data removal before AI calls
- **Capabilities**:
  - Alert explanations
  - Incident summaries
  - Investigation guidance
  - Report drafting
- **Fallback**: Template-based responses when AI unavailable

## Frontend Architecture

### Module Structure

```
src/app/
├── core/                 # Singleton services, guards, interceptors
│   ├── auth/             # Authentication service, login component
│   ├── guards/           # Route guards (auth, role)
│   ├── interceptors/     # HTTP interceptors (auth, error)
│   └── services/         # API services (Event, Alert, Incident, etc.)
├── shared/               # Reusable components, pipes, models
│   ├── components/       # Shared UI components
│   ├── pipes/            # Custom pipes
│   └── models/           # TypeScript interfaces
├── features/             # Lazy-loaded feature modules
│   ├── dashboard/
│   ├── events/
│   ├── alerts/
│   ├── incidents/
│   ├── rules/
│   ├── imports/
│   ├── reports/
│   └── administration/
├── layout/               # Application shell
│   ├── sidebar/
│   ├── header/
│   └── main-layout/
└── app.routes.ts         # Route configuration
```

### Key Patterns

#### State Management
- **Angular Signals** for reactive state
- **Computed signals** for derived state
- **Service-based** shared state

#### Routing
- **Lazy loading** for all feature modules
- **Route guards** for authentication and authorization
- **Component input binding** for route parameters

#### UI/UX
- **Angular Material** for component library
- **Custom theming** with CSS custom properties
- **Dark theme** optimized for security operations
- **Responsive design** with CSS Grid/Flexbox
- **ECharts** for data visualization

## Data Models

### Core Entities

| Entity | Key Fields | Relationships |
|--------|-----------|---------------|
| **User** | name, email, passwordHash, role, isActive | 1→N Imports, Alerts, Incidents |
| **Event** | timestamp, source, eventType, severity, username, sourceIp, hostname, message, rawEvent, tags, importId | N→1 Import, N→N Alerts |
| **DetectionRule** | name, description, eventType, conditions, severity, enabled, version | 1→N Alerts |
| **Alert** | title, severity, status, ruleId, eventIds, assignedTo, firstSeen, lastSeen, notes, aiExplanation | N→1 Rule, N→N Events, N→1 Incident |
| **Incident** | title, severity, status, alertIds, assignedTo, timeline, resolutionSummary, aiSummary | 1→N Alerts, N→1 User |
| **Import** | filename, sourceType, uploadedBy, totalRecords, acceptedRecords, rejectedRecords, status, errors | N→1 User, 1→N Events |
| **AuditLog** | actorId, action, resourceType, resourceId, metadata, ipAddress, userAgent | N→1 User |

## Security Considerations

### Backend Security
- **Helmet.js** for HTTP security headers
- **CORS** restricted to frontend origin
- **Rate limiting** on auth, AI, and upload endpoints
- **Input validation** with Zod schemas
- **Sanitization** against NoSQL injection
- **File upload validation** (type, size, content)
- **Audit logging** for all sensitive operations
- **Secrets management** via environment variables

### Frontend Security
- **HTTP-only cookies** for token storage
- **CSRF protection** via SameSite cookies
- **XSS prevention** via Angular's built-in sanitization
- **Route guards** prevent unauthorized access
- **No secrets in bundles** - all API keys backend-only

### AI Security
- **Prompt injection prevention** via input sanitization
- **Data redaction** for sensitive fields
- **Output validation** and size limits
- **Human-in-the-loop** for all AI-generated content
- **No autonomous actions** from AI output

## Deployment Architecture

### Docker Compose (Development)
```yaml
services:
  mongodb:    # MongoDB 7.0
  backend:    # Express.js API (port 3000)
  frontend:   # Angular dev server (port 4200)
```

### Production Considerations
- **Reverse proxy** (nginx) for SSL termination
- **Process manager** (PM2) for Node.js
- **MongoDB replica set** for HA
- **Redis** for session/cache (future)
- **Load balancer** for horizontal scaling
- **Monitoring** (Prometheus/Grafana)
- **Log aggregation** (ELK stack)

## API Design

### REST Conventions
- **Base path**: `/api/v1`
- **Resource-oriented** URLs
- **Standard HTTP methods**: GET, POST, PATCH, DELETE
- **Consistent response format**:
  ```json
  {
    "success": boolean,
    "data": object|array,
    "pagination": object,
    "error": string,
    "code": string
  }
  ```
- **Error codes**: Standardized error codes for frontend handling
- **Pagination**: Cursor-based for large datasets
- **Filtering**: Query parameters for all list endpoints

## Scalability Considerations

### Current Limitations (MVP)
- Single-process Express server
- Synchronous file processing
- In-memory rate limiting
- No background job queue

### Future Improvements
- **Horizontal scaling** with load balancer
- **Message queue** (RabbitMQ/Redis) for async processing
- **WebSocket** for real-time alerts
- **Caching layer** (Redis) for dashboard queries
- **Database sharding** for event volume
- **Microservice decomposition** for team scaling