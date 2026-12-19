import { React, useEffect, useState, Icon, PageHead, Skeleton, errorText, today } from './shared.jsx';
import { teacherApi } from '../../../lib/teacherApi.js';

function Dashboard({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    Promise.all([teacherApi.dashboard(), teacherApi.meetings(), teacherApi.assignments(), teacherApi.quizzes()])
      .then(([dashboard, meetings, assignments, quizzes]) => {
        if (!live) return;
        setData({
          ...dashboard,
          meetings,
          assignmentQueue: assignments.filter((item) => item.toGrade > 0),
          quizQueue: quizzes.filter((item) => item.pending > 0)
        });
      })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load your dashboard.')); });
    return () => { live = false; };
  }, []);
  if (!data) return error ? <><PageHead title="Dashboard unavailable" subtitle={error} /><div className="alert" role="alert">{error}</div></> : <Skeleton lines={5} label="Loading teacher dashboard" />;
  const { kpis } = data;
  const firstName = data.teacher.name.replace(/^(Dr|Prof)\.?\s/, '').split(' ')[0];
  const todayMeetings = data.meetings.filter((meeting) => meeting.date === today() && meeting.status !== 'Ended' && meeting.status !== 'Cancelled' && meeting.status !== 'Completed');
  const reviewQueue = [
    ...data.assignmentQueue.map((item) => ({ id: item.id, kind: 'assignment', title: item.title, module: item.sectionName, count: item.toGrade })),
    ...data.quizQueue.map((item) => ({ id: item.id, kind: 'quiz', title: item.title, module: item.sectionName, count: item.pending }))
  ].slice(0, 6);
  return (
    <>
      <PageHead title={`Welcome back, ${firstName}`} subtitle="Your modules, deadlines and announcements in one place." action={<button className="p" onClick={() => go('announcements')}>Post announcement</button>} />
      <section className="card teacher-today">
        <div className="ch"><h2>Today’s classes</h2><button className="l" onClick={() => go('meetings')}>View meetings</button></div>
        {todayMeetings.map((meeting) => <button className="teacher-today-row" type="button" key={meeting.id} onClick={() => go('meetings')}>
          <span className="teacher-today-time">{meeting.time}</span>
          <span className="teacher-today-copy"><b>{meeting.title}</b><small>{meeting.audienceLabel || meeting.moduleName || 'Meeting'} · {meeting.mins} min</small></span>
          <span className={`pill ${meeting.status === 'Live' ? 'ok' : ''}`}>{meeting.status}</span>
        </button>)}
        {!todayMeetings.length && <p className="note teacher-panel-note">No classes or meetings are scheduled for today.</p>}
      </section>
      {!kpis.sections && <div className="alert"><Icon name="info" className="i" />No modules assigned yet. Ask an admin to assign one; it will appear here.</div>}
      {data.unreadQueries > 0 && <div className="alert"><Icon name="forum" className="i" />{data.unreadQueries} unread student messages. <button className="l" onClick={() => go('messages')}>Open Messages</button></div>}
      <div className="grid k5 teacher-kpis">
        {[
          ['Assigned courses', kpis.courses, 'across your batches', 'menu_book'],
          ['Assigned modules', kpis.sections, 'you teach', 'view_agenda'],
          ['Enrolled students', kpis.students, 'unique across modules', 'groups'],
          ['Upcoming assignments', kpis.upcomingAssignments, 'published and not yet due', 'assignment'],
          ['Active quizzes', kpis.activeQuizzes, 'open right now', 'quiz']
        ].map(([label, value, note]) => <section className="card" key={label}>
          <div className="k">{label}</div>
          <div className="big">{value}</div>
          <div className="note">{note}</div>
        </section>)}
      </div>
      <section className="card teacher-review-queue">
        <div className="ch"><h2>Needs grading</h2><span className="note">{data.toReview} to review</span></div>
        {reviewQueue.map((item) => <button className="teacher-review-row" key={`${item.kind}-${item.id}`} onClick={() => go(item.kind, { id: item.id })}>
          <span className="teacher-review-copy"><b>{item.title}</b><small>{item.kind === 'quiz' ? 'Quiz' : 'Assignment'} · {item.module}</small></span>
          <span className="pill wn">{item.count} to review</span>
        </button>)}
        {!reviewQueue.length && <p className="note teacher-panel-note">You’re all caught up.</p>}
      </section>
      <div className="two">
        <section className="card">
          <div className="ch"><h2>My modules</h2><button className="l" onClick={() => go('modules')}>View all</button></div>
          {data.courses.flatMap((course) => course.sections.map((section) => (
            <button className="srow react-row" key={section.id} onClick={() => go('module', { module: section.id })}>
              <span><b>{section.name}</b><span className="note">{course.name} · {section.students} students</span></span>
            </button>
          )))}
          {!kpis.sections && <p className="note">No assigned modules to show.</p>}
        </section>
        <section className="card">
          <div className="ch"><h2>Upcoming deadlines</h2><span className="note">Next 14 days</span></div>
          {data.deadlines.length ? data.deadlines.map((deadline) => <div className="dl-row" key={`${deadline.kind}-${deadline.id}`}><div className="grow"><b>{deadline.title}</b><span className="note">{deadline.sectionName} · {deadline.date}</span></div><span className="pill wn">{deadline.kind}</span></div>) : <p className="note">No deadlines in the next 14 days.</p>}
        </section>
      </div>
    </>
  );
}

export { Dashboard };
