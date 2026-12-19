-- FutureSort LMS schema for Neon Postgres.
-- Proposed design only. Do not apply until this file is approved.
--
-- Neon holds relational data. Cloudflare R2 holds file bytes.
-- stored_files.object_key is the R2 key. The database never stores file contents.
-- Suggested key layout inside one private bucket:
--   materials/{file_id}/{filename}
--   submissions/{file_id}/{filename}
-- Downloads use short-lived signed URLs. There is no public bucket.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  admin_role text CHECK (admin_role IN ('Super Admin', 'Academic Admin', 'Finance Admin', 'Support')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((role = 'admin') = (admin_role IS NOT NULL))
);
CREATE UNIQUE INDEX accounts_email_lower_idx ON accounts (lower(email));
CREATE UNIQUE INDEX accounts_one_admin_idx ON accounts ((true)) WHERE role = 'admin';

CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_sessions_account_idx ON auth_sessions (account_id, expires_at);

CREATE TABLE password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_reset_tokens_account_idx ON password_reset_tokens (account_id, created_at DESC);

CREATE TABLE teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE RESTRICT,
  faculty_code text UNIQUE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  job_title text CHECK (job_title IS NULL OR char_length(job_title) <= 100),
  specialty text CHECK (specialty IS NULL OR char_length(specialty) <= 120),
  employment_type text NOT NULL DEFAULT 'Full-time' CHECK (employment_type IN ('Full-time', 'Visiting')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE RESTRICT,
  student_code text NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Pending Fee', 'Pending Verification', 'On Leave', 'Graduated')),
  track text CHECK (track IS NULL OR char_length(track) <= 120),
  attendance_percent numeric(5,2) CHECK (attendance_percent IS NULL OR attendance_percent BETWEEN 0 AND 100),
  joined_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notification_preferences (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  deadlines boolean NOT NULL DEFAULT true,
  grades boolean NOT NULL DEFAULT true,
  announcements boolean NOT NULL DEFAULT true,
  messages boolean NOT NULL DEFAULT true,
  classes boolean NOT NULL DEFAULT true
);

-- ---------------------------------------------------------------------------
-- Academic structure: batch -> course -> module -> enrollment
-- ---------------------------------------------------------------------------

CREATE TABLE batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_number integer NOT NULL UNIQUE CHECK (batch_number >= 1),
  name text CHECK (name IS NULL OR char_length(name) <= 120),
  description text CHECK (description IS NULL OR char_length(description) <= 500),
  starts_on date,
  status text NOT NULL CHECK (status IN ('Upcoming', 'Active', 'Completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  category text NOT NULL CHECK (category IN ('Technical', 'Non-Technical')),
  description text CHECK (description IS NULL OR char_length(description) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX courses_batch_name_idx ON courses (batch_id, lower(name));

CREATE TABLE sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  teacher_id uuid REFERENCES teachers(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  description text CHECK (description IS NULL OR char_length(description) <= 500),
  capacity integer CHECK (capacity IS NULL OR capacity >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX sections_course_name_idx ON sections (course_id, lower(name));
CREATE INDEX sections_teacher_idx ON sections (teacher_id);

CREATE TABLE enrollments (
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  enrolled_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (section_id, student_id)
);
CREATE INDEX enrollments_student_idx ON enrollments (student_id);

CREATE TABLE lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  description text CHECK (description IS NULL OR char_length(description) <= 5000),
  position integer NOT NULL CHECK (position >= 1),
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (section_id, position)
);
CREATE UNIQUE INDEX lessons_section_title_idx ON lessons (section_id, lower(title));

-- Scheduled live classes. Distinct from auth_sessions and from meetings.
CREATE TABLE class_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  topic text NOT NULL CHECK (char_length(topic) BETWEEN 1 AND 120),
  session_date date NOT NULL,
  starts_at time NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 600),
  meeting_url text CHECK (meeting_url IS NULL OR meeting_url ~* '^https?://'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX class_sessions_section_date_idx ON class_sessions (section_id, session_date, starts_at);

-- ---------------------------------------------------------------------------
-- Files (metadata only; bytes live in R2)
-- ---------------------------------------------------------------------------

CREATE TABLE stored_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  object_key text NOT NULL UNIQUE,
  original_name text NOT NULL CHECK (char_length(original_name) BETWEEN 1 AND 150),
  content_type text,
  byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 104857600),
  checksum_sha256 text,
  uploaded_by uuid REFERENCES accounts(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  material_type text NOT NULL CHECK (material_type IN ('slides', 'file', 'link', 'note')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  url text CHECK (url IS NULL OR url ~* '^https?://'),
  note text,
  file_id uuid REFERENCES stored_files(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (material_type = 'link' AND url IS NOT NULL AND file_id IS NULL) OR
    (material_type IN ('slides', 'file') AND file_id IS NOT NULL AND url IS NULL) OR
    (material_type = 'note' AND note IS NOT NULL AND file_id IS NULL AND url IS NULL) OR
    (material_type = 'slides' AND url IS NOT NULL AND file_id IS NULL)
  )
);

-- ---------------------------------------------------------------------------
-- Assignments
-- ---------------------------------------------------------------------------

CREATE TABLE assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  description text CHECK (description IS NULL OR char_length(description) <= 5000),
  opens_on date NOT NULL,
  due_at timestamptz NOT NULL,
  points integer NOT NULL CHECK (points BETWEEN 1 AND 1000),
  submission_type text NOT NULL CHECK (submission_type IN ('file', 'text')),
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (due_at::date >= opens_on)
);
CREATE INDEX assignments_section_due_idx ON assignments (section_id, due_at);

CREATE TABLE submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignments(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN ('Submitted', 'Graded')),
  text_body text CHECK (text_body IS NULL OR char_length(text_body) <= 10000),
  file_id uuid REFERENCES stored_files(id) ON DELETE RESTRICT,
  score numeric(8,2) CHECK (score IS NULL OR score >= 0),
  feedback text CHECK (feedback IS NULL OR char_length(feedback) <= 2000),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz,
  graded_by uuid REFERENCES teachers(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id),
  CHECK ((status = 'Graded') = (score IS NOT NULL)),
  CHECK (
    (text_body IS NOT NULL AND file_id IS NULL) OR
    (text_body IS NULL AND file_id IS NOT NULL)
  )
);
CREATE INDEX submissions_student_idx ON submissions (student_id);

-- ---------------------------------------------------------------------------
-- Quizzes and exam attempts
-- Student reads must never select correct_boolean, is_correct, or model_answer.
-- Scratch rows are private to the attempt owner and are not part of grading.
-- ---------------------------------------------------------------------------

CREATE TABLE quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  instructions text CHECK (instructions IS NULL OR char_length(instructions) <= 2000),
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Active', 'Closed')),
  opens_on date NOT NULL,
  closes_on date NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (closes_on >= opens_on)
);
CREATE INDEX quizzes_section_idx ON quizzes (section_id, status);

CREATE TABLE quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 1),
  question_type text NOT NULL CHECK (question_type IN ('mcq', 'multi', 'tf', 'short')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  marks integer NOT NULL CHECK (marks BETWEEN 1 AND 100),
  correct_boolean boolean,
  model_answer text CHECK (model_answer IS NULL OR char_length(model_answer) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quiz_id, position),
  CHECK (
    (question_type = 'tf' AND correct_boolean IS NOT NULL AND model_answer IS NULL) OR
    (question_type = 'short' AND correct_boolean IS NULL) OR
    (question_type IN ('mcq', 'multi') AND correct_boolean IS NULL AND model_answer IS NULL)
  )
);

CREATE TABLE quiz_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position BETWEEN 0 AND 5),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 200),
  is_correct boolean NOT NULL DEFAULT false,
  UNIQUE (question_id, position)
);

