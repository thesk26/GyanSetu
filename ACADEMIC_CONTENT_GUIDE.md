# GyanSetu Academic Content Guide

## CSV imports

Subject template:

```csv
code,title,description,status,branchCode,semesterNumber,divisionGroup,alternativeGroup
PCC-201-MEC,Solid Mechanics,,,PUBLISHED,MEC,3,ALL,
```

Unit template:

```csv
subjectCode,unitNumber,title,description
PCC-201-MEC,1,,
```

Use the Admin Panel Academic imports screen to preview and validate CSV files. Preview is a dry run. The commit endpoint is transaction-based and rejects unverified rows. Existing subject codes are matched rather than overwritten.

Do not populate unit titles or unit counts unless verified syllabus information is available.

## Publishing states

- `DRAFT`: not visible to students.
- `UNDER_REVIEW`: not visible to students.
- `PUBLISHED`: visible only when all branch, semester, division, college, activation, and override conditions match.
- `ARCHIVED`: excluded from normal student browsing.

Publishing and import actions create audit-log records.

## College overrides

Overrides use `HIDDEN`, `ADDED`, `REPLACED`, `MODIFIED`, or `EXCLUDED`. College admins may only act on their assigned college. Overrides change college visibility without changing the university shared offering.

## Student subject visibility

The mobile app receives subjects only from `GET /api/my-subjects`. Visibility requires the student's active academic enrollment, active college branch, matching semester and division, and a published active subject and offering. Material records remain restricted by college scope and published status.

## Verified SPPU data

The seed adds the supplied SPPU 2024 subject titles and codes. Mechanical subjects are mapped only to the Mechanical Engineering branch for semesters III-VI. First-year subjects are retained as review-pending subjects because verified branch/semester offering mappings and division alternatives were not supplied. No unit names or unverified unit counts are inserted.
