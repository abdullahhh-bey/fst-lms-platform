# FutureSort LMS (React)

A React + Vite front-end prototype for the FutureSort learning platform: **Admin**, **Teacher** and **Student** portals plus a shared **meeting room**. Data is mocked in the browser (localStorage), so all portals share one demo data set.

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm test           # 107 permission / validation / privacy / meeting checks
npm run build      # production build in dist/
```

## Routes

| URL | What |
|---|---|
| `/` | Portal chooser |
| `/admin?page=…` | Admin: dashboard, batches, courses, modules, students, teachers, demo registrations, live classes, meetings, messages, announcements, finance, settings (general, registration form, notifications, admin roles, API & integrations), activity log |
| `/teacher?page=…` | Teacher: dashboard, modules and module workspace, attendance, meetings, messages, announcements, assignments, quizzes |
| `/student` | Student dashboard, enrolled courses and materials, assignment submissions, quizzes, attendance, invited meetings, announcements and messages |
| `/meeting?meeting=<id>&role=<admin\|teacher\|student>` | Shared demo meeting room |
| `/design` | Development-only component and light/dark theme catalogue |

Demo accounts are shown on each sign-in page. Teachers use `Teacher@123`; active students use `Student@123`. The student portal only displays published course content and assignments, allows one attempt per quiz, and shows student-specific grades, attendance, announcements and message threads.

When you deploy `dist/`, configure the host to fall back to `index.html` for unknown paths (single-page app routing).

## Project layout

```
index.html
vite.config.js
src/
  main.jsx                  router + lazy-loaded portals
  components/               shared accessible components, icons, charts and portal menus
  lib/
    lms.js                  mock data layer + role-scoped API (the backend contract)
    iso.js, theme.js        date helper, light/dark theme
  styles/
    design-tokens.css       shared light/dark design tokens
    ui.css                  shared buttons, cards, tables, forms and layout utilities
    portal-design.css       shared portal design layer
  pages/                    Home, NotFound, development design catalogue
  portals/
    admin/    AdminApp.jsx + pages/Dashboard, AcademicPages, CommunicationPages, OperationsPages
    teacher/  TeacherApp.jsx + pages/SignIn, Dashboard, LearningPages, CommunicationPages, AssessmentPages
    student/  StudentApp.jsx + page-level student views + portal styles
    meeting/  MeetingRoom.jsx
docs/BACKEND.md             permission matrix, endpoints, SQL schema
tests/permissions.test.js   runs against src/lib/lms.js
```

## Notes

- The UI uses Geist, neutral light/dark surfaces, hairline borders and a single blue accent. Keep status colors limited to small status indicators.
- Reuse components from `src/components/` and tokens from `src/styles/design-tokens.css`; keep portal-specific layout styles scoped to their portal.
- Use the development-only `/design` page to preview shared controls, tables, charts, empty/loading states, and both themes.
- Admin, Teacher and Student are lazy-loaded independently. Admin and Teacher views are grouped by feature under their `pages/` directories; Student views are split by page.
- `src/lib/lms.js` is a browser-side reference of what the server must enforce, not a security boundary. See `docs/BACKEND.md` to replace each `LMS.*` function with a `fetch()` call.
- The meeting room is a local demo, not a Zoom call.
