# CyberSentinel API Documentation

## Overview

CyberSentinel provides a RESTful API for security monitoring and incident management. All endpoints are prefixed with `/api/v1`.

**Base URL:** `http://localhost:3000/api/v1`

## Authentication

The API uses JWT-based authentication with secure HTTP-only cookies.

### Login Flow
1. POST `/auth/login` with email/password
2. Server sets `accessToken` and `refreshToken` cookies
3. Subsequent requests include cookies automatically
4. Access token expires in 1 hour, refresh token in 7 days
5. Use `/auth/refresh` to obtain new access token

### Headers
```
Content-Type: application/json
X-Requested-With: XMLHttpRequest
Cookie: accessToken=...; refreshToken=...
```

`X-Requested-With: XMLHttpRequest` is **required on every POST, PATCH, PUT and DELETE** sent with cookie authentication. It is the CSRF defence: browsers cannot add a custom header to a cross-site request without a CORS preflight, which the API only approves for `CORS_ORIGIN`. Requests without it receive `403 CSRF_REJECTED`. Clients that authenticate with `Authorization: Bearer <token>` are exempt.

### Error Responses
All errors follow a consistent format:
```json
{
  "success": false,
  "error": "Human-readable error message",
  "code": "ERROR_CODE",
  "details": [...]  // Validation errors only
}
```

### HTTP Status Codes
| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request / Validation Error |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 422 | Unprocessable Entity |
| 429 | Too Many Requests |
| 500 | Internal Server Error |
| 503 | Service Unavailable |

---

## Authentication Endpoints

### POST /auth/login
Authenticate user and establish session.

**Request:**
```json
{
  "email": "admin@example.test",
  "password": "password123",
  "rememberMe": true
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": { "_id": "...", "name": "Admin", "email": "admin@example.test", "role": "admin", "isActive": true, ... },
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
  }
}
```

### POST /auth/logout
End current session.

**Response:**
```json
{ "success": true, "message": "Logged out successfully" }
```

### GET /auth/me
Get current authenticated user.

**Response:**
```json
{
  "success": true,
  "data": { "_id": "...", "name": "Admin", "email": "admin@example.test", "role": "admin", "isActive": true, "lastLoginAt": "...", "createdAt": "..." }
}
```

### POST /auth/refresh
Refresh access token using refresh token cookie.

**Response:**
```json
{ "success": true, "data": { "accessToken": "eyJ..." } }
```

### POST /auth/change-password
Change current user's password.

**Request:**
```json
{
  "currentPassword": "oldpass",
  "newPassword": "newpass123",
  "confirmPassword": "newpass123"
}
```

---

## User Management (Admin Only)

### GET /users
List users with pagination and filters.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| page | integer | Page number (default: 1) |
| limit | integer | Items per page (default: 20, max: 100) |
| role | string | Filter by role: admin, analyst, viewer |
| isActive | boolean | Filter by active status |
| search | string | Search name/email |
| sortBy | string | Sort field: name, email, role, createdAt, lastLoginAt |
| sortOrder | string | asc or desc |

**Response:**
```json
{
  "success": true,
  "data": [{ "_id": "...", "name": "...", "email": "...", "role": "analyst", "isActive": true, "lastLoginAt": "...", "createdAt": "..." }],
  "pagination": { "page": 1, "limit": 20, "total": 50, "totalPages": 3 }
}
```

### POST /users
Create new user.

**Request:**
```json
{
  "name": "John Analyst",
  "email": "john@example.test",
  "password": "securepass123",
  "role": "analyst",
  "isActive": true
}
```

### GET /users/:id
Get user details.

### PATCH /users/:id
Update user.

**Request:**
```json
{
  "name": "Updated Name",
  "role": "analyst",
  "isActive": true
}
```

### PATCH /users/:id/status
Activate/deactivate user.

**Request:**
```json
{ "isActive": false }
```

### DELETE /users/:id
Deactivate user (soft delete).

---

## Log Imports & Events

### POST /imports
Upload and process log file.

**Request:** Multipart form-data with `file` field.

**Supported formats:** `.jsonl`, `.json`, `.csv` (max 10MB, 10,000 records)

**Response:**
```json
{
  "success": true,
  "data": {
    "importId": "...",
    "filename": "auth-logs.jsonl",
    "totalRecords": 100,
    "acceptedRecords": 95,
    "rejectedRecords": 5,
    "duplicateRecords": 0,
    "alertsGenerated": 3,
    "processingTimeMs": 1250,
    "errors": [{ "line": 10, "message": "Invalid JSON", "rawData": "..." }]
  }
}
```

