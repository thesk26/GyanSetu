# Firebase Integration Guide

## Project Configuration

The existing project is `gyansetu-ce934`. The Android app ID is `com.gyansetu`, and the Android configuration is `android/app/google-services.json`. Do not register or connect another project.

Verified values:

- Project ID: `gyansetu-ce934`
- Storage bucket: `gyansetu-ce934.firebasestorage.app`
- Messaging sender ID: `904966677134`
- Android package: `com.gyansetu`

## Firebase Console Actions Still Required

1. Open Firebase Console → Project settings → General → Your apps.
2. Register or select the existing Web app for the admin panel.
3. Copy the Web App ID into `admin-panel/.env` as `VITE_FIREBASE_APP_ID`.
4. In Project settings → Cloud Messaging, generate/copy a Web Push certificate public VAPID key into `VITE_FIREBASE_VAPID_KEY`.
5. Enable Email/Password in Authentication → Sign-in method.
6. Enable Android push support for the existing app and upload the matching SHA-1/SHA-256 values if Google sign-in is added later.
7. Enable Cloud Storage and create/verify rules for the existing bucket. Do not make objects public.

## Backend

Use the existing service-account credential outside source control. The backend supports `GOOGLE_APPLICATION_CREDENTIALS`, `FIREBASE_SERVICE_ACCOUNT_JSON`, or explicit client email/private key settings.

Required values:

- `FIREBASE_PROJECT_ID=gyansetu-ce934`
- `FIREBASE_STORAGE_BUCKET=gyansetu-ce934.firebasestorage.app`
- `FIREBASE_MESSAGING_SENDER_ID=904966677134`
- One supported Admin credential configuration

Firebase ID tokens are verified before PostgreSQL resolves the active local user and role. FCM device tokens are stored per authenticated user and invalid registrations are deactivated.

## Storage

The client sends files to the Express API. The backend validates MIME type and size, calculates SHA-256, and uploads to Firebase only when `FIREBASE_STORAGE_BUCKET` is configured. The database retains provider, bucket, object path, original name, MIME type, size, checksum, and uploader.

Downloads and views require authentication and material authorization. Firebase links are signed for five minutes; they are not public objects.

## Local Upload Migration

Preserve existing local files until verification:

```powershell
cd D:\GyanSetu\server
npm run storage:migrate:dry-run
npm run storage:migrate
```

Dry-run performs no upload or database change. Live migration verifies each uploaded object before updating `MaterialFile` and never deletes the original local file.

## Android FCM

Android uses matching `@react-native-firebase/app`, `auth`, and `messaging` packages. `google-services.json` is already registered for `com.gyansetu`.

The app requests Android 13+ notification permission, obtains and refreshes tokens, registers tokens after authentication, and unregisters tokens on logout. The native app creates `gyansetu_notifications` and maps notifications to the existing Notifications screen.

## Web Push

The admin panel initializes messaging only when browser support and VAPID configuration exist. The service worker is `public/firebase-messaging-sw.js`. Production requires HTTPS. Web push is optional and must not block Authentication or the production build.

## Storage Rules

The preferred architecture is Client → Express → authorization → Firebase Admin. Keep bucket rules closed by default and use direct client access only for explicitly designed authenticated flows.

Example rule intent: authenticated users may not read/write arbitrary objects directly. The Express backend is responsible for material authorization and signed download URLs.

## Security

Never commit `.env`, service-account JSON, private keys, or Admin SDK credentials. Never put `FIREBASE_PRIVATE_KEY` or `FIREBASE_SERVICE_ACCOUNT_JSON` in `VITE_` variables.

## Deployment

Set backend variables in the server secret environment. Set Vite variables at build time. Upload the Android `google-services.json` only in the app source area; it is ignored by Git by design. Firebase Storage and FCM should be enabled only after ownership/account access is confirmed.
