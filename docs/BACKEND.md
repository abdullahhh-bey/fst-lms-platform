# Backend contract: Teacher & Student portals

The browser code cannot enforce security. `src/lib/lms.js` is a working reference of what each server endpoint must do;
the pages only ever call `LMS.*`. To go live: implement the endpoints below, then swap each `LMS.*` body for a `fetch()`.
Meeting rooms currently simulate presence in localStorage; Zoom media and verified participant history are not connected.

## Source of truth: the Admin hierarchy
`batches -> courses -> sections (teacher_id) -> enrollments (section_id, student_id)`. The teacher/student portals **never write** these.

## Permission matrix (enforce in the API, in the query, not in the UI)
| Resource | Admin | Teacher | Student |
|---|---|---|---|
| Batches, courses, sections, teacher assignment, enrollments | read/write | none (read only the course/batch label of their own sections) | none |
| Teacher/Admin messages | read/reply to any teacher thread | read/reply only to own Admin thread | none |
| Admin/Student messages | read/reply to any student thread | none | read/reply only to own Admin thread |
| Meetings | create/start/end/invite/admit; view all join history | own meetings; invitation/request/admission rules | join only addressed meetings |
| A section | any | only if `sections.teacher_id = me` | only if an enrollment `(section, me)` exists |
| Roster of a section | any | own sections; fields id, name, email, status only | not allowed |
| Assignments / quizzes of a section | any | create/edit/read in own sections | read published work in enrolled sections; submit own assignments and one attempt per quiz |
| Attendance for a class | any | read/create/edit for own sections; roster limited to current and previously recorded students | read only own attendance entries in enrolled sections |
| Submissions | read | read/grade for own sections | read/write **only their own** |
| Announcements | send to students / teachers / a batch | read audience=teachers; post to own sections | read audience=all, their batch, their sections |

Rules: derive identity from the session/JWT, never from a request field. Return **404** (not 403) for objects outside the caller's scope.
Re-check `teachers.active` / `students.status` on every request. Treat all text as untrusted (the UI escapes on render; also escape/sanitise server-side if you ever send HTML email).
Hash passwords (argon2id/bcrypt), rate-limit login, use short-lived access tokens + HttpOnly SameSite cookies, and log auth failures.

## Endpoints implemented in the reference layer (`src/lib/lms.js`)
Every endpoint first resolves the caller from the session, then resolves the object **through its section** (`sections.teacher_id = :me`). No row -> 404.