CREATE TABLE quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN ('in_progress', 'submitted')),
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz NOT NULL,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quiz_id, student_id),
  CHECK (deadline_at > started_at),
  CHECK ((status = 'submitted') = (submitted_at IS NOT NULL))
);
CREATE INDEX quiz_attempts_student_idx ON quiz_attempts (student_id, status);

CREATE TABLE quiz_attempt_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  source_question_id uuid REFERENCES quiz_questions(id) ON DELETE SET NULL,
  position integer NOT NULL CHECK (position >= 1),
  question_type text NOT NULL CHECK (question_type IN ('mcq', 'multi', 'tf', 'short')),
  body text NOT NULL,
  marks integer NOT NULL CHECK (marks BETWEEN 1 AND 100),
  correct_boolean boolean,
  model_answer text,
  UNIQUE (attempt_id, position),
  UNIQUE (attempt_id, source_question_id)
);

CREATE TABLE quiz_attempt_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_question_id uuid NOT NULL REFERENCES quiz_attempt_questions(id) ON DELETE CASCADE,
  source_option_id uuid REFERENCES quiz_options(id) ON DELETE SET NULL,
  position integer NOT NULL CHECK (position BETWEEN 0 AND 5),
  body text NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  UNIQUE (attempt_question_id, position),
  UNIQUE (id, attempt_question_id)
);

