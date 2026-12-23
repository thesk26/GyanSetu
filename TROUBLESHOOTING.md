# Troubleshooting

## Backend says Firebase Admin is not configured

Set `FIREBASE_PROJECT_ID` and one supported service-account method in `server/.env`.

## Firebase login says no local account

In the mobile app, choose **Continue sign up** and complete the form using the same email and password. This creates the local student profile or links it to the Firebase identity. For other clients, create or link the local account using `/api/auth/firebase/register` for a student, or a verified `/api/auth/firebase/link` flow for an existing account. Firebase email verification is required.

## Student sees cross-college content

Verify `StudentProfile.collegeId`, active academic enrollment, and material `collegeId`/subject offering. The backend applies the local database permissions, not frontend values.

## Android build cannot download dependencies

Check DNS/network access to `dl.google.com` and configure the Android SDK. Retry with `gradlew.bat assembleDebug --no-daemon` after stopping other Gradle processes.

## Android Firebase says configuration missing

Place the real Firebase `google-services.json` in `android/app/`. Do not create a placeholder containing fake credentials.

## Admin Firebase says configuration missing

Set all `VITE_FIREBASE_*` values in `admin-panel/.env` and restart Vite.

## Prisma migration status is not clean

Run `npx prisma validate`, `npx prisma migrate status`, and `npx prisma migrate deploy`. Do not use reset or force-reset commands.
