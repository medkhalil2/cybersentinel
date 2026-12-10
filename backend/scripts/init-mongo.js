// MongoDB initialization hook.
// The root user is created by the official MongoDB image from the Compose
// environment variables. Application data is seeded separately by the
// backend's `npm run db:seed` command.
print('CyberSentinel MongoDB initialization complete');
