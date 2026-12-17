import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import { Avatar, Breadcrumbs, Empty, ErrorBox, PageHead, ProgressBar, SearchInput, Skeleton } from '../../../components/index.jsx';
import { loadAll } from '../data.js';
import { assignmentStatus, errorText, fmtDate, fmtSize, isoToday, moduleProgress, quizStatus } from '../helpers.js';
import { Pill, SectionCard } from '../ui.jsx';

function courseSeed(name) {
  let hash = 2166136261;
  for (const character of name) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function CourseCover({ name, className = '' }) {
  const seed = courseSeed(name);
  const pattern = seed % 3;
  const accentX = 540 + (seed % 180);
  const accentY = 30 + ((seed >>> 8) % 120);
  const gradientId = `student-course-cover-${seed}`;
  return <div className={`student-course-cover${className ? ` ${className}` : ''}`} aria-hidden="true">
    <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--ac)" stopOpacity=".16" />
          <stop offset="1" stopColor="var(--hi)" />
        </linearGradient>
      </defs>
      <rect width="800" height="180" fill={`url(#${gradientId})`} />
      {pattern === 0 && <g fill="currentColor">
        {Array.from({ length: 32 }, (_, index) => <circle
          key={index}
          cx={20 + ((index * 97 + seed % 800) % 760)}
          cy={12 + ((index * 43 + (seed >>> 7) % 180) % 156)}
          r={index % 5 === 0 ? 2.4 : 1.4}
          opacity={index % 3 === 0 ? '.42' : '.18'}
        />)}
      </g>}
      {pattern === 1 && <g stroke="currentColor" strokeWidth="1" opacity=".34">
        {Array.from({ length: 14 }, (_, index) => {
          const x = (seed % 120) - 100 + index * 72;
          return <path key={index} d={`M${x} 180L${x + 170} 0`} />;
        })}
      </g>}
      {pattern === 2 && <g fill="none" stroke="currentColor" strokeWidth="1" opacity=".34">
        {Array.from({ length: 7 }, (_, index) => {
          const offset = (seed % 60) + index * 18;
          return <path key={index} d={`M-30 ${offset + 70}C130 ${offset - 30} 220 ${offset + 150} 385 ${offset + 50}S630 ${offset - 45} 850 ${offset + 65}`} />;
        })}
      </g>}
      <path d={`M${accentX - 100} 180L${accentX} ${accentY}L${accentX + 100} 180`} fill="none" stroke="var(--ac)" strokeWidth="2" opacity=".72" />
      <circle cx={accentX} cy={accentY} r="4" fill="var(--ac)" />
      <circle cx="760" cy="12" r="95" fill="none" stroke="var(--ac)" strokeWidth="1" opacity=".14" />
      <circle cx="760" cy="12" r="68" fill="none" stroke="var(--ac)" strokeWidth="1" opacity=".2" />
    </svg>
  </div>;
}

