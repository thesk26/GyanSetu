# GyanSetu Admin Panel

The React/Vite admin panel is in `admin-panel/`.

## Start
```powershell
cd D:\GyanSetu\server
npm install
npm run dev

cd D:\GyanSetu\admin-panel
npm install
npm run dev
```

Open `http://localhost:5173`. Sign in with a `SUPER_ADMIN` or `COLLEGE_ADMIN` account provisioned by the backend.

Set `VITE_API_BASE_URL` in `admin-panel/.env`; use `admin-panel/.env.example` as a template.

The panel uses the existing `/api` routes for real data. College administrators are restricted by backend authorization, not by panel navigation.

## Academic content

Before student registration, configure College branches to link only the branches that the institution actually offers. Add a College academic year mapping for each applicable year and its active academic pattern; the pattern must already have its semesters. Add divisions against the correct college branch and academic year. These mappings are not inferred from seed data.

Use Subjects and Subject offerings to manage titles, publication status, branch and semester mappings, divisions, and alternatives. Use Units to maintain unit numbers and text where verified. Use College syllabus overrides for approved hidden, replacement, exclusion, modification, or college-specific additions; use Unit overrides for college-specific unit changes. Student enrollments can be added from the Student enrollments page, but existing enrollments are not edited or deleted there. Publishing is subject to audit logging.

The Academic imports screen downloads CSV templates, accepts subject or unit CSV content, previews row validation and existing-record matches, and commits only verified rows. Invalid or unverified rows are not published automatically.

## Firebase and notifications

Set the Web App ID and VAPID public key in `admin-panel/.env` for Web Firebase and browser push. Authentication requires a valid Firebase Web App configuration. Web messaging is optional and guarded; unsupported or unconfigured browsers do not block the panel.

The Notifications page supports selected users, college audiences, or all permitted users. FCM API acceptance is tracked separately from recipient read status. File uploads continue through the authorized backend API and are never sent directly with Firebase Admin credentials.
