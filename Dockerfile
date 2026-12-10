# CyberSentinel: one image serving the API and the built Angular app.

FROM node:20-alpine AS frontend
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npx ng build --configuration production

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000

# argon2 is a native module; build tools cover platforms without a prebuilt binary
RUN apk add --no-cache python3 make g++
COPY backend/package*.json ./
RUN npm ci --omit=dev && apk del python3 make g++

COPY backend/src ./src
COPY --from=frontend /build/dist/cybersentinel-frontend ./public

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/app.js"]
