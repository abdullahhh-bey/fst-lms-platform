import LMS from '../../lib/lms.js';

export const errorText = (error, fallback) => error?.fields
  ? Object.values(error.fields).join(' ')
  : error?.message || fallback;

export const isoToday = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const dayStart = (iso) => {
  const [year, month, day] = String(iso).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1).getTime();
};

export const daysUntil = (iso) => Math.round((dayStart(iso) - dayStart(isoToday())) / 864e5);

export const fmtDate = (iso, options = { weekday: 'short', day: 'numeric', month: 'short' }) => {
  if (!iso) return '';
  return new Date(dayStart(iso)).toLocaleDateString(undefined, options);
};

export const fmtSize = (bytes) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.ceil(bytes / 1024))} KB`;

/** Deadline badge: Overdue / Due today / Due tomorrow / Due in N days. */
export function dueInfo(date, time = '23:59') {
  if (!date) return { label: 'No due date', tone: '', days: null, overdue: false };
  const days = daysUntil(date);
  const overdue = new Date(`${date}T${time || '23:59'}`).getTime() < Date.now();
  if (overdue) return { label: days === 0 ? 'Overdue (today)' : `Overdue by ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'}`, tone: 'er', days, overdue: true };
  if (days === 0) return { label: 'Due today', tone: 'wn', days, overdue: false };
  if (days === 1) return { label: 'Due tomorrow', tone: 'wn', days, overdue: false };
  return { label: `Due in ${days} days`, tone: days <= 3 ? 'wn' : '', days, overdue: false };
}

export const assignmentStatus = (item) => {
  if (item.state === 'Graded') return { label: 'Graded', tone: 'ok' };
  if (item.state === 'Late') return { label: 'Submitted late', tone: 'wn' };
  if (item.state === 'Submitted') return { label: 'Submitted', tone: 'ok' };
  return dueInfo(item.due, item.dueTime).overdue ? { label: 'Overdue', tone: 'er' } : { label: 'To do', tone: '' };
};

export const quizStatus = (item) => {
  if (item.state === 'In progress') return { label: 'In progress', tone: 'wn' };
  if (item.state === 'Not attempted') return item.status === 'Active' ? { label: 'To do', tone: '' } : { label: item.status === 'Closed' ? 'Missed' : item.status, tone: item.status === 'Closed' ? 'er' : 'wn' };
  if (item.state === 'Pending review') return { label: 'Pending review', tone: 'wn' };
  return { label: 'Completed', tone: 'ok' };
};

export const percent = (value, max) => max > 0 ? Math.round((value / max) * 100) : 0;

/** Per-module progress from assignments (submitted) and quizzes (attempted). */
export function moduleProgress(moduleId, assignments, quizzes) {
  const a = assignments.filter((item) => item.section === moduleId);
  const q = quizzes.filter((item) => item.section === moduleId);
  const total = a.length + q.length;
  const done = a.filter((item) => item.state !== 'Not submitted').length + q.filter((item) => item.state !== 'Not attempted' && item.state !== 'In progress').length;
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
}

/** All marks in one list, plus a points-weighted average. */
export function buildGrades(assignments, quizzes) {
  const rows = [
    ...assignments.filter((item) => item.state === 'Graded' && item.score != null).map((item) => ({
      id: `a-${item.id}`, kind: 'Assignment', title: item.title, module: item.sectionName, score: item.score, max: item.pts,
      feedback: item.feedback, at: item.submittedAt, link: ['assignment', item.id]
    })),
    ...quizzes.filter((item) => item.score != null && item.state !== 'Pending review' && item.state !== 'Not attempted').map((item) => ({
      id: `q-${item.id}`, kind: 'Quiz', title: item.title, module: item.sectionName, score: item.score, max: item.marks,
      feedback: '', at: item.at, link: ['quiz', item.id]
    }))
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const score = rows.reduce((sum, row) => sum + row.score, 0);
  const max = rows.reduce((sum, row) => sum + row.max, 0);
  return { rows, average: max ? Math.round((score / max) * 100) : null };
}

export const letter = (pct) => pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 70 ? 'C' : pct >= 60 ? 'D' : 'F';

/** Storage scoped to the signed-in student so drafts never leak between accounts. */
const scoped = (key) => `fs.student.${LMS.session()?.ref || 'anon'}.${key}`;
export const store = {
  get(key, fallback = null) {
    try { const raw = localStorage.getItem(scoped(key)); return raw == null ? fallback : JSON.parse(raw); }
    catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(scoped(key), JSON.stringify(value)); } catch { /* storage unavailable */ } },
  remove(key) { try { localStorage.removeItem(scoped(key)); } catch { /* storage unavailable */ } }
};

export const ALLOWED_FILES = 'PDF, DOC(X), PPT(X), XLS(X), TXT, ZIP, PNG, JPG, IPYNB';
export const FILE_PATTERN = /\.(pdf|pptx?|docx?|xlsx?|txt|zip|png|jpe?g|ipynb)$/i;
export const MAX_FILE = 1048576;

export function joinMeeting(id) {
  LMS.studentJoinMeeting(id);
  window.location.href = `/meeting?meeting=${encodeURIComponent(id)}&role=student`;
}
