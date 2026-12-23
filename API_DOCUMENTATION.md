# GyanSetu API Documentation

Base URL: `http://<server-host>:5000`

## Response format

Success: `{ "success": true, "data": ... }`

Paginated: `{ "success": true, "data": { "rows": [], "pagination": { "page": 1, "limit": 20, "total": 0, "pages": 0 } } }`

Error: `{ "success": false, "error": { "code": "CODE", "message": "Description" } }`

## Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/auth/me/academic-options` - Return the authenticated student's college/university, active college branches, academic-year/pattern assignments with semesters, divisions, and any `configurationIssues`. An empty result means the college setup must be completed; academic records are not inferred.
- `POST /api/auth/me/academic-enrollment` - Create an enrollment for the authenticated student's existing profile after validating college, pattern, branch, semester, and division relationships. It does not create another user or overwrite an existing roll number/enrollment.
- `POST /api/auth/change-password`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

Example login:

```json
{"identifier":"student@example.com","password":"ValidPass1"}
```

Example response:

```json
{"success":true,"data":{"user":{"id":"...","role":"STUDENT"},"tokens":{"accessToken":"...","refreshToken":"...","expiresIn":"15m"}}}
```

Send access tokens as `Authorization: Bearer <accessToken>`.

Student clients use `/api/auth/login`; administrator clients use `/api/auth/admin/login`. Student profile data is returned by `/api/auth/me` from the authenticated backend identity, including its current valid enrollment.

## Public signup endpoints

- `GET /api/public/colleges` - Return active colleges with their ID, name, code, city, and state for the student signup picker. No authentication is required.

## Resource endpoints

- Universities: `GET/POST /api/universities`, `GET/PUT /api/universities/:id`
- Colleges: `GET/POST /api/colleges`, `GET/PUT /api/colleges/:id`, `GET /api/colleges/:id/branches`
- Users: `GET/POST /api/users`, `GET /api/users/:id`, `PUT /api/users/:id/status`
- Academic patterns: `GET/POST /api/academic-patterns`, `GET/PUT/DELETE /api/academic-patterns/:id`
- College academics: `GET/POST /api/college-academics`, `GET/PUT/DELETE /api/college-academics/:id`
- College branches: `/api/college-branches`
- Branches: `/api/branches`
- Semesters: `/api/semesters`
- Divisions: `/api/divisions`
- Enrollments: `/api/enrollments`
- Subjects: `/api/subjects`
- Subject offerings: `/api/subject-offerings`
- Subject alternatives: `/api/subject-alternatives`
- Subject alternative members: `/api/subject-alternative-members`
- College subject overrides: `/api/college-subject-overrides`
- College unit overrides: `/api/college-unit-overrides`
- Units: `/api/units`
- Materials: `GET/POST /api/materials`, `GET/PUT /api/materials/:id`
- Material files: `POST /api/materials/:id/files`, `GET /api/files/:id/view`, `GET /api/files/:id/download`
- Announcements: `GET/POST /api/announcements`
- Events: `GET/POST /api/events`
- Notifications: `GET/POST /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`

## Phase 4 academic endpoints

- `GET /api/my-subjects` - Student enrollment-aware published subjects, including applicable units and `isAlternative`/`alternativeGroup` markers so choices are not presented as compulsory.
- `GET /api/dashboard/academic-stats` - Real academic and content counts for super admins and college admins.
- `POST /api/academic-imports/subjects/preview` - Validate subject CSV without writing.
- `POST /api/academic-imports/subjects/commit` - Transactionally create or match previewed subject records.
- `POST /api/academic-imports/units/preview` - Validate unit CSV without writing.
- `POST /api/academic-imports/units/commit` - Transactionally create matched unit records.

Subject and offering records use `DRAFT`, `UNDER_REVIEW`, `PUBLISHED`, or `ARCHIVED`. Only active and published records with matching enrollment branch, semester, division, and approved overrides are returned to students.

Before students register, administrators must link real branches to the college and assign an active academic pattern to each applicable academic year. The pattern must contain semesters; divisions are linked to a college branch and academic year. The mobile app uses only these records and reports configuration issues rather than creating academic data.

Academic enrollment history and its college/pattern/division mappings cannot be deleted through the generic resource API. Deactivate supported mappings when they should no longer be offered; preserve historical enrollment rows.

`GET` collection endpoints support `page`, `limit`, and model-specific filters.

## Firebase endpoints

- `POST /api/auth/firebase/register` - Legacy compatibility endpoint. Does not overwrite an existing account's name or student profile.
- `POST /api/auth/firebase/login` - Verify Firebase ID token and link only a unique, verified email to an existing PostgreSQL account.
- `POST /api/auth/firebase/link` - Link a verified Firebase identity to the authenticated local account.
- `POST /api/device-tokens` - Register or refresh an authenticated Android/iOS/Web FCM token.
- `DELETE /api/device-tokens/:token` - Deactivate the authenticated user's token.
- `DELETE /api/files/:id` - Authorized admin deletion of a local or Firebase Storage material file.
- `POST /api/notifications` - Create recipient records and send FCM. Supports `audience: "selected"`, `"college"`, or `"all"`. College admins cannot select users outside their college.

Notification recipient delivery fields distinguish accepted FCM API responses, FCM failures, and invalid registrations. They do not represent proof that a user opened or saw a notification.
