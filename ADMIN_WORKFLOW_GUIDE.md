# Admin Workflow Guide

## Login

Administrators sign in through Firebase Email/Password. The Admin Panel exchanges the Firebase ID token with `/api/auth/firebase/login`. The backend verifies the token and local role before opening protected routes.

## Scope

- Super Admin can manage all universities and colleges.
- College Admin can manage only the assigned college and its authorized users/content.

## Academic publishing

1. Create or edit a subject and unit mappings.
2. Create content as `DRAFT`.
3. Preview against the selected college, branch, semester, and subject offering.
4. Set status to `PUBLISHED`.
5. Students receive it through `GET /api/materials`, `GET /api/my-subjects`, and announcements/events endpoints according to eligibility.

## Private study materials

Files are stored locally through the existing private storage path. Normal APIs do not expose a public URL. File view/download endpoints verify the user, publication state, college, branch, semester, and stored-file existence.

## Imports

Academic CSV imports use preview-before-commit. Commit operations run as transactions and do not overwrite existing subject codes silently.
