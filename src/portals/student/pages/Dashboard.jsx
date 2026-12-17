import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import { Avatar, ErrorBox, PageHead, ProgressBar, Skeleton } from '../../../components/index.jsx';
import { buildEvents, loadAll } from '../data.js';
import { buildGrades, daysUntil, dueInfo, errorText, fmtDate, isoToday, joinMeeting, moduleProgress, percent } from '../helpers.js';
import { Heatmap, Pill, SectionCard, Sparkline, StatTile } from '../ui.jsx';
import { BarChart } from '../../../components/charts.jsx';
import { useNotify } from '../notify.jsx';
import { CourseCover } from './Courses.jsx';

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

function relativeDay(date) {
  const days = daysUntil(date);
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 0 ? fmtDate(date) : `In ${days} days · ${fmtDate(date)}`;
}

function buildAttendanceHeatmap(records) {
  const grouped = new Map();
  records.forEach((record) => {
    if (!record.date) return;
    const entry = grouped.get(record.date) || { total: 0, present: 0 };
    entry.total += 1;
    if (record.present) entry.present += 1;
    grouped.set(record.date, entry);
  });
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setDate(start.getDate() - 83);
  start.setDate(start.getDate() - start.getDay());
  const days = [];
  for (const date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const entry = grouped.get(key);
    const level = !entry ? 0 : entry.present === 0 ? 1 : entry.present === entry.total ? 3 : 2;
    days.push({
      key,
      level,
      label: `${fmtDate(key, { weekday: 'long', month: 'long', day: 'numeric' })}: ${entry ? `${entry.present} of ${entry.total} classes attended` : 'No classes recorded'}`
    });
  }
  return days;
}