| Function | Endpoint | Notes |
|---|---|---|
| `login` | `POST /auth/login` | generic error for unknown email / bad password / inactive |
| `dashboard` | `GET /teacher/dashboard` | scoped by `:me` |
| `section(id)` | `GET /teacher/sections/:id` | sessions + materials + assignments, quizzes, roster (id, name, email, status only) |
| `createLesson / updateLesson / moveLesson / deleteLesson` | `POST/PATCH/DELETE /teacher/sessions` | delete -> 409 if any assignment in it has submissions |
| `addMaterial / deleteMaterial` | `POST/DELETE /teacher/materials` | links must be http(s); uploads: allow-list of extensions, size cap, virus scan, store in object storage |
| `createAssignment / updateAssignment / deleteAssignment` | `POST/PATCH/DELETE /teacher/assignments` | due >= opens; points 1-1000; delete -> 409 if submissions exist |
| `assignment(id)`, `gradeSubmission` | `GET /teacher/assignments/:id`, `POST .../grade` | student must be enrolled in the assignment's section and must have submitted; 0 <= score <= points |
| `createQuiz / updateQuiz / deleteQuiz / setQuizStatus` | `/teacher/quizzes` | publish needs >= 1 question and close date >= today; no unpublish/delete once attempted |
| `saveQuestion / deleteQuestion` | `/teacher/quizzes/:id/questions` | locked once any attempt exists; types: mcq, multi, tf, short |
| `quiz(id)`, `attempt`, `gradeAnswer` | `GET /teacher/quizzes/:id`, `.../attempts/:student`, `POST .../grade` | only short-answer questions can be graded manually; 0 <= marks <= question marks |
| `postAnnouncement` | `POST /teacher/announcements` | ownership first, then length validation |
| `attendance / attendanceHistory / saveAttendance` | `GET/PUT /teacher/sections/:section/classes/:class/attendance` | only the assigned teacher; roster is enrollment-scoped; one editable record per class and date |
| `adminStudentConversations / adminStudentConversation / adminSendStudentMessage` | `/admin/students/:studentId/messages` | Admin may start or reply to a private thread with any student; the student may only read/reply to their own Admin thread |
| `createModuleMeeting` | `POST /teacher/sections/:section/meetings` | assigned teacher; class must belong to module; snapshots enrolled students; enables automatic attendance |
| `createMeeting` | `POST /teacher/meetings` | assigned teacher; choose Admin or enrolled students in one module; no automatic attendance |
| `adminCreateMeeting / adminMeetings` | `POST/GET /admin/meetings` | Admin may target students enrolled across multiple courses and selected active teachers/faculty |
| `studentMeetings / studentJoinMeeting` | `GET /student/meetings`, `POST /student/meetings/:id/join` | only meetings addressed to the signed-in student |
| `studentDashboard / studentModules / studentAssignments / studentQuizzes` | `GET /student/dashboard`, `/student/modules`, `/student/assignments`, `/student/quizzes` | enrollment-scoped; only published lessons, assignments, and quizzes |
| `studentAssignment / studentSubmitAssignment` | `GET /student/assignments/:id`, `POST /student/assignments/:id/submissions` | only the signed-in student's submission; reject edits after grading |
| `studentQuiz / studentStartQuiz / studentSaveAnswer / studentSaveScratch / studentExpireQuiz / studentSubmitQuiz` | `GET /student/quizzes/:id`, `POST .../start`, `PATCH .../answers`, `PUT .../scratch`, `POST .../expire`, `POST .../attempts` | omit `correct`, `model`, and `marking`; one attempt per quiz; start is idempotent; deadline is server-owned; scratch is private and never graded; objective answers are scored once at finalize |
| `studentAttendance / studentAnnouncements` | `GET /student/attendance`, `/student/announcements` | attendance entries and Admin/teacher announcements scoped to the student's enrollments and batch |
| `studentInbox / studentConversation / studentSend` | `/student/messages`, `/student/messages/:teacherId` | only teachers of enrolled sections, plus the student's private Admin thread |
| `teacherStartMeeting / adminStartMeeting / teacherEndMeeting / adminEndMeeting` | `POST /meetings/:id/start`, `/end` | organizer or Admin; record server-side start/end and participant join/leave sessions |
| `teacherRequestMeetingJoin / adminAdmitTeacher` | `POST /meetings/:id/request-access`, `/admit` | teacher must be invited; Admin explicitly admits a pending teacher request |
| `adminInviteTeacher` | `POST /admin/meetings/:id/invitations` | Admin only; invites an active teacher and sends an Admin message with the meeting link |
| `adminMeetingHistory` | `GET /admin/meetings/:id/participants` | Admin-only participant join history; no attendance record |

Module meetings started from the teacher's module workspace associate the selected class with the meeting. At meeting end, mark a student present if summed, non-overlapping join time is at least 75% of the actual meeting duration; write an editable attendance record to the existing class/date history. Meetings created from the Teacher Meetings page and all Admin-created meetings must not create attendance records. Admin-created meetings keep participant join history only.

The demo room does not stream camera/audio and its browser-reported presence is not proof of attendance. For production Zoom support, use Zoom's server-side participant events/webhooks and calculate attendance on the server; do not trust client-reported time.

**Quiz answers:** the correct answers live only on the server, including the per-attempt `marking` snapshot. Student quiz reads omit `correct`, `model`, and `marking`. Starting creates one `in_progress` attempt and freezes question order. The deadline is the earlier of the duration and the end of `closes_on`. Objective questions are scored once when the attempt is submitted or expires. A repeated manual submit returns 409. Expiry and a repeated expire finalize the same row once. Blank answers are allowed and score 0. Short answers stay "Pending review" until the teacher grades them. An in-progress attempt is not a grade and cannot be opened by the teacher. Scratchpad notes and drawings are stored separately, capped at 100 KB per question, and are never returned by the teacher attempt or grading endpoints.