export function Courses({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    try { setData(loadAll()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load your courses.')); }
  }, []);

  const courses = useMemo(() => {
    if (!data) return [];
    const query = search.trim().toLowerCase();
    const today = isoToday();
    const grouped = new Map();
    data.modules.forEach((module) => {
      const id = courseKey(module);
      if (!grouped.has(id)) grouped.set(id, { id, name: module.course.name || 'Course unavailable', cat: module.course.cat, modules: [] });
      grouped.get(id).modules.push({
        module,
        progress: moduleProgress(module.id, data.assignments, data.quizzes)
      });
    });
    return [...grouped.values()]
      .filter((course) => (!query || `${course.name} ${course.modules.map(({ module }) => `${module.name} ${module.teacher}`).join(' ')}`.toLowerCase().includes(query))
        && (!category || course.cat === category))
      .map((course) => {
        const progress = course.modules.reduce((total, item) => ({
          done: total.done + item.progress.done,
          total: total.total + item.progress.total
        }), { done: 0, total: 0 });
        const sessions = course.modules.flatMap(({ module }) => module.sessions).filter((session) => session.date >= today)
          .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
        const instructors = [...new Set(course.modules.map(({ module }) => module.teacher).filter(Boolean))];
        return {
          ...course,
          instructors,
          progress: { ...progress, percent: progress.total ? Math.round((progress.done / progress.total) * 100) : 0 },
          classCount: course.modules.reduce((count, item) => count + item.module.lessons.length, 0),
          next: sessions[0] || null
        };
      });
  }, [data, search, category]);

  if (!data) return error ? <><PageHead title="Courses unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={4} label="Loading courses" />;

  const categories = [...new Set(data.modules.map((module) => module.course.cat).filter(Boolean))].sort();
  return <>
    <PageHead title="My Courses" subtitle="Open a course to see your enrolled modules and classes." action={<div className="student-course-tools">
      {categories.length > 1 && <label className="student-course-filter">Category
        <select aria-label="Filter courses by category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>}
      <SearchInput label="Search courses" placeholder="Search course, module or teacher" value={search} onChange={setSearch} />
    </div>} />
    {courses.length ? <div className="student-course-grid">
      {courses.map((course) => <button key={course.id} type="button" className="card student-course-card" onClick={() => go('course', { id: course.id })}>
        <CourseCover name={course.name} />
        <div className="student-course-top">
          <Icon name="menu_book" className="student-module-icon i" aria-hidden="true" />
          <Pill>{course.cat || 'Course'}</Pill>
        </div>
        <div className="student-course-title"><h2>{course.name}</h2>{course.progress.total > 0 && course.progress.percent === 100 && <Pill tone="ok" icon="task_alt">Complete</Pill>}</div>
        <p className="note">{course.modules.length} enrolled module{course.modules.length === 1 ? '' : 's'}</p>
        <ProgressBar value={course.progress.percent} label={course.progress.total ? `${course.progress.done} of ${course.progress.total} tasks done` : 'No tasks yet'} showValue />
        <div className="student-course-instructors">
          {course.instructors.length ? <span className="student-course-avatars" aria-hidden="true">
            {course.instructors.map((instructor) => <Avatar key={instructor} name={instructor} size="small" />)}
          </span> : <Icon name="person_off" className="i" aria-hidden="true" />}
          <span><b>Instructor{course.instructors.length === 1 ? '' : 's'}</b> {course.instructors.join(', ') || 'Not assigned'}</span>
        </div>
        <dl className="student-course-meta">
          <div><dt><Icon name="category" className="i" aria-hidden="true" />Modules</dt><dd>{course.modules.length}</dd></div>
          <div><dt><Icon name="event" className="i" aria-hidden="true" />Next class</dt><dd>{course.next ? `${fmtDate(course.next.date)} · ${course.next.time}` : 'None scheduled'}</dd></div>
          <div><dt><Icon name="play_lesson" className="i" aria-hidden="true" />Classes</dt><dd>{course.classCount} published</dd></div>
        </dl>
      </button>)}
    </div> : <Empty icon="menu_book" title={search ? 'No courses match your search' : 'No courses yet'} description={search ? 'Try a different name, module or teacher.' : 'You are not enrolled in any courses yet. Contact your Admin if you think this is a mistake.'} />}
  </>;
}

const courseKey = (module) => module.course.id || `unlinked-${module.id}`;

export function CourseModules({ courseId, go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    try { setData(loadAll()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load this course.')); }
  }, [courseId]);

  if (error) return <><PageHead title="Course unavailable" subtitle={error} action={<button onClick={() => go('courses')}>Back to courses</button>} /><ErrorBox title="" message={error} /></>;
  if (!data) return <Skeleton lines={4} label="Loading course modules" />;

  const modules = data.modules.filter((module) => courseKey(module) === courseId);
  if (!modules.length) return <><PageHead title="Course not found" subtitle="This course is not in your enrolled list." action={<button onClick={() => go('courses')}>Back to courses</button>} /><Empty icon="search_off" title="Nothing to show" description="Go back to My Courses and choose one of your enrolled courses." /></>;

  const course = modules[0].course;
  const crumbs = <Breadcrumbs items={[
    { label: 'My Courses', href: '?page=courses', onClick: (event) => { event.preventDefault(); go('courses'); } },
    { label: course.name || 'Course' }
  ]} />;

  return <>
    <PageHead
      breadcrumbs={crumbs}
      title={course.name || 'Course'}
      subtitle={`${modules.length} enrolled module${modules.length === 1 ? '' : 's'} · Open a module to view its classes and materials.`}
      action={<button onClick={() => go('courses')}>Back to courses</button>}
    />
    <div className="student-module-list">
      {modules.map((module) => {
        const progress = moduleProgress(module.id, data.assignments, data.quizzes);
        const next = module.sessions.find((session) => session.date >= isoToday()) || null;
        return <button key={module.id} type="button" className="card student-module-card" onClick={() => go('module', { id: module.id })}>
          <div className="student-module-heading">
            <Icon name="menu_book" className="student-module-icon i" aria-hidden="true" />
            <span className="grow"><h2>{module.name}</h2><span className="note">Batch {module.batch.num}</span></span>
            <Icon name="arrow_forward" className="i" aria-hidden="true" />
          </div>
          {module.desc && <p className="student-module-description">{module.desc}</p>}
          <ProgressBar value={progress.percent} label={progress.total ? `${progress.done} of ${progress.total} tasks done` : 'No tasks yet'} showValue />
          <div className="student-module-meta">
            <span><Icon name="person" className="i" aria-hidden="true" /> {module.teacher}</span>
            <span><Icon name="play_lesson" className="i" aria-hidden="true" /> {module.lessons.length} published classes</span>
            <span><Icon name="event" className="i" aria-hidden="true" /> {next ? `Next class ${fmtDate(next.date)} · ${next.time}` : 'No upcoming class'}</span>
          </div>
        </button>;
      })}
    </div>
  </>;
}

export function ModuleDetail({ moduleId, go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  useEffect(() => {
    try { setData(loadAll()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load this module.')); }
  }, [moduleId]);

  const module = data?.modules.find((item) => item.id === moduleId) || null;
  useEffect(() => { if (module && open == null && module.lessons.length) setOpen(module.lessons[0].id); }, [module, open]);

  if (error) return <><PageHead title="Module unavailable" subtitle={error} action={<button onClick={() => go('courses')}>Back to courses</button>} /><ErrorBox title="" message={error} /></>;
  if (!data) return <Skeleton lines={4} label="Loading module" />;
  if (!module) return <><PageHead title="Module not found" subtitle="This module is not in your enrolled list." action={<button onClick={() => go('courses')}>Back to courses</button>} /><Empty icon="search_off" title="Nothing to show" description="Go back to your courses and pick another module." /></>;

  const assignments = data.assignments.filter((item) => item.section === moduleId);
  const quizzes = data.quizzes.filter((item) => item.section === moduleId);
  const progress = moduleProgress(moduleId, data.assignments, data.quizzes);
  const today = isoToday();
  const upcoming = module.sessions.filter((session) => session.date >= today);
  const courseId = courseKey(module);

  return <>
    <PageHead
      breadcrumbs={<Breadcrumbs items={[
        { label: 'My Courses', href: '?page=courses', onClick: (event) => { event.preventDefault(); go('courses'); } },
        { label: module.course.name || 'Course', href: `?page=course&id=${encodeURIComponent(courseId)}`, onClick: (event) => { event.preventDefault(); go('course', { id: courseId }); } },
        { label: module.name }
      ]} />}
      title={module.name}
      subtitle={`${module.course.name} · Batch ${module.batch.num} · Teacher: ${module.teacher}`}
      action={<button onClick={() => go('course', { id: courseId })}>Back to course</button>}
    />
    {module.desc && <p className="student-module-description">{module.desc}</p>}
    <section className="card student-pad student-mb"><ProgressBar value={progress.percent} label={progress.total ? `Your progress · ${progress.done} of ${progress.total} tasks done` : 'Your progress · no tasks in this module yet'} showValue /></section>
    <div className="student-detail-grid">
      <SectionCard title="Classes & materials">
        {module.lessons.map((lesson) => {
          const expanded = open === lesson.id;
          return <article className="student-lesson" key={lesson.id}>
            <button type="button" className="student-lesson-head" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : lesson.id)}>
              <Icon name={expanded ? 'expand_more' : 'chevron_right'} className="i" aria-hidden="true" />
              <span className="grow"><b>{lesson.title}</b>{lesson.desc && <span className="note">{lesson.desc}</span>}</span>
              <span className="note">{lesson.materials.length} material{lesson.materials.length === 1 ? '' : 's'}</span>
            </button>
            {expanded && <div className="student-lesson-body">
              {lesson.materials.map((material) => <div className="student-material" key={material.id}>
                <Icon name={material.type === 'note' ? 'notes' : material.type === 'link' ? 'link' : 'description'} className="i" aria-hidden="true" />
                <div className="grow"><b>{material.title}</b>{material.text && <p>{material.text}</p>}{material.file && <span className="note">{material.file.name} · {fmtSize(material.file.size)}</span>}</div>
                {material.url && <a className="btn" href={material.url} target="_blank" rel="noreferrer">Open</a>}
                {material.file?.data && <a className="btn" href={material.file.data} download={material.file.name}>Download</a>}
              </div>)}
              {!lesson.materials.length && <p className="note">No materials for this class yet.</p>}
            </div>}
          </article>;
        })}
        {!module.lessons.length && <Empty icon="play_lesson" title="No published classes yet" description="Your teacher has not published any classes for this module." />}
      </SectionCard>

      <div className="student-side-stack">
        <SectionCard title="Upcoming classes">
          {upcoming.map((session) => <div className="dl-row" key={session.id}>
            <Icon name="event" className="i" aria-hidden="true" /><div className="grow"><b>{session.title}</b><span className="note">{fmtDate(session.date)} · {session.time} · {session.mins} min</span></div>
          </div>)}
          {!upcoming.length && <p className="note student-pad">No upcoming classes scheduled.</p>}
        </SectionCard>
        <SectionCard title="Assignments">
          {assignments.map((item) => { const status = assignmentStatus(item); return <button className="student-course-row" key={item.id} onClick={() => go('assignment', { id: item.id })}>
            <span className="grow"><b>{item.title}</b><span className="note">Due {fmtDate(item.due)}</span></span><Pill tone={status.tone}>{status.label}</Pill>
          </button>; })}
          {!assignments.length && <p className="note student-pad">No assignments in this module.</p>}
        </SectionCard>
        <SectionCard title="Quizzes">
          {quizzes.map((item) => { const status = quizStatus(item); return <button className="student-course-row" key={item.id} onClick={() => go('quiz', { id: item.id })}>
            <span className="grow"><b>{item.title}</b><span className="note">{item.questions} questions · {item.mins} min</span></span><Pill tone={status.tone}>{status.label}</Pill>
          </button>; })}
          {!quizzes.length && <p className="note student-pad">No published quizzes in this module.</p>}
        </SectionCard>
      </div>
    </div>
  </>;
}
