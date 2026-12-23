# Admin to Student App Flow

1. Administrator signs in with Firebase.
2. Administrator creates or edits content through the existing Admin Panel API.
3. The backend authorizes the action using the local role and college scope.
4. The record is stored in PostgreSQL with `DRAFT`, `PUBLISHED`, or `ARCHIVED` state.
5. Publishing sets `publishedAt` and keeps the record out of draft/archived student queries.
6. Student APIs filter by publication state and college eligibility.
7. `GET /api/my-subjects` additionally applies enrollment branch, semester, division, and college override rules.
8. `GET /api/materials` applies published status and college/academic-offering eligibility.
9. `GET /api/files/:id/view` and download require the same authorization as the material record.
10. The mobile app refreshes collections on pull-to-refresh/navigation reload and should clear stale success data on network failure.