CREATE TABLE quiz_attempt_responses (
  attempt_question_id uuid PRIMARY KEY REFERENCES quiz_attempt_questions(id) ON DELETE CASCADE,
  boolean_answer boolean,
  text_answer text CHECK (text_answer IS NULL OR char_length(text_answer) <= 4000),
  marked_for_review boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE quiz_response_choices (
  attempt_question_id uuid NOT NULL REFERENCES quiz_attempt_responses(attempt_question_id) ON DELETE CASCADE,
  attempt_option_id uuid NOT NULL,
  PRIMARY KEY (attempt_question_id, attempt_option_id),
  FOREIGN KEY (attempt_option_id, attempt_question_id)
    REFERENCES quiz_attempt_options (id, attempt_question_id) ON DELETE CASCADE
);

CREATE TABLE quiz_question_scores (
  attempt_question_id uuid PRIMARY KEY REFERENCES quiz_attempt_questions(id) ON DELETE CASCADE,
  points numeric(6,2) NOT NULL CHECK (points >= 0),
  graded_by uuid REFERENCES teachers(id) ON DELETE SET NULL,
  graded_at timestamptz
);

CREATE TABLE quiz_scratchpads (
  attempt_question_id uuid PRIMARY KEY REFERENCES quiz_attempt_questions(id) ON DELETE CASCADE,
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 20000),
  strokes jsonb NOT NULL DEFAULT '[]'::jsonb,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (octet_length(strokes::text) <= 100000)
);

-- ---------------------------------------------------------------------------
-- Attendance
-- ---------------------------------------------------------------------------

CREATE TABLE attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE RESTRICT,
  attendance_date date NOT NULL,
  source text NOT NULL CHECK (source IN ('manual', 'meeting', 'zoom')),
  meeting_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, attendance_date)
);
CREATE INDEX attendance_records_section_idx ON attendance_records (section_id, attendance_date);

CREATE TABLE attendance_entries (
  record_id uuid NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  present boolean NOT NULL,
  PRIMARY KEY (record_id, student_id)
);

-- ---------------------------------------------------------------------------
-- Meetings
-- Invited people are snapshotted. Later enrollment changes do not add them.
-- Only meetings with auto_attendance write an attendance record.
-- ---------------------------------------------------------------------------

CREATE TABLE meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  meeting_date date NOT NULL,
  starts_at time NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 15 AND 240),
  section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
  lesson_id uuid REFERENCES lessons(id) ON DELETE SET NULL,
  organizer_account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  organizer_role text NOT NULL CHECK (organizer_role IN ('admin', 'teacher')),
  status text NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Live', 'Completed', 'Cancelled')),
  auto_attendance boolean NOT NULL DEFAULT false,
  audience_label text,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT auto_attendance OR (section_id IS NOT NULL AND lesson_id IS NOT NULL))
);
CREATE INDEX meetings_organizer_idx ON meetings (organizer_account_id, status);
CREATE INDEX meetings_section_idx ON meetings (section_id, meeting_date);

CREATE TABLE meeting_courses (
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  PRIMARY KEY (meeting_id, course_id)
);

