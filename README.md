# CyberSentinel

**Intelligent Security Monitoring Platform**

A full-stack cybersecurity portfolio project built with Angular, Node.js, Express.js, and MongoDB. CyberSentinel helps small organizations and IT teams understand security events, identify suspicious activity, investigate incidents, and produce clear reports.

## Problem

Small organizations and learning environments may have security logs but lack a convenient way to:
- Bring events from different sources into one place
- Identify patterns that deserve investigation
- Understand why an event was flagged
- Track an alert from discovery through resolution
- Produce a concise incident report

## Solution

CyberSentinel provides a complete workflow:

1. **Import** or receive security events
2. **Validate and normalize** events into a consistent format
3. **Evaluate** events against configurable detection rules
4. **Create alerts** with evidence and severity
5. **Investigate** and manage incidents
6. **Generate** summaries and reports
7. **Review** dashboards and historical trends

## Technology Stack

| Layer | Technology |
|-------|------------|
| Frontend | Angular + TypeScript |
| UI Components | Angular Material + Tailwind CSS |
| Charts | Apache ECharts |
| Backend | Node.js + Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JWT in secure HTTP-only cookies |
| Password Hashing | Argon2 |
| Validation | Zod |
| AI (optional) | External LLM API |

## Architecture

```
+------------------------+     HTTPS/REST     +--------------------------+
|   Angular Frontend     | <----------------> |  Node.js + Express API   |
|                        |                    |                          |
| Dashboard | Events     |                    | Auth & Authorization     |
| Alerts | Incidents     |                    | Input Validation         |
| Rules | Users | Settings|                   | Log Import Service       |
+------------------------+                    | Event Normalization      |
                                            | Detection Engine           |
                                            | Alert Management           |
                                            | Incident Management        |
                                            | Reporting                  |
                                            | AI Summary Service         |
                                            | Audit Logging              |
                                            +--------------------------+
                                                         |
                                                         v
                                            +--------------------------+
                                            |       MongoDB            |
                                            |                          |
                                            | Users | Events | Alerts  |
                                            | Incidents | Rules        |
                                            | Sources | Audit Logs     |
                                            | Reports                  |
                                            +--------------------------+
```

## Features

### Core Modules
- **Authentication & User Management** - Login, roles (Admin/Analyst/Viewer), RBAC
- **Security Dashboard** - Metrics, charts, trends, recent activity
- **Log Ingestion** - JSON Lines, JSON Array, CSV formats with validation
- **Event Normalization** - Unified event model across sources
- **Detection Engine** - Configurable rules (auth failures, unusual login times, etc.)
- **Alert Management** - Status workflow, evidence, assignment, notes
- **Incident Management** - Timeline, related alerts, investigation notes
- **AI Security Assistant** - Alert explanations, incident summaries, investigation guidance
- **Reports & Analytics** - Printable HTML reports with statistics

### Detection Rules (MVP)
1. Repeated authentication failures
2. Successful login after repeated failures
3. Unusual login time
4. Disabled account activity
5. Unusual event volume
6. Privileged account change
7. New source for an account

## Project Structure

```
CyberSentinel/
├── frontend/           # Angular application
├── backend/            # Express application
├── docs/               # Documentation
├── sample-data/        # Synthetic test datasets
├── screenshots/        # UI screenshots
├── README.md
├── .gitignore
└── docker-compose.yml
```

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB 6+
- npm or yarn

### Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your configuration
npm run dev
```
A fresh database gets an administrator and the built-in rules on first start (see `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env.example`).

### Frontend Setup
```bash
cd frontend
npm install
npm start
```

### Using Docker (self-hosting)
```bash
cp .env.example .env      # set MONGO_ROOT_PASSWORD and JWT_SECRET
docker compose up -d --build
docker compose logs app   # first-run admin password, if you did not set ADMIN_PASSWORD
```
Open http://localhost:3000. See [Deployment](docs/deployment.md) for HTTPS, proxies and backups.

## Environment Variables

See `backend/.env.example` for all required variables.

## Sample Data

Synthetic authentication events are available in `sample-data/`:
- `authentication-events.jsonl` - JSON Lines format
- `sample-events.csv` - CSV format

## Documentation

- [Architecture](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [API Documentation](docs/api-documentation.md)
- [Detection Rules](docs/detection-rules.md)

## Security

This application demonstrates secure engineering practices:
- Password hashing with Argon2
- JWT in HTTP-only, Secure, SameSite cookies
- CSRF protection: state-changing requests need the `X-Requested-With` header
- Role-based authorization in Express middleware
- Input validation with Zod
- Rate limiting on sensitive endpoints
- Helmet for security headers
- File upload validation and size limits
- Account lockout and password policy, configurable in Settings
- AI provider key encrypted at rest
- AI prompt injection prevention
- Audit logging for important actions

## Testing

```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test
```

## Roadmap

Working today: import, normalization, detection, alerts, incidents, reports, settings, audit log, AI summaries (any OpenAI-compatible endpoint), single-container self-hosting.

Next:
- [ ] Rule tester in the UI (the `POST /rules/test` endpoint exists)
- [ ] Continuous ingestion (HTTP/syslog) alongside batch import
- [ ] Email or webhook notifications for new high-severity alerts
- [ ] Multi-factor authentication

## License

MIT License - see LICENSE file for details.

## Disclaimer

CyberSentinel is a portfolio/educational project. It is not a replacement for commercial SIEM or endpoint detection platforms. Detection rules are indicators for investigation, not proof of malicious activity. AI-generated content is advisory only and requires human review.