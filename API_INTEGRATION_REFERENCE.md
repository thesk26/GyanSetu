# GyanSetu API Integration Reference

All successful mutations and reads use the backend response shape:
```json
{"success":true,"data":{}}
```

List endpoints return:
```json
{"success":true,"data":{"rows":[],"pagination":{"page":1,"limit":20,"total":0,"pages":0}}}
```

Errors use:
```json
{"success":false,"error":{"code":"CODE","message":"Description"}}
```

## Authentication
- `POST /api/auth/register` - student registration
- `POST /api/auth/login` - login by email or mobile
- `POST /api/auth/refresh` - rotate refresh token
- `POST /api/auth/logout` - revoke refresh token
- `GET /api/auth/me` - current user
- `POST /api/auth/change-password` - authenticated password change
- `POST /api/auth/forgot-password` - password reset request
- `POST /api/auth/reset-password` - reset with token

## Core resources
The admin and mobile clients consume `/api/universities`, `/api/colleges`, `/api/branches`, `/api/academic-patterns`, `/api/semesters`, `/api/subjects`, `/api/subject-offerings`, `/api/units`, `/api/divisions`, `/api/enrollments`, `/api/college-subject-overrides`, `/api/college-unit-overrides`, `/api/materials`, `/api/announcements`, `/api/events`, `/api/notifications`, and `/api/users`.

Protected routes require `Authorization: Bearer <accessToken>`. Mutations require roles enforced by the Express backend. College administrators cannot supply another college scope.

Private PDFs are accessed only through `/api/files/:id/view` and `/api/files/:id/download` after backend authorization.
