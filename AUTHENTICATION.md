# Authentication

The backend is the source of truth for mobile login, registration, roles, student profiles, enrollments, and password changes. New mobile accounts are created through `POST /api/auth/register`; login accepts the backend's email or mobile identifier through `POST /api/auth/login`.

The client stores backend access and refresh tokens in `react-native-keychain`. A one-time compatibility path moves an older session from the legacy AsyncStorage token key into Keychain, then removes that token copy. New tokens are never written to AsyncStorage. Expired access tokens are refreshed and rotated through `POST /api/auth/refresh`. Logout revokes the active refresh token and clears local session storage.

Firebase Authentication is retained only as a compatibility bridge for older Firebase users. If a password is not accepted by the backend, the client can authenticate an email account with Firebase and exchange its ID token with the backend. The backend links only a verified Firebase email that uniquely matches one existing unlinked PostgreSQL account. It preserves the existing PostgreSQL name, student profile, college, and enrollments. Firebase UIDs and PostgreSQL IDs are never treated as interchangeable. Unmatched or ambiguous Firebase accounts require an explicit, reviewed migration; the client does not create or merge PostgreSQL records for them.

The old global AsyncStorage profile is not authoritative and is no longer used to populate screens. Profile data is loaded from the authenticated backend user and its student enrollment. Academic enrollment completion uses the active branch, pattern, semester, and division options configured for that student's college; existing enrollment rows are not overwritten.

Refresh tokens are random values stored as SHA-256 hashes in PostgreSQL. Backend password-reset delivery is not configured by default; the endpoint returns `PASSWORD_RESET_NOT_CONFIGURED` rather than creating an unusable reset token. Older Firebase accounts can still use Firebase email reset.

Required production environment:

- `JWT_ACCESS_SECRET`: high-entropy random value
- `DATABASE_URL`
- `CORS_ORIGIN`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON` or `FIREBASE_CLIENT_EMAIL` plus `FIREBASE_PRIVATE_KEY`

Roles:

- `STUDENT`: own profile, college academic content, permitted materials and notifications.
- `COLLEGE_ADMIN`: assigned-college management and data.
- `SUPER_ADMIN`: platform-wide administration.
