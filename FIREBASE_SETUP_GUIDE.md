# Firebase Setup Guide

## 1. Create the Firebase project

1. In Firebase Console, create or select the GyanSetu project.
2. Enable Authentication > Sign-in method > Email/Password.
3. Configure authorized domains for the Admin Panel.
4. Register a Web app and copy only the public client configuration.
5. Register Android and iOS apps using their real package/bundle identifiers.

## 2. Backend environment

Set placeholders in `server/.env`:

- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON`, or
- `FIREBASE_CLIENT_EMAIL` with `FIREBASE_PRIVATE_KEY`, or
- `GOOGLE_APPLICATION_CREDENTIALS` pointing to a local private JSON file.

Do not commit service-account files or private keys.

## 3. Admin Panel

Set `admin-panel/.env`:

- `VITE_API_BASE_URL`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

Firebase verifies client credentials; the backend still derives role and college scope from PostgreSQL.

## 4. Android

Place the downloaded `android/app/google-services.json` in `android/app/`. It is ignored by Git. The Android build applies the Google Services plugin when this file exists.

## 5. iOS

Place `GoogleService-Info.plist` in `ios/GyanSetu/` and add it to the Xcode app target. It is ignored by Git.

## 6. Account linking

A local account is linked to a Firebase UID only when:

- the Firebase UID already matches a local record, or
- Firebase reports a verified email and exactly one local user has that email.

A Firebase identity is never trusted as an administrator. The backend loads the local `role`, `isActive`, and `managedCollegeId` values after token verification.