## Schema additions (PostgreSQL). Admin tables already exist per `admin-portal/README.md`
```sql
CREATE TABLE lessons (            -- "Class 1", "Class 2" ... inside a section
  id TEXT PRIMARY KEY, section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  title TEXT NOT NULL, description TEXT, position INT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Draft','Published')),
  UNIQUE (section_id, lower(title)));

CREATE TABLE attendance_records (
  id TEXT PRIMARY KEY, section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE RESTRICT,
  attendance_date DATE NOT NULL, source TEXT NOT NULL CHECK (source IN ('manual','meeting','zoom')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, attendance_date));
CREATE TABLE attendance_entries (
  record_id TEXT NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id), student_name TEXT NOT NULL,
  present BOOLEAN NOT NULL, PRIMARY KEY (record_id, student_id));

CREATE TABLE materials (
  id TEXT PRIMARY KEY, lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('slides','file','link','note')), title TEXT NOT NULL,
  url TEXT CHECK (url ~* '^https?://'), note TEXT, file_key TEXT, file_name TEXT, file_size INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());

CREATE TABLE assignments (
  id TEXT PRIMARY KEY, section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL, description TEXT, opens_on DATE NOT NULL, due_at TIMESTAMPTZ NOT NULL, points INT NOT NULL CHECK (points BETWEEN 1 AND 1000),
  submission_type TEXT NOT NULL CHECK (submission_type IN ('file','text')), status TEXT NOT NULL CHECK (status IN ('Draft','Published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX ON assignments (section_id, due_at);

CREATE TABLE submissions (
  id TEXT PRIMARY KEY, assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES students(id), status TEXT NOT NULL CHECK (status IN ('Submitted','Graded')),
  file_key TEXT, file_name TEXT, text_body TEXT, score NUMERIC, feedback TEXT, submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(), graded_at TIMESTAMPTZ,
  UNIQUE (assignment_id, student_id));

CREATE TABLE quizzes (
  id TEXT PRIMARY KEY, section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE, title TEXT NOT NULL, description TEXT,
  status TEXT NOT NULL CHECK (status IN ('Draft','Active','Closed')), opens_on DATE NOT NULL, closes_on DATE NOT NULL, minutes INT NOT NULL CHECK (minutes BETWEEN 1 AND 300),
  CHECK (closes_on >= opens_on));

CREATE TABLE quiz_questions (
  id TEXT PRIMARY KEY, quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE, position INT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('mcq','multi','tf','short')), body TEXT NOT NULL, marks INT NOT NULL CHECK (marks BETWEEN 1 AND 100),
  options JSONB, correct JSONB, model_answer TEXT);

CREATE TABLE quiz_attempts (
  id TEXT PRIMARY KEY, quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE RESTRICT, student_id TEXT NOT NULL REFERENCES students(id),
  status TEXT NOT NULL CHECK (status IN ('in_progress','submitted')),
  started_at TIMESTAMPTZ, deadline_at TIMESTAMPTZ, submitted_at TIMESTAMPTZ,
  snapshot JSONB NOT NULL DEFAULT '[]', marking JSONB NOT NULL DEFAULT '[]',
  answers JSONB NOT NULL DEFAULT '{}', review JSONB NOT NULL DEFAULT '{}', scores JSONB NOT NULL DEFAULT '{}',
  scratch JSONB NOT NULL DEFAULT '{}', revisions JSONB NOT NULL DEFAULT '{}',
  UNIQUE (quiz_id, student_id));

CREATE TABLE teacher_announcements (
  id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL REFERENCES teachers(id), section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject TEXT NOT NULL CHECK (char_length(subject) <= 120), message TEXT NOT NULL CHECK (char_length(message) <= 2000), created_at TIMESTAMPTZ NOT NULL DEFAULT now());

CREATE TABLE accounts (  -- one login per teacher/student, created by Admin
  email TEXT PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('admin','teacher','student')),
  ref_id TEXT NOT NULL, password_hash TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT true);
```
`ON DELETE RESTRICT` on submissions and attempts mirrors the "cannot delete once students have acted" rule.


