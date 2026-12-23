# GyanSetu Database Design

PostgreSQL with Prisma 6.19.1 is used.

## Core areas

- Universities and optional college affiliations.
- Colleges, branches, and college-branch mappings.
- Academic patterns, semesters, divisions, and academic-year assignments.
- Subjects, subject offerings, units, alternative groups, and college overrides.
- Historical student enrollments.
- Shared or college-owned materials and private files.
- Announcements, events, notifications, and recipient read state.
- Users, student profiles, refresh tokens, reset tokens, and audit logs.

## Key integrity rules

- Student enrollments validate the student's college and college branch.
- Divisions validate the branch and academic year.
- Enrollment semesters validate against the college academic-year pattern.
- Material units validate that they belong to the material's subject offering.
- College admins are scoped to their managed college by middleware and queries.
- Shared records are never modified by college override records.

The initial migration is `server/prisma/migrations/0_init/migration.sql`. It contains create statements only.

`20261211150000_academic_publication` adds `AcademicContentStatus` and publishing fields to `Subject` and `SubjectOffering`. Publishing remains transactional at the application/API layer and is audit logged for updates and import commits.