function buildWeeklyActivity(attendance, assignments, quizzes) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const label = date.toLocaleDateString(undefined, { weekday: 'short' });
    const classes = attendance.filter((item) => item.date === key).length;
    const submitted = assignments.filter((item) => item.state !== 'Not submitted' && item.submittedAt?.slice(0, 10) === key).length;
    const attempted = quizzes.filter((item) => item.state !== 'Not attempted' && item.at?.slice(0, 10) === key).length;
    return { label, value: classes + submitted + attempted };
  });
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
        key: `a-${item.id}`, icon: 'assignment', title: item.title, sub: item.sectionName, info: dueInfo(item.due, item.dueTime), sort: item.due, link: ['assignment', item.id]
      })),
      ...data.quizzes.filter((item) => item.state === 'Not attempted' && item.status === 'Active').map((item) => ({
        key: `q-${item.id}`, icon: 'quiz', title: item.title, sub: item.sectionName, info: dueInfo(item.closes, '23:59'), sort: item.closes, link: ['quiz', item.id]
      }))
    ].sort((a, b) => a.sort.localeCompare(b.sort));
    const now = Date.now();
    const events = buildEvents(data).filter((event) => event.kind === 'class' || event.kind === 'meeting')
      .filter((event) => event.status === 'Live' || event.start + (event.mins || 60) * 60000 >= now);
    const live = events.find((event) => event.status === 'Live');
    const nextEvent = live || events[0] || null;
    const unfinished = progress.filter((item) => item.total > 0 && item.percent < 100);
    const nextWork = todo[0];
    const focus = (nextWork && progress.find((item) => item.module.name === nextWork.sub)) || unfinished[0] || progress[0] || null;
    const todayEvents = buildEvents(data).filter((event) => event.date === isoToday());
    const upcomingClasses = events.slice(0, 4);
    const gradeTrend = grades.rows.slice().reverse().slice(-8).map((item) => percent(item.score, item.max));
    const attendanceTrend = data.attendance.slice(0, 8).reverse().map((item) => item.present ? 100 : 0);
    const todoTrend = progress.map((item) => item.total - item.done);
    const attendanceDays = buildAttendanceHeatmap(data.attendance);
    const weeklyActivity = buildWeeklyActivity(data.attendance, data.assignments, data.quizzes);
    return { grades, attendance, progress, todo, nextEvent, focus, nextWork, todayEvents, upcomingClasses, gradeTrend, attendanceTrend, todoTrend, attendanceDays, weeklyActivity };
  }, [data]);

  if (!data) return error ? <><PageHead title="Dashboard unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={5} label="Loading dashboard" />;
  const firstName = (student?.name || '').split(' ')[0] || 'there';
  const { grades, attendance, progress, todo, nextEvent, focus, nextWork, todayEvents, upcomingClasses, gradeTrend, attendanceTrend, todoTrend, attendanceDays, weeklyActivity } = view;
  const overdue = todo.filter((item) => item.info.overdue).length;

  function join(meetingId) {
    try { joinMeeting(meetingId); } catch (joinError) { notify(errorText(joinError, 'Could not join this meeting.'), 'error'); }
  }

  function openTodayEvent(event) {
    if (event.link) go(event.link[0], { id: event.link[1] });
    else if (event.kind === 'meeting') go('meetings');
    else go('calendar');
  }

  return <>
    <PageHead title={`${greeting()}, ${firstName}`} subtitle={overdue ? `You have ${overdue} overdue item${overdue === 1 ? '' : 's'}. Start with those.` : todo.length ? `You have ${todo.length} item${todo.length === 1 ? '' : 's'} to do.` : 'You are all caught up. Nice work.'} />

    <div className="student-hero">
      <section className="card student-continue">
        <span className="k">Continue learning</span>
        {focus ? <>
          <div className="student-continue-cover">
            <CourseCover name={focus.module.course.name} />
            <span>{focus.module.course.cat || 'Your learning path'}</span>
          </div>
          <div className="student-continue-heading">
            <div><h2>{focus.module.course.name}</h2><p className="note">{focus.module.name}</p></div>
            <span className="student-continue-percent">{focus.percent}<small>%</small></span>
          </div>
          <p className="student-continue-instructor"><Avatar name={focus.module.teacher} size="small" />Instructor <b>{focus.module.teacher}</b></p>
          <ProgressBar value={focus.percent} label={`${focus.done} of ${focus.total} tasks done`} showValue className="student-continue-progress" />
          <div className="btns">
            <button className="p" onClick={() => go('module', { id: focus.module.id })}><Icon name={focus.percent === 100 ? 'replay' : 'play_arrow'} className="i" aria-hidden="true" />{focus.percent === 100 ? 'Review module' : 'Open module'}</button>
            {nextWork && <button onClick={() => go(...nextWork.link.slice(0, 1), { id: nextWork.link[1] })}>Next: {nextWork.title}</button>}
          </div>
        </> : <p className="note">You are not enrolled in any modules yet. Contact your Admin if this looks wrong.</p>}
      </section>

      <section className={`card student-next${nextEvent?.status === 'Live' ? ' is-live' : ''}`}>
        <span className="k">{nextEvent?.status === 'Live' ? 'Happening now' : 'Next class or meeting'}</span>
        {nextEvent ? <>
          <h2>{nextEvent.title}</h2>
          <p className="note">{nextEvent.sub}</p>
          <p className="student-next-time"><Icon name="schedule" className="i" aria-hidden="true" />{nextEvent.status === 'Live' ? 'Live now' : `${relativeDay(nextEvent.date)} at ${nextEvent.time}`}{nextEvent.mins ? ` · ${nextEvent.mins} min` : ''}</p>
          <div className="btns">
            {nextEvent.status === 'Live' && nextEvent.meetingId
              ? <button className="p" onClick={() => join(nextEvent.meetingId)}><Icon name="video_call" className="i" aria-hidden="true" />Join meeting</button>
              : <button onClick={() => go(nextEvent.kind === 'meeting' ? 'meetings' : 'calendar')}>{nextEvent.kind === 'meeting' ? 'View meetings' : 'Open calendar'}</button>}
          </div>
        </> : <p className="note">Nothing is scheduled. New classes and meetings will show up here.</p>}
      </section>
    </div>

    <div className="grid">
      <StatTile label="To do" value={todo.length} note={overdue ? `${overdue} overdue` : 'assignments and quizzes'} icon="checklist" tone={overdue ? 'er' : ''} sparkline={todoTrend} onClick={() => go('assignments')} />
      <StatTile label="Average grade" value={grades.average == null ? '—' : `${grades.average}%`} note={grades.rows.length ? `${grades.rows.length} graded item${grades.rows.length === 1 ? '' : 's'}` : 'No graded work yet'} icon="grade" sparkline={gradeTrend} onClick={() => go('grades')} />
      <StatTile label="Attendance" value={attendance == null ? '—' : `${attendance}%`} note={attendance == null ? 'No classes recorded' : 'of recorded classes'} icon="how_to_reg" tone={attendance != null && attendance < 75 ? 'er' : ''} sparkline={attendanceTrend} onClick={() => go('attendance')} />
      <StatTile label="Unread messages" value={data.unread} note="from teachers or Admin" icon="forum" tone={data.unread ? 'wn' : ''} onClick={() => go('messages')} />
    </div>

    <SectionCard title="Today" action={<button className="l" onClick={() => go('calendar')}>Open calendar</button>} className="student-mt">
      {todayEvents.length ? <div className="student-timeline">
        {todayEvents.map((event) => <button className="student-timeline-item" type="button" key={event.id} onClick={() => openTodayEvent(event)}>
          <span className="student-timeline-time">{event.time || 'Due today'}</span>
          <span className={`student-timeline-icon is-${event.kind}`}><Icon name={event.kind === 'class' ? 'play_lesson' : event.kind === 'meeting' ? 'video_call' : event.kind === 'quiz' ? 'quiz' : 'assignment'} className="i" aria-hidden="true" /></span>
          <span className="student-timeline-copy"><b>{event.title}</b><span>{event.kind === 'class' ? 'Class' : event.kind === 'meeting' ? 'Meeting' : event.kind === 'quiz' ? 'Quiz due' : 'Assignment due'} · {event.sub}</span></span>
          <Icon name="arrow_forward" className="i student-timeline-arrow" aria-hidden="true" />
        </button>)}
      </div> : <p className="note student-pad">Nothing scheduled for today. Your next class and upcoming deadlines are shown above.</p>}
    </SectionCard>

    <div className="two student-mt">
      <SectionCard title="Upcoming classes" action={<button className="l" onClick={() => go('calendar')}>View calendar</button>}>
        {upcomingClasses.map((event) => <button className="student-upcoming-class" type="button" key={event.id} onClick={() => openTodayEvent(event)}>
          <span className="student-upcoming-date"><b>{fmtDate(event.date, { day: 'numeric' })}</b><small>{fmtDate(event.date, { month: 'short' })}</small></span>
          <span className={`student-timeline-icon is-${event.kind}`}><Icon name={event.kind === 'meeting' ? 'video_call' : 'play_lesson'} className="i" aria-hidden="true" /></span>
          <span className="student-timeline-copy"><b>{event.title}</b><span>{event.time} · {event.sub}</span></span>
          <Icon name="arrow_forward" className="i student-timeline-arrow" aria-hidden="true" />
        </button>)}
        {!upcomingClasses.length && <p className="note student-pad">No upcoming classes or meetings. New sessions will appear here.</p>}
      </SectionCard>

      <SectionCard title="Weekly learning activity">
        <div className="student-weekly-chart">
          <div className="student-weekly-summary"><strong>{weeklyActivity.reduce((sum, day) => sum + day.value, 0)}</strong><span className="note">learning activities this week</span></div>
          <BarChart items={weeklyActivity} label="Learning activities per day over the last seven days" />
          <div className="student-weekly-labels">{weeklyActivity.map((day, index) => <span key={`${day.label}-${index}`}>{day.label}</span>)}</div>
          {!weeklyActivity.some((day) => day.value > 0) && <p className="note">Your weekly activity will appear as you attend classes and complete work.</p>}
        </div>
      </SectionCard>
    </div>

    <div className="two">
      <SectionCard title="Deadlines" action={<button className="l" onClick={() => go('assignments')}>All assignments</button>}>
        {todo.slice(0, 6).map((item) => <button className="student-deadline-row" key={item.key} onClick={() => go(item.link[0], { id: item.link[1] })}>
          <Icon name={item.icon} className="i" aria-hidden="true" />
          <div className="grow"><b>{item.title}</b><span className="note">{item.sub}</span></div>
          <Pill tone={item.info.tone}>{item.info.label}</Pill>
        </button>)}
        {!todo.length && <p className="note student-pad">Nothing due. Enjoy the breathing room.</p>}
      </SectionCard>

      <SectionCard title="Course progress" action={<button className="l" onClick={() => go('courses')}>My courses</button>}>
        <div className="student-pad student-stack">
          {progress.map(({ module, percent: value, done, total }) => <button key={module.id} className="student-progress-row" onClick={() => go('module', { id: module.id })}>
            <ProgressBar value={value} label={`${module.course.name} · ${module.name}`} showValue />
            <span className="note">{module.teacher} · {total ? `${done} of ${total} tasks done` : 'No tasks yet'}{total > 0 && value === 100 && <Pill tone="ok" icon="task_alt">Complete</Pill>}</span>
          </button>)}
          {!progress.length && <p className="note">No modules yet.</p>}
        </div>
      </SectionCard>
    </div>

    <div className="two student-mt">
      <SectionCard title="Grade trend" action={<button className="l" onClick={() => go('grades')}>View grades</button>}>
        {gradeTrend.length > 1 ? <div className="student-trend">
          <div><span className="k">Recent graded work</span><strong>{grades.average}%</strong><span className="note">{gradeTrend.length} latest scores</span></div>
          <Sparkline values={gradeTrend} label="Recent grades trend" />
        </div> : <p className="note student-pad">{gradeTrend.length ? 'One grade is recorded so far. More scores will build your trend.' : 'Your grade trend will appear when work has been graded.'}</p>}
      </SectionCard>
      <SectionCard title="Attendance activity" action={<button className="l" onClick={() => go('attendance')}>View attendance</button>}>
        <div className="student-heatmap-wrap student-pad">
          <div className="student-heatmap-weekdays" aria-hidden="true">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
          <Heatmap cells={attendanceDays.map((day) => ({ date: day.key, level: day.level, label: day.label }))} label="Attendance by day over the last 12 weeks" />
          <div className="student-heatmap-legend"><span>Less</span><i data-level="0" /><i data-level="1" /><i data-level="2" /><i data-level="3" /><span>More</span></div>
        </div>
      </SectionCard>
    </div>

    <SectionCard title="Latest announcements" action={<button className="l" onClick={() => go('announcements')}>View all</button>} className="student-mt">
      {data.announcements.slice(0, 3).map((item) => <article className="ann student-pad-row" key={item.id}>
        <div className="meta"><Avatar name={item.from} size="small" /><b>{item.subj}</b><Pill>{item.from}</Pill></div>
        <p>{item.msg}</p><span className="note">{item.audience} · {new Date(item.t).toLocaleDateString()}</span>
      </article>)}
      {!data.announcements.length && <p className="note student-pad">No announcements yet.</p>}
    </SectionCard>
  </>;
}

export default Dashboard;
