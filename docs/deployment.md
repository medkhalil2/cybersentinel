# CyberSentinel Deployment Guide

## Overview

This guide covers deploying CyberSentinel in development, staging, and production environments.

## Prerequisites

- Docker 24+ and Docker Compose 2+
- Node.js 18+ (for local development)
- MongoDB 6+ (or use Docker)
- 4GB+ RAM recommended

---

## Docker Compose (recommended)

One image serves both the API and the built web app; MongoDB runs beside it and is not published to the host.

```bash
cp .env.example .env
# Set MONGO_ROOT_PASSWORD and JWT_SECRET (openssl rand -hex 32).
# Optional: ADMIN_EMAIL / ADMIN_PASSWORD for the first administrator.
docker compose up -d --build
docker compose logs app        # shows the generated admin password if you did not set one
```

Open `http://localhost:3000` (or `APP_PORT`).

### First start
On an empty database the server creates one administrator and installs the seven built-in detection rules. If `ADMIN_PASSWORD` is empty a random password is generated and printed **once** in the app log. Sign in, then create real accounts under Administration → Users. Nothing is seeded on later starts.

### Plain HTTP installs
Session cookies are `Secure` by default, which browsers only accept over HTTPS (or on `localhost`). If you serve the app over plain HTTP on a LAN, set `COOKIE_SECURE=false`. Prefer putting a TLS-terminating proxy in front and setting `TRUST_PROXY=1`.

### Demo data
`npm run db:seed` (in `backend/`) loads demo users with well-known passwords and **deletes all users and rules**. It refuses to run when `NODE_ENV=production`. Never use it on a real install.

## Local Development (Without Docker)

### Backend
```bash
cd backend
npm install
cp .env.example .env
# Edit .env
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm start
```

### MongoDB
Install locally or use Docker:
```bash
docker run -d -p 27017:27017 --name mongodb mongo:7.0
```

---

## Production Deployment

### Environment Variables

Create production `.env` files with secure values:

**Backend (.env.production)**
```bash
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb://user:pass@mongodb:27017/cybersentinel?authSource=admin
JWT_SECRET=<64-char-random-string>
JWT_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d
CORS_ORIGIN=https://your-domain.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=1000
AI_API_KEY=<your-ai-api-key>
AI_API_URL=<your-ai-endpoint>
AI_MODEL=gpt-4
LOG_LEVEL=info
MAX_FILE_SIZE_MB=10
MAX_RECORDS_PER_IMPORT=10000
```

**Frontend (environment.prod.ts)**
```typescript
export const environment = {
  production: true,
  apiUrl: 'https://api.your-domain.com/api/v1',
};
```

### Nginx Configuration
```nginx
# nginx.conf
server {
    listen 80;
    server_name localhost;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://backend:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-Content-Type-Options "nosniff";
    add_header X-XSS-Protection "1; mode=block";
}
```

---

## Kubernetes Deployment (Optional)

### Namespace
```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: cybersentinel
```

### MongoDB (StatefulSet)
```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: mongodb
  namespace: cybersentinel
spec:
  serviceName: mongodb
  replicas: 1
  selector:
    matchLabels:
      app: mongodb
  template:
    metadata:
      labels:
        app: mongodb
    spec:
      containers:
      - name: mongodb
        image: mongo:7.0
        ports:
        - containerPort: 27017
        volumeMounts:
        - name: data
          mountPath: /data/db
        env:
        - name: MONGO_INITDB_ROOT_USERNAME
          valueFrom:
            secretKeyRef:
              name: mongodb-secret
              key: username
        - name: MONGO_INITDB_ROOT_PASSWORD
          valueFrom:
            secretKeyRef:
              name: mongodb-secret
              key: password
  volumeClaimTemplates:
  - metadata:
      name: data
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 20Gi
```

### Backend Deployment
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend
  namespace: cybersentinel
spec:
  replicas: 3
  selector:
    matchLabels:
      app: backend
  template:
    metadata:
      labels:
        app: backend
    spec:
      containers:
      - name: backend
        image: cybersentinel/backend:latest
        ports:
        - containerPort: 3000
        envFrom:
        - secretRef:
            name: backend-secret
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "1000m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: backend
  namespace: cybersentinel