### GET /imports
List import history.

**Query Parameters:** page, limit, status, sourceType, startDate, endDate, sortBy, sortOrder

### GET /imports/:id
Get import details with error list.

### GET /imports/events
Search and filter events.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| page | integer | Page (default: 1) |
| limit | integer | Limit (default: 50, max: 100) |
| source | string | Filter by source |
| eventType | string | Filter by event type |
| severity | string | Filter by severity |
| username | string | Filter by username (partial) |
| sourceIp | string | Filter by source IP |
| hostname | string | Filter by hostname (partial) |
| startDate | ISO8601 | Start timestamp |
| endDate | ISO8601 | End timestamp |
| search | string | Full-text search |
| tags | string | Comma-separated tags |
| sortBy | string | timestamp, source, eventType, severity, username, createdAt |
| sortOrder | string | asc, desc |

### GET /imports/events/:id
Get event details with raw and normalized views.

### GET /imports/events/facets
Distinct `sources` and `eventTypes` for filter dropdowns.

### GET /imports/events/stats
Get event statistics.

**Query Parameters:** startDate, endDate, groupBy (hour|day|week|month)

**Response:**
```json
{
  "success": true,
  "data": {
    "byType": [{ "type": "authentication_failure", "count": 45 }],
    "bySeverity": [{ "severity": "medium", "count": 30 }],
    "overTime": [{ "period": "2026-01-15", "count": 25 }]
  }
}
```

---

## Detection Rules

### GET /rules
List detection rules.

**Query Parameters:** page, limit, eventType, severity, enabled, search, sortBy, sortOrder

### POST /rules
Create detection rule.

**Request:**
```json
{
  "name": "Repeated Auth Failures",
  "description": "Detects 5+ failed logins in 10 minutes",
  "eventType": "authentication_failure",
  "conditions": {
    "threshold": 5,
    "windowMinutes": 10
  },
  "severity": "high",
  "enabled": true,
  "investigationNotes": "Check for brute force or password spraying"
}
```

### GET /rules/:id
Get rule details.

### PATCH /rules/:id
Update rule (increments version).

### PATCH /rules/:id/status
Enable/disable rule.

**Request:**
```json
{ "enabled": false }
```

### DELETE /rules/:id
Delete rule.

### POST /rules/test
Test rule against sample events.

**Request:**
```json
{
  "ruleConfig": { ... },
  "sampleEvents": [{ "timestamp": "...", "eventType": "...", "username": "...", ... }]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "matched": 3,
    "events": [...],
    "wouldTrigger": true
  }
}
```

---

## Settings

### GET /settings
All authenticated users receive `general`; admins receive every section. The AI API key is never returned: `ai.apiKeySet` and `ai.keySource` (`settings`, `environment`, `none`) describe it instead.

### PATCH /settings/:section (Admin)
`:section` is `general`, `security`, `retention` or `ai`. Send only the fields to change; the response is the full settings document. For `ai`, an empty or missing `apiKey` keeps the stored key and `{ "clearApiKey": true }` removes it. The key is encrypted at rest (AES-256-GCM, derived from `JWT_SECRET`).

| Section | Fields | Effect |
|---------|--------|--------|
| `general` | `platformName`, `timezone`, `dateFormat` | Display preferences |
| `security` | `sessionTimeoutMinutes`, `maxFailedAttempts`, `lockoutMinutes`, `passwordMinLength` | Applied at sign-in, token refresh, user creation and password change. Lockout returns `423 ACCOUNT_LOCKED` |
| `retention` | `eventsDays`, `alertsDays`, `incidentsDays`, `auditLogsDays`, `importsDays` | Purge on start and every 6 hours. Open alerts and incidents are never deleted; events age from import time |
| `ai` | `enabled`, `apiUrl`, `model`, `apiKey`, `clearApiKey` | Any OpenAI-compatible chat completions endpoint |

### POST /settings/ai/test (Admin)
Sends a one-word prompt with the saved configuration. Returns `{ ok, latencyMs }`, or `502` with the provider failure.

## Alerts

### GET /alerts
List alerts with filters.

**Query Parameters:** page, limit, status, severity, ruleId, assignedTo, startDate, endDate, search, sortBy, sortOrder

### GET /alerts/stats
Get alert statistics.

**Query Parameters:** startDate, endDate

**Response:**
```json
{
  "success": true,
  "data": {
    "total": 150,
    "byStatus": { "new": 20, "investigating": 15, "resolved": 100 },
    "bySeverity": { "critical": 5, "high": 20, "medium": 50 },
    "topRules": [{ "_id": "...", "count": 25, "name": "Rule Name", "severity": "high" }]
  }
}
```

