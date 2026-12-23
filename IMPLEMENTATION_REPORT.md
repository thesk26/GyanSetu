# GyanSetu Implementation Report

## Architecture findings

- React Native CLI mobile app with existing JWT/Firebase authentication and notification services.
- Express 5 + Prisma/PostgreSQL backend with private material file storage and Firebase Admin integration.
- React/Vite admin panel with generic CRUD screens and existing college-scoped authorization.
- Existing notification recipient/device registration models are reused for timetable reminders.

## Added implementation

- Prisma models and migration SQL for premium packages, payment orders, payments, entitlements, webhook events, refunds, timetable entries and timetable reminders.
- Razorpay sandbox payment order creation, server-side amount selection, HMAC signature verification and idempotent webhook handling.
- Premium-entitlement checks for premium materials and disabled download API behavior.
- Timetable CRUD APIs with conflict validation for division, faculty, room and practical batch fields.
- Restart-safe five-minute reminder scheduler using a unique timetable/student/reminder key and existing FCM delivery models.
- Admin payment and timetable panels.
- Android `FLAG_SECURE` native bridge enabled by the premium PDF viewer.
- iOS capture protection using screen-capture state and screenshot notifications to obscure the app window while active.

## Verification

- Prisma schema validation: passed.
- Backend Jest suite: 8/8 tests passed.
- Admin panel production build: passed.
- Android debug APK build: passed.
- Mobile Jest suite: 3/3 assertions passed, but the process reported pre-existing navigation open-handle warnings and exited nonzero.

## Remaining configuration

- Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` to sandbox values.
- Register and verify the Razorpay webhook URL on Razorpay sandbox.
- Configure Firebase Admin and FCM for reminder delivery.
- Perform real-device Android and iOS capture testing.
- Complete refunds and full payment package administration in the admin UI.
- iOS cannot prevent every screenshot or recording method; this implementation provides OS-supported obscuring and detection only.