spec:
  selector:
    app: backend
  ports:
  - port: 3000
    targetPort: 3000
```

### Frontend Deployment
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: frontend
  namespace: cybersentinel
spec:
  replicas: 3
  selector:
    matchLabels:
      app: frontend
  template:
    metadata:
      labels:
        app: frontend
    spec:
      containers:
      - name: frontend
        image: cybersentinel/frontend:latest
        ports:
        - containerPort: 80
        resources:
          requests:
            memory: "128Mi"
            cpu: "100m"
          limits:
            memory: "256Mi"
            cpu: "500m"
---
apiVersion: v1
kind: Service
metadata:
  name: frontend
  namespace: cybersentinel
spec:
  selector:
    app: frontend
  ports:
  - port: 80
    targetPort: 80
```

### Ingress
```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: cybersentinel
  namespace: cybersentinel
  annotations:
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
spec:
  tls:
  - hosts:
    - cybersentinel.your-domain.com
    secretName: cybersentinel-tls
  rules:
  - host: cybersentinel.your-domain.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: backend
            port:
              number: 3000
      - path: /
        pathType: Prefix
        backend:
          service:
            name: frontend
            port:
              number: 80
```

---

## Security Checklist

### Pre-Deployment
- [ ] Generate strong JWT_SECRET (64+ chars)
- [ ] Use strong MongoDB passwords
- [ ] Enable MongoDB authentication
- [ ] Configure CORS_ORIGIN to specific domain
- [ ] Set up TLS/SSL certificates
- [ ] Configure firewall rules
- [ ] Set up monitoring and alerting
- [ ] Configure log aggregation
- [ ] Set up backup strategy for MongoDB
- [ ] Test disaster recovery

### Post-Deployment
- [ ] Verify health endpoints
- [ ] Test authentication flow
- [ ] Test log import with sample data
- [ ] Verify detection rules trigger
- [ ] Test incident creation workflow
- [ ] Check dashboard metrics
- [ ] Verify audit logging
- [ ] Test AI integration (if enabled)
- [ ] Load test API endpoints

---

## Monitoring

### Health Checks
- Backend: `GET /health`
- MongoDB: `db.runCommand({ ping: 1 })`
- Frontend: Nginx status page

### Key Metrics
- API response times (p50, p95, p99)
- Error rates by endpoint
- Database connection pool usage
- Memory/CPU utilization
- Alert generation rate
- Import processing time

### Log Aggregation
Configure logging driver in docker-compose:
```yaml
services:
  backend:
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "5"
```

---

## Backup & Recovery

### MongoDB Backup
```bash
# Backup
docker exec mongodb mongodump --uri="mongodb://admin:pass@localhost:27017/cybersentinel?authSource=admin" --out=/backup

# Restore
docker exec mongodb mongorestore --uri="mongodb://admin:pass@localhost:27017/cybersentinel?authSource=admin" /backup/cybersentinel
```

### Automated Backup (Cron)
```bash
# Daily at 2 AM
0 2 * * * docker exec mongodb mongodump --uri="mongodb://..." --out=/backup/$(date +\%F)
```

---

## Troubleshooting

### Common Issues

**Backend won't start:**
- Check MongoDB connection string
- Verify JWT_SECRET is set
- Check port 3000 availability

**Frontend can't connect to API:**
- Verify CORS_ORIGIN includes frontend URL
- Check backend health endpoint
- Verify network connectivity

**Authentication fails:**
- Check cookie settings (Secure, SameSite)
- Verify JWT_SECRET matches
- Check token expiration

**Import fails:**
- Check file size limits
- Verify file format
- Check MongoDB disk space

### Debug Commands
```bash
# View backend logs
docker-compose logs -f backend

# View frontend logs
docker-compose logs -f frontend

# Check MongoDB
docker exec -it mongodb mongosh

# Test API directly
curl -v http://localhost:3000/health
```