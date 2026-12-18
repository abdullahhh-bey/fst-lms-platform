import LMS from '../../lib/lms.js';

/** Loads everything the student portal needs in one pass. Throws the first API error. */
export function loadAll() {
  const modules = LMS.studentModules();
  return {
    modules,
    assignments: LMS.studentAssignments(),
    quizzes: LMS.studentQuizzes(),
    meetings: LMS.studentMeetings(),
    attendance: LMS.studentAttendance(),
    announcements: LMS.studentAnnouncements(),
    unread: LMS.studentDashboard().unreadMessages
  };
}

const at = (date, time = '00:00') => new Date(`${date}T${time}`).getTime();

/** Everything with a date: classes, meetings and deadlines, as calendar events. */
export function buildEvents({ modules, assignments, quizzes, meetings }) {
  const events = [];
  modules.forEach((module) => module.sessions.forEach((session) => events.push({
    id: `s-${session.id}`, kind: 'class', title: session.title, sub: `${module.course.name} · ${module.name}`,
    date: session.date, time: session.time, mins: session.mins, start: at(session.date, session.time)
  })));
  meetings.filter((item) => item.status !== 'Ended' && item.status !== 'Cancelled').forEach((meeting) => events.push({
    id: `m-${meeting.id}`, kind: 'meeting', title: meeting.title, sub: meeting.audienceLabel || meeting.moduleName || meeting.withName || 'Meeting',
    date: meeting.date, time: meeting.time, mins: meeting.mins, start: at(meeting.date, meeting.time), status: meeting.status, meetingId: meeting.id
  }));
  assignments.filter((item) => item.state === 'Not submitted').forEach((item) => events.push({
    id: `a-${item.id}`, kind: 'assignment', title: item.title, sub: item.sectionName, date: item.due, time: item.dueTime,
    start: at(item.due, item.dueTime), link: ['assignment', item.id]
  }));
  quizzes.filter((item) => (item.state === 'Not attempted' || item.state === 'In progress') && item.status !== 'Closed').forEach((item) => events.push({
    id: `q-${item.id}`, kind: 'quiz', title: item.title, sub: item.sectionName, date: item.closes, time: '',
    start: at(item.closes, '23:59'), link: ['quiz', item.id]
  }));
  return events.filter((event) => event.date).sort((a, b) => a.start - b.start);
}