## Messages (private conversations) and sidebar lists
| Function | Endpoint | Rule |
|---|---|---|
| `classes`, `myAssignments`, `myQuizzes`, `myAnnouncements` | `GET /teacher/classes`, `/assignments`, `/quizzes`, `/announcements` | all filtered by `sections.teacher_id = :me` |
| `conversations`, `conversation(studentId)`, `sendMessage` | `GET /teacher/queries`, `GET/POST /teacher/queries/:studentId` | student must be enrolled in one of my sections (else 404); rows filtered by **(teacher_id = :me AND student_id = :id)** |
| `teacherAdminInbox`, `teacherAdminConversation`, `sendAdminMessage` | `GET/POST /teacher/queries/admin` | thread is selected from the authenticated teacher ID; never accept a teacher ID from the teacher request |
| `adminConversations`, `adminConversation(teacherId)`, `adminSendMessage` | `GET /admin/teacher-messages`, `GET/POST /admin/teacher-messages/:teacherId` | require an authenticated Admin; Admin can read/reply to the selected teacher's thread |
| `adminStudentConversations`, `adminStudentConversation(studentId)`, `adminSendStudentMessage` | `GET /admin/student-messages`, `GET/POST /admin/student-messages/:studentId` | require an authenticated Admin; Admin may contact any student, and rows are filtered by the selected student |
| `studentInbox`, `studentConversation(teacherId)`, `studentSend` | `GET /student/messages`, `GET/POST /student/messages/:teacherId` | teacher must teach a section I am enrolled in (else 404); `teacherId=admin` is available only after Admin starts the student's private thread |

A conversation is always one-to-one: one teacher and an enrolled student, one teacher and the Admin team, or one student and the Admin team. Teachers can only access their own Admin thread; students can only access their own Admin thread. Admin endpoints must require an Admin session on the real backend. There is no group chat and no endpoint that returns another student's messages: ids in each query come from the session or from an authorised path parameter, never from the request body.
Messages are length-checked (1-2000) and escaped on render. Add rate limiting (for example 30 messages/minute per sender) on the real server. Access ends automatically when Admin removes the enrollment, reassigns the section, or deactivates the account.

```sql
CREATE TABLE messages (
  id TEXT PRIMARY KEY, thread_type TEXT NOT NULL CHECK (thread_type IN ('student','admin','admin-student')),
  teacher_id TEXT REFERENCES teachers(id), student_id TEXT REFERENCES students(id),
  sender TEXT NOT NULL CHECK (sender IN ('admin','teacher','student')), body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  read BOOLEAN NOT NULL DEFAULT false,  -- read by the recipient
  CHECK ((thread_type='student' AND teacher_id IS NOT NULL AND student_id IS NOT NULL AND sender IN ('teacher','student')) OR
         (thread_type='admin' AND teacher_id IS NOT NULL AND student_id IS NULL AND sender IN ('admin','teacher')) OR
         (thread_type='admin-student' AND teacher_id IS NULL AND student_id IS NOT NULL AND sender IN ('admin','student'))),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX ON messages (thread_type, teacher_id, student_id, created_at);
-- teacher opens a chat (after verifying enrollment via sections.teacher_id = :me)
SELECT * FROM messages WHERE thread_type='student' AND teacher_id = :me AND student_id = :student ORDER BY created_at;
-- teacher opens their private Admin thread
SELECT * FROM messages WHERE thread_type='admin' AND teacher_id = :me AND student_id IS NULL ORDER BY created_at;
-- Admin opens a student's private thread; enforce Admin role before this query
SELECT * FROM messages WHERE thread_type='admin-student' AND student_id = :student ORDER BY created_at;
```

The current Admin portal is a local demo without Admin authentication. The client-side Admin messaging functions are only a UI prototype; do not expose them as production endpoints without enforcing the Admin role server-side.

## Dashboard queries (all scoped by `:me`)
```sql
-- enrolled students (distinct)
SELECT count(DISTINCT e.student_id) FROM enrollments e JOIN sections s ON s.id=e.section_id WHERE s.teacher_id=:me;
-- upcoming assignments
SELECT a.*, count(sb.id) AS submitted FROM assignments a JOIN sections s ON s.id=a.section_id
LEFT JOIN submissions sb ON sb.assignment_id=a.id
WHERE s.teacher_id=:me AND a.status='Published' AND a.due_date >= current_date GROUP BY a.id ORDER BY a.due_date;
-- active quizzes
SELECT q.* FROM quizzes q JOIN sections s ON s.id=q.section_id
WHERE s.teacher_id=:me AND q.status='Active' AND current_date BETWEEN q.opens_on AND q.closes_on;
```