CREATE TABLE meeting_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES teachers(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((teacher_id IS NOT NULL) <> (student_id IS NOT NULL))
);
CREATE UNIQUE INDEX meeting_invitations_teacher_idx ON meeting_invitations (meeting_id, teacher_id) WHERE teacher_id IS NOT NULL;
CREATE UNIQUE INDEX meeting_invitations_student_idx ON meeting_invitations (meeting_id, student_id) WHERE student_id IS NOT NULL;
CREATE INDEX meeting_invitations_student_lookup_idx ON meeting_invitations (student_id);
CREATE INDEX meeting_invitations_teacher_lookup_idx ON meeting_invitations (teacher_id);

CREATE TABLE meeting_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('pending', 'admitted')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  admitted_at timestamptz,
  UNIQUE (meeting_id, teacher_id)
);

CREATE TABLE meeting_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  role text NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
  display_name text NOT NULL,
  UNIQUE (meeting_id, account_id)
);

CREATE TABLE meeting_presence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES meeting_participants(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  CHECK (left_at IS NULL OR left_at >= joined_at)
);
CREATE INDEX meeting_presence_participant_idx ON meeting_presence (participant_id, joined_at);

ALTER TABLE attendance_records
  ADD CONSTRAINT attendance_records_meeting_fk
  FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------------
-- Messages and announcements
-- ---------------------------------------------------------------------------

CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_type text NOT NULL CHECK (thread_type IN ('student', 'admin', 'admin-student')),
  teacher_id uuid REFERENCES teachers(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  sender text NOT NULL CHECK (sender IN ('admin', 'teacher', 'student')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  read_by_recipient boolean NOT NULL DEFAULT false,
  meeting_id uuid REFERENCES meetings(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (thread_type = 'student' AND teacher_id IS NOT NULL AND student_id IS NOT NULL AND sender IN ('teacher', 'student')) OR
    (thread_type = 'admin' AND teacher_id IS NOT NULL AND student_id IS NULL AND sender IN ('admin', 'teacher')) OR
    (thread_type = 'admin-student' AND teacher_id IS NULL AND student_id IS NOT NULL AND sender IN ('admin', 'student'))
  )
);
CREATE INDEX messages_student_thread_idx ON messages (thread_type, teacher_id, student_id, created_at);
CREATE INDEX messages_admin_student_idx ON messages (thread_type, student_id, created_at);

CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  audience_type text NOT NULL CHECK (audience_type IN ('all', 'teachers', 'batch')),
  batch_id uuid REFERENCES batches(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  recipient_count integer CHECK (recipient_count IS NULL OR recipient_count >= 0),
  created_by uuid REFERENCES accounts(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((audience_type = 'batch') = (batch_id IS NOT NULL))
);
CREATE INDEX announcements_created_idx ON announcements (created_at DESC);

CREATE TABLE teacher_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX teacher_announcements_section_idx ON teacher_announcements (section_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Admissions and finance
-- ---------------------------------------------------------------------------

CREATE TABLE demo_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  email text NOT NULL,
  phone text,
  track text,
  experience text,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Contacted', 'Rejected', 'Enrolled')),
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  registered_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX demo_registrations_email_idx ON demo_registrations (lower(email));
CREATE INDEX demo_registrations_status_idx ON demo_registrations (status, registered_on);

CREATE TABLE demo_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  session_date date NOT NULL,
  starts_at time NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1),
  registered_count integer NOT NULL DEFAULT 0 CHECK (registered_count >= 0),
  teacher_id uuid REFERENCES teachers(id) ON DELETE SET NULL,
  room text CHECK (room IS NULL OR char_length(room) <= 120),
  meeting_url text CHECK (meeting_url IS NULL OR meeting_url ~* '^https?://'),
  track text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (registered_count <= capacity)
);

CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  direction text NOT NULL CHECK (direction IN ('receivable', 'payable')),
  student_id uuid REFERENCES students(id) ON DELETE RESTRICT,
  teacher_id uuid REFERENCES teachers(id) ON DELETE RESTRICT,
  counterparty_name text NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 200),
  amount numeric(12,2) NOT NULL CHECK (amount > 0 AND amount < 10000000),
  status text NOT NULL CHECK (status IN ('Pending', 'Paid', 'Refunded', 'Processed')),
  method text,
  issued_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((student_id IS NOT NULL) <> (teacher_id IS NOT NULL)),
  CHECK (
    (direction = 'receivable' AND student_id IS NOT NULL AND status IN ('Pending', 'Paid', 'Refunded')) OR
    (direction = 'payable' AND teacher_id IS NOT NULL AND status IN ('Pending', 'Processed'))
  )
);
CREATE INDEX invoices_student_idx ON invoices (student_id, issued_on DESC);
CREATE INDEX invoices_teacher_idx ON invoices (teacher_id, issued_on DESC);

