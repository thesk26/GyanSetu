# GyanSetu Testing Report

## Final executed checks

- React Native Jest: `npm test -- --runInBand` passed, 1 suite and 1 test.
- Backend Jest: rerun after Firebase and material authorization updates.
- Admin Vite production build: `npm run build` passed.
- Prisma: `npx prisma validate` passed.
- Prisma migration status: database schema up to date before the final test rerun.
- Firebase migration: `20261214000000_firebase_identity` applied with `prisma migrate deploy`.
- Android: native modules compiled far enough to reach Firebase dependencies; final assemble was blocked by unavailable `dl.google.com` access and a transient native build file lock. No `BUILD SUCCESSFUL` result is claimed for this run.

## Executed
- Phase 4 backend Jest suite: 5 tests passed.
- Mobile App Jest suite: 1 test passed.
- Admin production build: passed.
- Android debug assembly: passed; Gradle reported `BUILD SUCCESSFUL`.
- Prisma schema validation: passed.
- Prisma migration deployment: 20261211150000 applied.
- Prisma migration status: database schema up to date.
- Verified SPPU seed: completed; no unit titles or unverified unit counts created.
- Backend Jest suite: 4 tests passed.
- Mobile App Jest suite: 1 test passed.
- Keychain native Android rebuild: passed.
- Mobile changed-file ESLint: no errors; two existing inline-style warnings.
- Admin production build: passed.
- Android debug assembly: passed; Gradle reported `BUILD SUCCESSFUL`.
- Vite admin panel dependency install: passed.

## Firebase integration final verification

- Backend Jest suite: 6 tests passed after device and notification route coverage.
- Mobile Jest suite: 1 test passed with Firebase messaging mocked.
- Admin Vite production build: passed.
- Android `assembleDebug`: `BUILD SUCCESSFUL`.
- Prisma schema validation: passed.
- Prisma migration status: database schema up to date.
- Local migration utility: dry-run passed; no records were moved or changed.

## Pending runtime verification
The following require live PostgreSQL data and credentials:
- Super and college administrator browser login workflows
- College-specific CRUD restrictions
- Private file upload and cross-college file denial
- Student login, academic syllabus, PDF viewing and notifications

Do not treat live workflows as passed until they are run against a configured backend and database.
