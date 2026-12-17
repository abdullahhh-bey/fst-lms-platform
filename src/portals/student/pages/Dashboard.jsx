import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import { ErrorBox, PageHead, ProgressBar, Skeleton } from '../../../components/index.jsx';
import { buildEvents, loadAll } from '../data.js';
import { buildGrades, daysUntil, dueInfo, errorText, fmtDate, joinMeeting, moduleProgress, percent } from '../helpers.js';
import { Pill, SectionCard, StatTile } from '../ui.jsx';
import { useNotify } from '../notify.jsx';

function relativeDay(date) {
  const days = daysUntil(date);
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 0 ? fmtDate(date) : `In ${days} days · ${fmtDate(date)}`;
}

function Dashboard({ go, student }) {
  const notify = useNotify();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    try { setData(loadAll()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load your dashboard.')); }
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const grades = buildGrades(data.assignments, data.quizzes);
    const present = data.attendance.filter((item) => item.present).length;
    const attendance = data.attendance.length ? percent(present, data.attendance.length) : null;
    const progress = data.modules.map((module) => ({ module, ...moduleProgress(module.id, data.assignments, data.quizzes) }));
    const todo = [
      ...data.assignments.filter((item) => item.state === 'Not submitted').map((item) => ({
        key: `a-${item.id}`, title: item.title, sub: item.sectionName, info: dueInfo(item.due, item.dueTime), sort: item.due, link: ['assignment', item.id]
      })),
      ...data.quizzes.filter((item) => (item.state === 'Not attempted' || item.state === 'In progress') && item.status === 'Active').map((item) => ({
        key: `q-${item.id}`, title: item.title, sub: item.sectionName,
        info: item.state === 'In progress' ? { label: 'Resume', tone: 'wn', overdue: false } : dueInfo(item.closes, '23:59'),
        sort: item.closes, link: ['quiz', item.id]
      }))
    ].sort((a, b) => a.sort.localeCompare(b.sort));
    const now = Date.now();
    const events = buildEvents(data).filter((event) => event.kind === 'class' || event.kind === 'meeting')
      .filter((event) => event.status === 'Live' || event.start + (event.mins || 60) * 60000 >= now);
    const nextEvent = events.find((event) => event.status === 'Live') || events[0] || null;
    const unfinished = progress.filter((item) => item.total > 0 && item.percent < 100);
    const nextWork = todo[0];
    const focus = (nextWork && progress.find((item) => item.module.name === nextWork.sub)) || unfinished[0] || progress[0] || null;
    return { grades, attendance, progress, todo, nextEvent, focus };
  }, [data]);

  if (!data) return error ? <><PageHead title="Dashboard unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={5} label="Loading dashboard" />;
  const firstName = (student?.name || '').split(' ')[0] || 'there';
  const { grades, attendance, progress, todo, nextEvent, focus } = view;
  const overdue = todo.filter((item) => item.info.overdue).length;

  function join(meetingId) {
    try { joinMeeting(meetingId); } catch (joinError) { notify(errorText(joinError, 'Could not join this meeting.'), 'error'); }
  }

  return <>
    <PageHead title={`Welcome back, ${firstName}`} subtitle={overdue ? `You have ${overdue} overdue item${overdue === 1 ? '' : 's'}.` : todo.length ? `You have ${todo.length} item${todo.length === 1 ? '' : 's'} to do.` : 'You are all caught up.'} />

    <div className="student-hero">
      <section className="card student-continue">
        <span className="k">Continue learning</span>
        {focus ? <>
          <h2>{focus.module.course.name}</h2>
          <p className="note">{focus.module.name} · {focus.module.teacher}</p>
          <ProgressBar value={focus.percent} label={`${focus.done} of ${focus.total} tasks done`} showValue className="student-continue-progress" />
          <div className="btns">
            <button className="p" onClick={() => go('module', { id: focus.module.id })}>{focus.percent === 100 ? 'Review module' : 'Open module'}</button>
          </div>
        </> : <p className="note">You are not enrolled in any modules yet. Contact your Admin if this looks wrong.</p>}
      </section>

      <section className="card student-next">
        <span className="k">{nextEvent?.status === 'Live' ? 'Happening now' : 'Next class or meeting'}</span>
        {nextEvent ? <>
          <h2>{nextEvent.title}</h2>
          <p className="note">{nextEvent.sub}</p>
          <p className="student-next-time"><Icon name="schedule" className="i" aria-hidden="true" />{nextEvent.status === 'Live' ? 'Live now' : `${relativeDay(nextEvent.date)} at ${nextEvent.time}`}{nextEvent.mins ? ` · ${nextEvent.mins} min` : ''}</p>
          <div className="btns">
            {nextEvent.status === 'Live' && nextEvent.meetingId
              ? <button className="p" onClick={() => join(nextEvent.meetingId)}>Join meeting</button>
              : <button onClick={() => go(nextEvent.kind === 'meeting' ? 'meetings' : 'calendar')}>{nextEvent.kind === 'meeting' ? 'View meetings' : 'Open calendar'}</button>}
          </div>
        </> : <p className="note">Nothing is scheduled.</p>}
      </section>
    </div>

    <div className="grid">
      <StatTile label="To do" value={todo.length} note={overdue ? `${overdue} overdue` : 'assignments and quizzes'} tone={overdue ? 'er' : ''} onClick={() => go('assignments')} />
      <StatTile label="Average grade" value={grades.average == null ? '—' : `${grades.average}%`} note={grades.rows.length ? `${grades.rows.length} graded item${grades.rows.length === 1 ? '' : 's'}` : 'No graded work yet'} onClick={() => go('grades')} />
      <StatTile label="Attendance" value={attendance == null ? '—' : `${attendance}%`} note={attendance == null ? 'No classes recorded' : 'of recorded classes'} tone={attendance != null && attendance < 75 ? 'er' : ''} onClick={() => go('attendance')} />
      <StatTile label="Unread messages" value={data.unread} note="from teachers or Admin" onClick={() => go('messages')} />
    </div>

    <div className="two student-mt">
      <SectionCard title="Deadlines" action={<button className="l" onClick={() => go('assignments')}>All assignments</button>}>
        {todo.slice(0, 6).map((item) => <button className="student-deadline-row" key={item.key} onClick={() => go(item.link[0], { id: item.link[1] })}>
          <div className="grow"><b>{item.title}</b><span className="note">{item.sub}</span></div>
          <Pill tone={item.info.tone}>{item.info.label}</Pill>
        </button>)}
        {!todo.length && <p className="note student-pad">Nothing due.</p>}
      </SectionCard>

      <SectionCard title="Course progress" action={<button className="l" onClick={() => go('courses')}>My courses</button>}>
        <div className="student-pad student-stack">
          {progress.map(({ module, percent: value, done, total }) => <button key={module.id} className="student-progress-row" onClick={() => go('module', { id: module.id })}>
            <ProgressBar value={value} label={`${module.course.name} · ${module.name}`} showValue />
            <span className="note">{total ? `${done} of ${total} tasks done` : 'No tasks yet'}</span>
          </button>)}
          {!progress.length && <p className="note">No modules yet.</p>}
        </div>
      </SectionCard>
    </div>

    <SectionCard title="Latest announcements" action={<button className="l" onClick={() => go('announcements')}>View all</button>} className="student-mt">
      {data.announcements.slice(0, 3).map((item) => <article className="ann student-pad-row" key={item.id}>
        <div className="meta"><b>{item.subj}</b><span className="note">{item.from}</span></div>
        <p>{item.msg}</p><span className="note">{item.audience} · {new Date(item.t).toLocaleDateString()}</span>
      </article>)}
      {!data.announcements.length && <p className="note student-pad">No announcements yet.</p>}
    </SectionCard>
  </>;
}

export default Dashboard;
