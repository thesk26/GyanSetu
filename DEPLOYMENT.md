# Deployment

1. Create PostgreSQL and configure `DATABASE_URL`.
2. Set a high-entropy `JWT_ACCESS_SECRET`, production `NODE_ENV`, allowed `CORS_ORIGIN`, and file-storage settings.
3. Run `npm install`.
4. Run `npx prisma generate`.
5. Run `npx prisma migrate deploy`; do not run reset in production.
6. Configure an external email/SMS provider for password reset delivery.
7. Configure persistent private file storage.
8. Start with `npm start`.

Use HTTPS, restrict CORS, restrict database access, rotate secrets, and run the server behind a reverse proxy. Back up PostgreSQL and uploaded files according to the deployment recovery policy.
