import { React, useEffect, useState, Icon, LMS, toggleTheme, Avatar, Breadcrumbs, ConfirmDialog, CountUp, Empty, FormField, Modal, PageHead, SearchInput, Skeleton, Tabs, BrandPanel, CommandPalette, PortalMenus, errorText, pageNames, routes, navRoutes, today, esc } from './shared.jsx';

function Dashboard({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    try {
      setData({
        ...LMS.dashboard(),
        meetings: LMS.meetings(),
        assignmentQueue: LMS.myAssignments().filter((item) => item.toGrade > 0),
        quizQueue: LMS.myQuizzes().filter((item) => item.pending > 0)
      });
    } catch (loadError) {
      setError(errorText(loadError, 'Could not load your dashboard.'));
    }
  }, []);
  if (!data) return error ? <><PageHead title="Dashboard unavailable" subtitle={error} /><div className="alert" role="alert">{error}</div></> : <Skeleton lines={5} label="Loading teacher dashboard" />;
  const { kpis } = data;
  const firstName = data.teacher.name.replace(/^(Dr|Prof)\.?\s/, '').split(' ')[0];
  const todayMeetings = data.meetings.filter((meeting) => meeting.date === today() && meeting.status !== 'Ended' && meeting.status !== 'Cancelled');
  const reviewQueue = [
    ...data.assignmentQueue.map((item) => ({ id: item.id, kind: 'assignment', title: item.title, module: item.sectionName, count: item.toGrade })),
    ...data.quizQueue.map((item) => ({ id: item.id, kind: 'quiz', title: item.title, module: item.sectionName, count: item.pending }))
  ].slice(0, 6);
  const coursePerformance = data.courses.map((course) => {
    const sectionIds = new Set(course.sections.map((section) => section.id));
    const assignments = data.upcomingAssignments.filter((item) => sectionIds.has(item.section));
    const submitted = assignments.reduce((total, item) => total + item.submitted, 0);
    const enrolled = assignments.reduce((total, item) => total + item.enrolled, 0);
    return {
      ...course,
      assignments: assignments.length,
      submitted,
      enrolled,
      rate: enrolled ? Math.round((submitted / enrolled) * 100) : 0
    };
  });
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
        {!todayMeetings.length && <div className="teacher-schedule-empty"><Icon name="event_available" className="i" aria-hidden="true" /><div><b>Your day is clear</b><p className="note">No classes or meetings are scheduled for today.</p></div><button onClick={() => go('meetings')}>Schedule a class</button></div>}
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
        ].map(([label, value, note, icon]) => <section className="card teacher-kpi" key={label}>
          <div className="k">{label}<Icon name={icon} className="i" aria-hidden="true" /></div>
          <div className="big"><CountUp value={value} /></div>
          <div className="note">{note}</div>
        </section>)}
      </div>
      <section className="card teacher-review-queue">
        <div className="ch"><div><span className="teacher-review-eyebrow"><Icon name="rate_review" className="i" aria-hidden="true" /> Review queue</span><h2>Needs grading</h2><span className="note">Student work waiting for your feedback</span></div><span className={`teacher-review-total${data.toReview ? ' has-items' : ''}`}>{data.toReview}<small>to review</small></span></div>
        {reviewQueue.map((item) => <button className="teacher-review-row" key={`${item.kind}-${item.id}`} onClick={() => go(item.kind, { id: item.id })}>
          <span className="teacher-review-icon"><Icon name={item.kind === 'quiz' ? 'quiz' : 'assignment'} className="i" aria-hidden="true" /></span>
          <span className="teacher-review-copy"><b>{item.title}</b><small>{item.module}</small></span>
          <span className="pill wn">{item.count} to review</span>
          <Icon name="arrow_forward" className="i" aria-hidden="true" />
        </button>)}
        {!reviewQueue.length && <p className="note teacher-panel-note">You’re all caught up. New submissions will appear here.</p>}
      </section>
      <section className="card teacher-quick-actions">
        <div className="ch"><div><h2>Quick actions</h2><span className="note">Get to your most-used teaching tools</span></div></div>
        <div className="teacher-quick-action-grid">
          {[
            ['modules', 'menu_book', 'Manage modules', 'Your courses and class materials'],
            ['attendance', 'how_to_reg', 'Take attendance', 'Record a class roll call'],
            ['meetings', 'video_call', 'Schedule a meeting', 'Plan a live class or meeting'],
            ['announcements', 'campaign', 'Post announcement', 'Share an update with students']
          ].map(([page, icon, title, note]) => <button type="button" className="teacher-quick-action" key={page} onClick={() => go(page)}>
            <span className="teacher-quick-action-icon"><Icon name={icon} className="i" aria-hidden="true" /></span>
            <span><b>{title}</b><small>{note}</small></span>
            <Icon name="arrow_forward" className="i" aria-hidden="true" />
          </button>)}
        </div>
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
          {data.deadlines.length ? data.deadlines.map((deadline) => <div className="dl-row" key={`${deadline.kind}-${deadline.id}`}><Icon name={deadline.kind === 'quiz' ? 'quiz' : 'assignment'} className="i" /><div className="grow"><b>{deadline.title}</b><span className="note">{deadline.sectionName} · {deadline.date}</span></div><span className="pill wn">{deadline.kind}</span></div>) : <p className="note">No deadlines in the next 14 days.</p>}
        </section>
      </div>
      <div className="two">
        <section className="card"><h2>Upcoming assignments</h2>{data.upcomingAssignments.map((item) => <div className="dl-row" key={item.id}><div className="grow"><b>{item.title}</b><span className="note">{item.sectionName} · Due {item.due}</span></div><span className="mono">{item.submitted}/{item.enrolled}</span></div>)}{!data.upcomingAssignments.length && <p className="note">No published assignments due.</p>}</section>
        <section className="card"><h2>Active quizzes</h2>{data.activeQuizzes.map((item) => <div className="dl-row" key={item.id}><div className="grow"><b>{item.title}</b><span className="note">{item.sectionName} · {item.qn} questions</span></div><span className="note">Closes {item.closes}</span></div>)}{!data.activeQuizzes.length && <p className="note">No quizzes open right now.</p>}</section>
      </div>
      <section className="card teacher-submission-rates">
        <div className="ch"><h2>Submission rate</h2><span className="note">Upcoming assignments</span></div>
        {data.upcomingAssignments.slice(0, 5).map((item) => {
          const rate = item.enrolled ? Math.round((item.submitted / item.enrolled) * 100) : 0;
          return <div className="teacher-submission-row" key={item.id}>
            <span className="teacher-submission-copy"><b>{item.title}</b><small>{item.sectionName} · {item.submitted} of {item.enrolled} submitted</small></span>
            <div className="teacher-submission-bar" role="img" aria-label={`${item.title}: ${rate}% submitted`}><span style={{ width: `${rate}%` }} /></div>
            <b className="teacher-submission-value">{rate}%</b>
          </div>;
        })}
        {!data.upcomingAssignments.length && <p className="note teacher-panel-note">No published assignments are due soon.</p>}
      </section>
      <section className="card teacher-performance">
        <div className="ch"><div><h2>Course performance</h2><span className="note">Submission progress across upcoming assignments</span></div><Icon name="insights" className="i" aria-hidden="true" /></div>
        {coursePerformance.map((course) => <div className="teacher-performance-row" key={course.id}>
          <div className="teacher-performance-copy"><b>{course.name}</b><small>{course.sections.length} module{course.sections.length === 1 ? '' : 's'} · {course.assignments ? `${course.assignments} upcoming assignment${course.assignments === 1 ? '' : 's'}` : 'No upcoming assignments'}</small></div>
          <div className="teacher-submission-bar" role="img" aria-label={`${course.name}: ${course.assignments ? `${course.rate}% submitted` : 'no upcoming assignments'}`}><span style={{ width: `${course.rate}%` }} /></div>
          <b className="teacher-submission-value">{course.assignments ? `${course.rate}%` : '—'}</b>
          {course.assignments > 0 && <small className="teacher-performance-detail">{course.submitted} of {course.enrolled} submissions received</small>}
        </div>)}
        {!coursePerformance.length && <p className="note teacher-panel-note">Course analytics will appear when modules are assigned.</p>}
      </section>
    </>
  );
}

export { Dashboard };
