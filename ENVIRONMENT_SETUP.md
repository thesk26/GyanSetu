# Environment Setup

## Backend

Requirements:

- Node.js 22+
- PostgreSQL
- Prisma 6.19.1

```powershell
cd D:\GyanSetu\server
npm install
Copy-Item .env.example .env
```

Set real values in `server/.env`, including `DATABASE_URL` and `JWT_ACCESS_SECRET`.

```powershell
npx prisma validate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Health:

```powershell
curl.exe http://127.0.0.1:5000/api/health
```

For Android emulator use `http://10.0.2.2:5000`. For a physical device use the Windows computer's LAN IP and ensure port 5000 is allowed through the firewall.

## Firebase

Set `FIREBASE_PROJECT_ID=gyansetu-ce934`, `FIREBASE_STORAGE_BUCKET=gyansetu-ce934.firebasestorage.app`, and `GOOGLE_APPLICATION_CREDENTIALS` to the local service-account JSON path. Never commit the JSON file or copy it into Vite variables.

For the admin panel, copy `.env.example` to `.env` and set `VITE_FIREBASE_APP_ID` from Firebase Console → Project settings → General → Your apps. Set `VITE_FIREBASE_VAPID_KEY` from Cloud Messaging → Web Push certificates when web push is required.

Mobile Android uses `android/app/google-services.json`; do not create or select another Firebase project.