### GET /alerts/:id
Get alert details with populated rule and evidence events.

### PATCH /alerts/:id
Update alert.

**Request:**
```json
{
  "status": "investigating",
  "assignedTo": "user-id",
  "severity": "high"
}
```

### POST /alerts/:id/notes
Add investigation note.

**Request:**
```json
{ "content": "Investigated source IP, appears to be VPN endpoint" }
```

### POST /alerts/:id/explain
Generate AI explanation for alert.

**Response:**
```json
{ "success": true, "data": { "explanation": "Multiple authentication failures were recorded...", "source": "ai" } }
```

### POST /alerts/:id/create-incident
Create incident from alert.

**Request:**
```json
{
  "title": "Suspicious login activity",
  "description": "Multiple failed logins followed by success",
  "severity": "high"
}
```

---

## Incidents

### GET /incidents
List incidents.

**Query Parameters:** page, limit, status, severity, assignedTo, startDate, endDate, search, sortBy, sortOrder

### GET /incidents/stats
Get incident statistics.

### POST /incidents
Create incident.

**Request:**
```json
{
  "title": "Brute force attack on admin account",
  "description": "Detected 50+ failed logins from single IP",
  "severity": "high",
  "alertIds": ["alert-id-1", "alert-id-2"],
  "assignedTo": "user-id"
}
```

### GET /incidents/:id
Get incident details with alerts and timeline.

### PATCH /incidents/:id
Update incident.

**Request:**
```json
{
  "status": "under_investigation",
  "assignedTo": "user-id",
  "resolutionSummary": "Blocked source IP, reset affected passwords"
}
```

### POST /incidents/:id/notes
Add investigation note.

### POST /incidents/:id/alerts
Add alerts to incident.

**Request:**
```json
{ "alertIds": ["alert-id-3"] }
```

### DELETE /incidents/:id/alerts/:alertId
Remove alert from incident.

### POST /incidents/:id/summarize
Generate AI incident summary.

---

## Dashboard & Reports

### GET /dashboard/summary
Get dashboard summary metrics.

**Query Parameters:** startDate, endDate

**Response:**
```json
{
  "success": true,
  "data": {
    "summary": { "totalEvents": 10000, "totalAlerts": 150, "criticalAlerts": 5, "highAlerts": 20, "openIncidents": 8 },
    "alertsBySeverity": { "critical": 5, "high": 20, "medium": 50 },
    "eventsByType": [{ "eventType": "authentication_failure", "count": 800 }],
    "alertsOverTime": [{ "date": "2026-01-15", "count": 12 }],
    "topRules": [{ "_id": "...", "count": 25, "name": "Rule", "severity": "high" }],
    "recentImports": [...]
  }
}
```

### GET /dashboard/trends
Get time-series data for charts.

**Query Parameters:** startDate, endDate, interval (hour|day|week|month), metric (events|alerts|incidents|severity)

**Response (single metric):**
```json
{ "dates": ["2026-01-15", "2026-01-16"], "values": [120, 95] }
```

**Response (severity breakdown):**
```json
{
  "dates": ["2026-01-15", "2026-01-16"],
  "series": [
    { "name": "critical", "data": [2, 1] },
    { "name": "high", "data": [5, 3] }
  ]
}
```

### GET /dashboard/reports/summary
Get full report data.

**Query Parameters:** startDate, endDate

### GET /dashboard/reports/html
Get printable HTML report.

### GET /dashboard/audit-logs
Get audit logs (Admin only).

**Query Parameters:** page, limit, actorId, action, resourceType, startDate, endDate, sortBy, sortOrder

---

## Rate Limits

| Endpoint | Limit | Window |
|----------|-------|--------|
| General API | 1000 requests | 15 minutes |
| Auth (login) | 10 attempts | 15 minutes |
| AI endpoints | 5 requests | 1 minute |
| File upload | 20 uploads | 1 hour |

---

## WebSocket (Future)

Real-time alert notifications will be available via WebSocket at `/ws`.

---

## SDK Examples

### JavaScript/TypeScript
```typescript
const api = async (path, options = {}) => {
  const res = await fetch(`/api/v1${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  return res.json();
};

// Login
await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

// Get alerts
const alerts = await api('/alerts?status=new&severity=high');
```

### cURL
```bash
# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.test","password":"password123"}' \
  -c cookies.txt

# Get alerts (uses cookies)
curl -b cookies.txt http://localhost:3000/api/v1/alerts?status=new
```