-- ---------------------------------------------------------------------------
-- Institution settings and audit
-- API keys stay in the host environment. Only the webhook URL is stored.
-- ---------------------------------------------------------------------------

CREATE TABLE institution_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  demo_registration_open boolean NOT NULL DEFAULT true,
  welcome_email boolean NOT NULL DEFAULT true,
  enforce_seat_capacity boolean NOT NULL DEFAULT true,
  default_capacity integer NOT NULL DEFAULT 30 CHECK (default_capacity BETWEEN 1 AND 100000),
  email_on_registration boolean NOT NULL DEFAULT true,
  email_on_payment boolean NOT NULL DEFAULT false,
  remind_fees boolean NOT NULL DEFAULT false,
  remind_sessions boolean NOT NULL DEFAULT false,
  remind_homework boolean NOT NULL DEFAULT false,
  certificates_enabled boolean NOT NULL DEFAULT false,
  stripe_enabled boolean NOT NULL DEFAULT false,
  zoom_enabled boolean NOT NULL DEFAULT false,
  smtp_enabled boolean NOT NULL DEFAULT false,
  webhook_url text CHECK (webhook_url IS NULL OR webhook_url ~* '^https?://'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO institution_settings (id) VALUES (1);

CREATE TABLE registration_form_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position integer NOT NULL UNIQUE CHECK (position >= 0),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  mode text NOT NULL CHECK (mode IN ('Required', 'Optional', 'Hidden')),
  removable boolean NOT NULL DEFAULT true
);

CREATE TABLE activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  action text NOT NULL,
  detail jsonb
);
CREATE INDEX activity_log_occurred_idx ON activity_log (occurred_at DESC);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  table_name text;
  tables text[] := ARRAY[
    'accounts', 'teachers', 'students', 'batches', 'courses', 'sections', 'lessons',
    'class_sessions', 'assignments', 'submissions', 'quizzes', 'quiz_questions',
    'quiz_attempts', 'attendance_records', 'meetings', 'demo_registrations',
    'demo_sessions', 'invoices', 'institution_settings'
  ];
BEGIN
  FOREACH table_name IN ARRAY tables
  LOOP
    EXECUTE format(
      'CREATE TRIGGER %I_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      table_name, table_name
    );
  END LOOP;
END $$;

-- Application rules this schema deliberately leaves to the API:
-- 1. A teacher can be deactivated only after their modules are reassigned.
-- 2. Seat capacity is enforced only when institution_settings.enforce_seat_capacity is true.
-- 3. An MCQ question has 2 to 6 options and exactly one is_correct. A multi question has at least one.
-- 4. Questions, options, and quiz duration lock once any quiz_attempts row exists.
-- 5. Objective scores are written once, when status becomes submitted. Short answers stay unscored until a teacher writes quiz_question_scores.
-- 6. Student queries omit correct_boolean, is_correct, model_answer, and quiz_scratchpads for anyone except the attempt owner.
-- 7. Scratch writes are rejected when the attempt is submitted or past deadline_at.
-- 8. A stale quiz_attempt_responses.revision or quiz_scratchpads.revision is ignored.
-- 9. Meeting attendance is calculated on the server from meeting_presence, and only when meetings.auto_attendance is true.
-- 10. A section delete is refused while enrollments exist. Assignment and quiz deletes are refused while submissions or attempts exist.
