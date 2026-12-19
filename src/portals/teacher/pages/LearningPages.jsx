import { React, useEffect, useState, Icon, Breadcrumbs, ConfirmDialog, Empty, Modal, PageHead, SearchInput, Skeleton, Tabs, errorText, today } from './shared.jsx';
import { teacherApi } from '../../../lib/teacherApi.js';

function Modules() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    teacherApi.classes()
      .then((rows) => { if (live) setCourses(rows); })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load your modules.')); });
    return () => { live = false; };
  }, []);
  if (error) return <><PageHead title="My Modules" subtitle={error} /><div className="alert" role="alert">{error}</div></>;
  if (!courses) return <Skeleton lines={4} label="Loading modules" />;
  return (
    <>
      <PageHead title="My Modules" subtitle="Courses and modules the admin has assigned to you." />
      {courses.length ? courses.map((course) => (
        <section className="card cls" key={course.id}>
          <h2>{course.name}</h2><p className="note">Batch {course.batchNum} · {course.cat}{course.batchName ? ` · ${course.batchName}` : ''}</p>
          {course.sections.map((section) => (
            <a className="cr react-module" key={section.id} href={`/teacher/module/${encodeURIComponent(section.id)}`}>
              <span><b>{section.name}</b><span className="note">{section.students} students · {section.sessions} classes · {section.assignments} assignments · {section.quizzes} quizzes</span></span>
              <Icon name="arrow_forward" className="i" />
            </a>
          ))}
        </section>
      )) : <Empty>No modules are assigned to you yet. An admin assigns modules from the Admin Portal.</Empty>}
    </>
  );
}

function MeetingModal({ onClose, onCreated }) {
  const [modules, setModules] = useState([]);
  const [withType, setWithType] = useState('admin');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState({ title: '', date: today(), time: '10:00', mins: '30', section: '' });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    teacherApi.classes()
      .then((courses) => {
        if (!live) return;
        const next = courses.flatMap((course) => course.sections.map((section) => ({ id: section.id, label: `${course.name} · ${section.name}` })));
        setModules(next);
        setFields((current) => ({ ...current, section: next[0]?.id || '' }));
        setReady(true);
      })
      .catch((loadError) => { if (live) { setError(errorText(loadError, 'Could not load your modules.')); setReady(true); } });
    return () => { live = false; };
  }, []);

  function update(event) {
    setFields((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await teacherApi.createMeeting({ ...fields, withType });
      onCreated();
    } catch (createError) {
      setError(errorText(createError, 'Could not create meeting.'));
    } finally { setSaving(false); }
  }

  if (!ready) return <Modal onClose={onClose}><section className="mb"><p className="note">Loading modules…</p></section></Modal>;
  if (withType === 'module' && !modules.length) return <Modal onClose={onClose}><section className="mb" role="dialog" aria-modal="true" aria-label="Create meeting"><h2>Create meeting</h2><p className="note">You can still create a meeting with Admin. Inviting students needs an assigned module with enrolled students.</p>{error && <p className="err" role="alert">{error}</p>}<div className="btns"><button type="button" onClick={() => setWithType('admin')}>Meet with Admin</button><button onClick={onClose}>Close</button></div></section></Modal>;

  return (
    <Modal onClose={onClose}>
      <form className="mb" role="dialog" aria-modal="true" aria-label="Create meeting" onSubmit={submit}>
        <h2>Create meeting</h2>
        <p className="note">Choose Admin for a private meeting or invite a module’s enrolled students. Meetings created here do not create class attendance records.</p>
        <label htmlFor="meeting-with">Meet with</label>
        <select id="meeting-with" value={withType} onChange={(event) => setWithType(event.target.value)}><option value="admin">Admin team</option><option value="module">Students in a module</option></select>
        {withType === 'module' && <><label htmlFor="meeting-module">Module</label><select id="meeting-module" name="section" value={fields.section} onChange={update}>{modules.map((module) => <option value={module.id} key={module.id}>{module.label}</option>)}</select></>}
        <label htmlFor="meeting-title">Meeting title</label><input id="meeting-title" name="title" maxLength="120" required value={fields.title} onChange={update} />
        <div className="f">
          <div><label htmlFor="meeting-date">Date</label><input id="meeting-date" name="date" type="date" min={today()} required value={fields.date} onChange={update} /></div>
          <div><label htmlFor="meeting-time">Time</label><input id="meeting-time" name="time" type="time" required value={fields.time} onChange={update} /></div>
          <div className="w"><label htmlFor="meeting-duration">Duration (minutes)</label><input id="meeting-duration" name="mins" type="number" min="15" max="240" required value={fields.mins} onChange={update} /></div>
        </div>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="btns justify-end mt-4"><button type="button" disabled={saving} onClick={onClose}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Creating…' : 'Create meeting'}</button></div>
      </form>
    </Modal>
  );
}

function Meetings() {
  const [items, setItems] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState('');
  const [startingId, setStartingId] = useState('');
  async function refresh() {
    try { setItems(await teacherApi.meetings()); setError(''); }
    catch (loadError) { setError(loadError.message || 'Could not load meetings.'); }
  }
  useEffect(() => { refresh(); }, []);
  const ownsMeeting = (item) => item.organizerRole === 'teacher' && item.organizerId && item.organizerId !== '00000000-0000-0000-0000-000000000000';
  async function start(item) {
    if (startingId) return;
    setStartingId(item.id);
    try {
      if (item.status === 'Scheduled' && ownsMeeting(item)) await teacherApi.startMeeting(item.id);
      window.location.href = `/meeting?meeting=${encodeURIComponent(item.id)}&role=teacher`;
    } catch (startError) { setStartingId(''); setError(startError.message || 'Could not open this meeting.'); }
  }
  if (!items && !error) return <Skeleton lines={4} label="Loading meetings" />;
  return (
    <>
      <PageHead title="Meetings" subtitle="Create a private meeting with Admin or invite a module’s students." action={<button className="p" onClick={() => setShowModal(true)}>Create meeting</button>} />
      {error && <div className="alert" role="alert">{error}</div>}
      <section className="card tbl"><table><thead><tr><th>Meeting</th><th>Audience</th><th>Organizer</th><th>Date & time</th><th>Duration</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {(items || []).map((item) => <tr key={item.id}><td><b>{item.title}</b></td><td>{item.withType === 'module' ? 'Module students' : 'Admin team'}<div className="note">{item.withName}</div>{item.autoAttendance && <div className="note">Auto attendance · 75%</div>}</td><td>{item.organizerName}</td><td className="mono">{item.date} · {item.time}</td><td>{item.mins} min</td><td><span className={`pill ${item.status === 'Live' ? 'ok' : item.status === 'Scheduled' ? 'wn' : ''}`}>{item.status}</span></td><td>{item.status !== 'Completed' && item.status !== 'Cancelled' && <button className="p" disabled={Boolean(startingId)} onClick={() => start(item)}>{startingId === item.id ? 'Opening…' : item.status === 'Live' || !ownsMeeting(item) ? 'Open room' : 'Start'}</button>}</td></tr>)}
        {items && !items.length && <tr><td colSpan="7" className="empty">No meetings yet. Create one with Admin or invite module students.</td></tr>}
      </tbody></table></section>
      {showModal && <MeetingModal onClose={() => setShowModal(false)} onCreated={() => { setShowModal(false); refresh(); }} />}
    </>
  );
}

function Attendance() {
  const params = new URLSearchParams(window.location.search);
  const [modules, setModules] = useState(null);
  const [sectionId, setSectionId] = useState('');
  const [date, setDate] = useState(params.get('date') || today());
  const [lessons, setLessons] = useState([]);
  const [lessonId, setLessonId] = useState('');
  const [record, setRecord] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const lesson = lessons.find((item) => item.id === lessonId);

  async function loadSection(nextSection, preferredLesson, nextDate) {
    const section = await teacherApi.section(nextSection);
    const nextLessons = section.lessons || [];
    const chosen = nextLessons.some((item) => item.id === preferredLesson) ? preferredLesson : nextLessons[0]?.id || '';
    setLessons(nextLessons);
    setLessonId(chosen);
    if (!chosen) { setRecord(null); setHistory([]); return; }
    const [nextRecord, nextHistory] = await Promise.all([
      teacherApi.attendance(nextSection, chosen, nextDate),
      teacherApi.attendanceHistory(nextSection, chosen)
    ]);
    setRecord(nextRecord);
    setHistory(nextHistory);
  }

  useEffect(() => {
    let live = true;
    teacherApi.classes()
      .then(async (courses) => {
        if (!live) return;
        const next = courses.flatMap((course) => course.sections.map((section) => ({ id: section.id, name: section.name, course: course.name })));
        setModules(next);
        const initial = next.some((module) => module.id === params.get('module')) ? params.get('module') : next[0]?.id || '';
        setSectionId(initial);
        if (initial) await loadSection(initial, params.get('lesson') || '', date);
      })
      .catch((loadError) => { if (live) { setModules([]); setError(errorText(loadError, 'Could not load attendance.')); } });
    return () => { live = false; };
  }, []);

  async function chooseModule(value) {
    setSectionId(value);
    setError('');
    try { await loadSection(value, '', date); }
    catch (loadError) { setError(errorText(loadError, 'Could not load attendance.')); }
  }
  async function refresh(nextSection = sectionId, nextLesson = lessonId, nextDate = date) {
    if (!nextSection || !nextLesson) { setRecord(null); setHistory([]); return; }
    try {
      const [nextRecord, nextHistory] = await Promise.all([
        teacherApi.attendance(nextSection, nextLesson, nextDate),
        teacherApi.attendanceHistory(nextSection, nextLesson)
      ]);
      setRecord(nextRecord);
      setHistory(nextHistory);
      setError('');
    } catch (loadError) { setError(loadError.message || 'Could not load attendance.'); }
  }
  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await teacherApi.saveAttendance(sectionId, lessonId, { date, students: record.students.map((student) => ({ studentId: student.id, present: student.present })) });
      setNotice('Attendance saved. You can update it later.');
      await refresh();
    } catch (saveError) { setError(errorText(saveError, 'Could not save attendance. Check the roster and try again.')); }
    finally { setSaving(false); }
  }
  async function selectLesson(value) {
    setLessonId(value);
    await refresh(sectionId, value);
  }
  async function selectDate(value) {
    setDate(value);
    await refresh(sectionId, lessonId, value);
  }
  async function selectHistory(value) {
    if (!value) return;
    setDate(value);
    await refresh(sectionId, lessonId, value);
  }
  const present = record?.students.filter((student) => student.present).length || 0;

  if (!modules) return <Skeleton lines={4} label="Loading attendance" />;
  return (
    <>
      <PageHead title="Attendance" subtitle="Select a module and class to record or update student attendance." />
      {!modules.length ? <Empty>You do not have any assigned modules yet.</Empty> : <>
        <section className="card att-controls react-att-controls">
          <div><label htmlFor="att-module">Module</label><select id="att-module" value={sectionId} onChange={(event) => chooseModule(event.target.value)}>{modules.map((module) => <option key={module.id} value={module.id}>{module.course} · {module.name}</option>)}</select></div>
          <div><label htmlFor="att-lesson">Class</label><select id="att-lesson" value={lessonId} disabled={!lessons.length} onChange={(event) => selectLesson(event.target.value)}>{lessons.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></div>
          <div><label htmlFor="att-date">Attendance date</label><input id="att-date" type="date" value={date} onChange={(event) => selectDate(event.target.value)} /></div>
          <div><label htmlFor="att-history">Saved attendance</label><select id="att-history" value={history.some((item) => item.date === date) ? date : ''} onChange={(event) => selectHistory(event.target.value)}><option value="">Choose a saved date</option>{history.map((item) => <option value={item.date} key={item.date}>{item.date} · {item.present}/{item.total} present · {item.source === 'meeting' ? 'Auto meeting' : 'Manual'}</option>)}</select></div>
        </section>
        <div className="alert"><Icon name="info" className="i" />Module meetings mark students present if they attend at least 75% of the actual meeting duration. You can edit their attendance here afterward.</div>
        {error && <p className="err" role="alert">{error}</p>}
        {notice && <p className="pill ok" role="status">{notice}</p>}
        {!lessons.length ? <Empty>Add a class to this module before taking attendance.</Empty> : record && <section className="card tbl att-roster">
          <div className="ch"><div><h2 className="lesson-heading">{lesson?.title}</h2><p className="note">{record.exists ? `${record.source === 'meeting' ? 'Automatic meeting attendance' : 'Saved attendance'} · Updated ${new Date(record.updatedAt).toLocaleString()}` : 'New attendance'} · {present} of {record.students.length} present</p></div><button className="p" disabled={saving} onClick={save}>{saving ? 'Saving…' : record.exists ? 'Update attendance' : 'Save attendance'}</button></div>
          <table><thead><tr><th>Student</th><th>Email</th><th>Attendance</th></tr></thead><tbody>{record.students.map((student) => <tr key={student.id}><td><b>{student.name}</b>{student.enrolled === false && <div className="note">No longer enrolled</div>}</td><td className="mono">{student.email || '—'}</td><td><label className="att-check"><input type="checkbox" checked={student.present} onChange={(event) => { setNotice(''); setRecord((current) => ({ ...current, students: current.students.map((row) => row.id === student.id ? { ...row, present: event.target.checked } : row) })); }} /><span>Present</span></label></td></tr>)}</tbody></table>
        </section>}
      </>}
    </>
  );
}

function ModuleWorkspace({ moduleId, go }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('classes');
  const [lessonId, setLessonId] = useState('');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState('');
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});
  const activeLesson = data?.lessons.find((lesson) => lesson.id === lessonId) || data?.lessons[0] || null;

  async function refresh(nextId = lessonId) {
    try {
      const next = await teacherApi.section(moduleId);
      setData(next);
      setLessonId(next.lessons.some((lesson) => lesson.id === nextId) ? nextId : next.lessons[0]?.id || '');
      setError('');
    } catch (loadError) {
      setError(loadError.message || 'Could not load this module. Refresh My Modules and try again.');
    }
  }
  useEffect(() => { refresh(); }, [moduleId]);

  function startDialog(name, value = null) {
    setError('');
    setNotice('');
    setEditing(value);
    setForm(value ? { ...value } : ({
      lesson: { title: '', desc: '' },
      material: { type: 'link', title: '', url: '', text: '' },
      assignment: { title: '', desc: '', opens: today(), due: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), dueTime: '23:59', pts: '100', type: 'file', status: 'Published' },
      quiz: { title: '', desc: '', opens: today(), closes: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), mins: '20' },
      classMeeting: { title: activeLesson?.title || '', date: today(), time: '10:00', mins: '30' },
      announcement: { subj: '', msg: '' }
    }[name]));
    setDialog(name);
  }
  function updateForm(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }
  async function submitDialog(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      if (dialog === 'lesson') {
        if (editing) { await teacherApi.updateLesson(editing.id, form); await refresh(editing.id); }
        else { const result = await teacherApi.createLesson(moduleId, form); await refresh(result.id); }
      } else if (dialog === 'material') {
        const payload = new FormData();
        payload.set('lesson', activeLesson?.id || '');
        payload.set('type', form.type || '');
        payload.set('title', form.title || '');
        payload.set('url', form.url || '');
        payload.set('text', form.text || '');
        const selected = event.currentTarget.elements.file?.files?.[0];
        if (selected) payload.set('file', selected);
        await teacherApi.addMaterial(payload);
        await refresh(activeLesson.id);
      } else if (dialog === 'assignment') {
        await teacherApi.createAssignment({ ...form, lesson: activeLesson?.id });
        await refresh(activeLesson.id);
      } else if (dialog === 'quiz') {
        const result = await teacherApi.createQuiz({ ...form, section: moduleId });
        setDialog('');
        window.location.href = `/teacher/quiz/${encodeURIComponent(result.id)}`;
        return;
      } else if (dialog === 'classMeeting') {
        await teacherApi.createModuleMeeting(moduleId, { ...form, lesson: activeLesson?.id });
        setNotice('Class meeting planned. Attendance will be recorded automatically when it ends.');
      } else if (dialog === 'announcement') {
        await teacherApi.postAnnouncement({ ...form, section: moduleId });
        await refresh(activeLesson?.id);
      }
      setDialog('');
      setError('');
    } catch (submitError) {
      setError(errorText(submitError, 'Could not save your changes. Check the fields and try again.'));
    } finally { setSaving(false); }
  }
  function runAction(action, id, label) {
    setConfirm({ action, id, label });
  }
  async function confirmAction() {
    const item = confirm;
    if (!item || saving) return;
    setError('');
    setSaving(true);
    try {
      if (item.action === 'lessonStatus') {
        const lesson = data.lessons.find((row) => row.id === item.id);
        await teacherApi.updateLesson(item.id, { title: lesson.title, desc: lesson.desc, status: lesson.status === 'Draft' ? 'Published' : 'Draft' });
      } else if (item.action === 'deleteLesson') await teacherApi.deleteLesson(item.id);
      else if (item.action === 'deleteMaterial') await teacherApi.deleteMaterial(item.id);
      setConfirm(null);
      await refresh();
    } catch (actionError) {
      setConfirm(null);
      setError(errorText(actionError, 'Could not complete the action. Refresh and try again.'));
    } finally { setSaving(false); }
  }
  async function moveLesson(id, direction) {
    if (saving) return;
    setSaving(true);
    try { await teacherApi.moveLesson(id, direction); await refresh(id); }
    catch (moveError) { setError(errorText(moveError, 'Could not reorder this class.')); }
    finally { setSaving(false); }
  }
  if (!data && error) return <><PageHead title="Module unavailable" subtitle={error} /><Empty>{error} <button className="l" onClick={() => go('modules')}>Back to My Modules</button></Empty></>;
  if (!data) return <Skeleton lines={4} label="Loading module" />;

  const filteredStudents = data.students.filter((student) => `${student.name} ${student.email} ${student.id}`.toLowerCase().includes(search.toLowerCase()));
  const tabs = [
    ['classes', `Classes (${data.lessons.length})`],
    ['quizzes', `Quizzes (${data.quizzes.length})`],
    ['students', `Students (${data.enrolled})`],
    ['announcements', 'Announcements']
  ];
  return (
    <>
      <Breadcrumbs items={[
        { label: 'My Modules', href: '/teacher/modules', onClick: (event) => { event.preventDefault(); go('modules'); } },
        { label: data.course.name },
        { label: data.name }
      ]} />
      <PageHead title={data.name} subtitle={`${data.course.name} · Batch ${data.batch.num}${data.batch.name ? ` · ${data.batch.name}` : ''}`} action={<><button onClick={() => go('attendance', { module: moduleId, lesson: activeLesson?.id })}>Attendance</button><button className="p" disabled={!activeLesson} onClick={() => startDialog('classMeeting')}>Create class meeting</button></>} />
      {notice && <div className="alert" role="status">{notice}</div>}
      {error && <div className="alert" role="alert">{error}</div>}
      <Tabs value={tab} onChange={setTab} items={tabs.map(([id, label]) => ({ id, label }))} label="Module sections" />
      {tab === 'classes' && <>
        <div className="tiles">{data.lessons.map((lesson) => <button className={`tile ${activeLesson?.id === lesson.id ? 'on' : ''} ${lesson.status === 'Draft' ? 'draft' : ''}`} key={lesson.id} onClick={() => setLessonId(lesson.id)}><b>{lesson.title}</b><span className="note">{lesson.materials.length} materials · {lesson.assignments.length} assignments</span>{lesson.status === 'Draft' && <span className="pill wn">Draft</span>}</button>)}<button className="tile add" onClick={() => startDialog('lesson')}><Icon name="add" className="i" />Add Class</button></div>
        {!activeLesson ? <Empty>No classes yet. Add a class to start sharing material and assignments.</Empty> : <section className="card panel">
          <div className="ch"><div><h2>{activeLesson.title}</h2>{activeLesson.desc && <p className="note">{activeLesson.desc}</p>}</div><div className="btns"><span className={`pill ${activeLesson.status === 'Published' ? 'ok' : 'wn'}`}>{activeLesson.status}</span><button aria-label="Move earlier" disabled={saving || data.lessons[0]?.id === activeLesson.id} onClick={() => moveLesson(activeLesson.id, -1)}>↑</button><button aria-label="Move later" disabled={saving || data.lessons.at(-1)?.id === activeLesson.id} onClick={() => moveLesson(activeLesson.id, 1)}>↓</button><button onClick={() => startDialog('lesson', activeLesson)}>Edit</button><button className={activeLesson.status === 'Draft' ? 'p' : ''} onClick={() => runAction('lessonStatus', activeLesson.id, `${activeLesson.status === 'Draft' ? 'Publish' : 'Move to draft'} “${activeLesson.title}”?`)}>{activeLesson.status === 'Draft' ? 'Publish' : 'Unpublish'}</button><button className="d" onClick={() => runAction('deleteLesson', activeLesson.id, `Delete “${activeLesson.title}”? Materials, assignments, and attendance may be affected. Deletion is blocked if there are submissions or attendance records.`)}>Delete</button></div></div>
          <div className="pad">
            {activeLesson.status === 'Draft' && <p className="note">This class is a draft; students cannot see it until it is published.</p>}
            <div className="sub-h"><h3>LEARNING MATERIAL</h3><button onClick={() => startDialog('material')}><Icon name="add" className="i" />Add material</button></div>
            {activeLesson.materials.map((material) => <div className="item" key={material.id}><Icon name={material.type === 'note' ? 'sticky_note_2' : material.type === 'link' ? 'link' : 'description'} className="i" /><div className="grow"><b>{material.file ? <a className="lk" href={material.file.href}>{material.title}</a> : material.url ? <a className="lk" href={material.url} target="_blank" rel="noopener noreferrer">{material.title}</a> : material.title}</b><span className="note">{material.type === 'note' ? material.text : material.file ? material.file.name : material.url}</span></div><button aria-label={`Remove ${material.title}`} onClick={() => runAction('deleteMaterial', material.id, `Remove “${material.title}” from this class?`)}>Remove</button></div>)}
            {!activeLesson.materials.length && <p className="note">No learning material yet.</p>}
            <div className="sub-h mt-6"><h3>ASSIGNMENTS</h3><button onClick={() => startDialog('assignment')}><Icon name="add" className="i" />Add assignment</button></div>
            {activeLesson.assignments.map((assignment) => <div className="item" key={assignment.id}><Icon name="assignment" className="i" /><div className="grow"><a className="t" href={`/teacher/assignment/${encodeURIComponent(assignment.id)}`}><b>{assignment.title}</b></a><span className="note">Opens {assignment.opens} · Due {assignment.due} {assignment.dueTime} · {assignment.submitted} submitted{assignment.toGrade ? ` · ${assignment.toGrade} to grade` : ''}</span></div><span className="pill">{assignment.status}</span></div>)}
            {!activeLesson.assignments.length && <p className="note">No assignments for this class.</p>}
          </div>
        </section>}
      </>}
      {tab === 'quizzes' && <section className="card tbl"><div className="ch"><h2>Quizzes</h2><button className="p" onClick={() => startDialog('quiz')}>Create quiz</button></div><table><thead><tr><th>Quiz</th><th>Status</th><th>Window</th><th>Questions</th><th>Attempts</th></tr></thead><tbody>{data.quizzes.map((quiz) => <tr key={quiz.id}><td><a className="lk" href={`/teacher/quiz/${encodeURIComponent(quiz.id)}`}><b>{quiz.title}</b></a><div className="note">{quiz.mins} min · {quiz.marks} marks</div></td><td><span className="pill">{quiz.status}</span></td><td>{quiz.opens} – {quiz.closes}</td><td>{quiz.questions}</td><td>{quiz.attempts}{quiz.pending > 0 && <span className="pill wn">{quiz.pending} to grade</span>}</td></tr>)}{!data.quizzes.length && <tr><td colSpan="5" className="empty">No quizzes yet. Create one to assess this module.</td></tr>}</tbody></table></section>}
      {tab === 'students' && <section className="card tbl">      <div className="ch"><h2>Enrolled students</h2><SearchInput label="Search students" placeholder="Search name, email or ID" value={search} onChange={setSearch} className="max-w-260" /></div><table><thead><tr><th>Student</th><th>Email</th><th>Status</th></tr></thead><tbody>{filteredStudents.map((student) => <tr key={student.id}><td><b>{student.name}</b><div className="note mono">{student.id}</div></td><td>{student.email}</td><td><span className={`pill ${student.status === 'Active' ? 'ok' : 'wn'}`}>{student.status}</span></td></tr>)}{!filteredStudents.length && <tr><td colSpan="3" className="empty">{data.students.length ? 'No students match your search.' : 'No students enrolled in this module yet.'}</td></tr>}</tbody></table></section>}
      {tab === 'announcements' && <section className="card"><div className="ch"><h2>Your announcements</h2><button className="p" onClick={() => startDialog('announcement')}>Post announcement</button></div>{data.announcements.map((announcement) => <article className="ann" key={announcement.id}><div className="meta"><b>{announcement.subj}</b><span className="note ml-auto">{new Date(announcement.t).toLocaleString()}</span></div><p>{announcement.msg}</p></article>)}{!data.announcements.length && <div className="empty">You have not posted to this module yet.</div>}</section>}
      {dialog && <Modal onClose={() => setDialog('')}><form className="mb" role="dialog" aria-modal="true" aria-label={`${dialog === 'lesson' ? editing ? 'Edit class' : 'Add class' : dialog === 'material' ? 'Add learning material' : dialog === 'assignment' ? 'Add assignment' : dialog === 'quiz' ? 'Create quiz' : dialog === 'announcement' ? 'Post announcement' : 'Create class meeting'}`} onSubmit={submitDialog}>
        <h2>{dialog === 'lesson' ? editing ? 'Edit class' : 'Add class' : dialog === 'material' ? 'Add learning material' : dialog === 'assignment' ? 'Add assignment' : dialog === 'quiz' ? 'Create quiz' : dialog === 'announcement' ? 'Post announcement' : 'Create class meeting'}</h2>
        {dialog === 'material' && <><label htmlFor="material-type">Type</label><select id="material-type" name="type" value={form.type} onChange={updateForm}><option value="slides">Slides</option><option value="file">Document or file</option><option value="link">Link</option><option value="note">Note</option></select></>}
        {(dialog === 'lesson' || dialog === 'material' || dialog === 'assignment' || dialog === 'quiz' || dialog === 'classMeeting') && <><label htmlFor="form-title">{dialog === 'lesson' ? 'Class name' : dialog === 'material' ? 'Title' : 'Title'}</label><input id="form-title" name="title" maxLength="120" required value={form.title || ''} onChange={updateForm} /></>}
        {dialog === 'lesson' && <><label htmlFor="form-desc">Description (optional)</label><textarea id="form-desc" name="desc" maxLength="500" rows="3" value={form.desc || ''} onChange={updateForm} /></>}
        {dialog === 'material' && (form.type === 'note' ? <><label htmlFor="material-text">Note</label><textarea id="material-text" name="text" maxLength="5000" rows="5" required value={form.text || ''} onChange={updateForm} /></> : <><label htmlFor="material-url">{form.type === 'file' ? 'File upload is required for documents' : 'Link (optional for slides if uploading a file)'}</label><input id="material-url" name="url" type="url" placeholder="https://" value={form.url || ''} onChange={updateForm} disabled={form.type === 'file'} /><label htmlFor="material-file">Or upload a file (up to 10 MB)</label><input id="material-file" name="file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt,.zip,.png,.jpg,.jpeg,.ipynb" /></>)}
        {dialog === 'assignment' && <><label htmlFor="assignment-desc">Instructions</label><textarea id="assignment-desc" name="desc" rows="4" maxLength="5000" value={form.desc || ''} onChange={updateForm} /><div className="f"><div><label htmlFor="assignment-opens">Opens</label><input id="assignment-opens" name="opens" type="date" required value={form.opens} onChange={updateForm} /></div><div><label htmlFor="assignment-due">Due date</label><input id="assignment-due" name="due" type="date" required value={form.due} onChange={updateForm} /></div><div><label htmlFor="assignment-time">Due time</label><input id="assignment-time" name="dueTime" type="time" required value={form.dueTime} onChange={updateForm} /></div><div><label htmlFor="assignment-points">Points</label><input id="assignment-points" name="pts" type="number" min="1" max="1000" required value={form.pts} onChange={updateForm} /></div></div><label htmlFor="assignment-type">Students submit</label><select id="assignment-type" name="type" value={form.type} onChange={updateForm}><option value="file">A file upload</option><option value="text">Online text</option></select><label htmlFor="assignment-status">Visibility</label><select id="assignment-status" name="status" value={form.status} onChange={updateForm}><option value="Published">Published to students</option><option value="Draft">Draft (hidden)</option></select></>}
        {dialog === 'quiz' && <><label htmlFor="quiz-desc">Instructions (optional)</label><textarea id="quiz-desc" name="desc" rows="3" maxLength="2000" value={form.desc || ''} onChange={updateForm} /><div className="f"><div><label htmlFor="quiz-opens">Opens</label><input id="quiz-opens" name="opens" type="date" required value={form.opens} onChange={updateForm} /></div><div><label htmlFor="quiz-closes">Closes</label><input id="quiz-closes" name="closes" type="date" required value={form.closes} onChange={updateForm} /></div><div className="w"><label htmlFor="quiz-minutes">Time limit (minutes)</label><input id="quiz-minutes" name="mins" type="number" min="1" max="300" required value={form.mins} onChange={updateForm} /></div></div></>}
        {dialog === 'classMeeting' && <div className="f"><div><label htmlFor="meeting-date">Date</label><input id="meeting-date" name="date" type="date" min={today()} required value={form.date} onChange={updateForm} /></div><div><label htmlFor="meeting-time">Time</label><input id="meeting-time" name="time" type="time" required value={form.time} onChange={updateForm} /></div><div className="w"><label htmlFor="meeting-mins">Duration (minutes)</label><input id="meeting-mins" name="mins" type="number" min="15" max="240" required value={form.mins} onChange={updateForm} /></div><p className="note w">Enrolled students will be invited. Attendance is recorded when the meeting ends using the 75% threshold.</p></div>}
        {dialog === 'announcement' && <><label htmlFor="announcement-subject">Subject</label><input id="announcement-subject" name="subj" maxLength="120" required value={form.subj || ''} onChange={updateForm} /><label htmlFor="announcement-message">Message</label><textarea id="announcement-message" name="msg" rows="5" maxLength="2000" required value={form.msg || ''} onChange={updateForm} /></>}
        {error && <p className="err" role="alert">{error}</p>}
        <div className="btns justify-end mt-4"><button type="button" disabled={saving} onClick={() => setDialog('')}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Saving…' : dialog === 'lesson' ? editing ? 'Save changes' : 'Add class' : dialog === 'material' ? 'Add material' : dialog === 'assignment' ? 'Add assignment' : dialog === 'quiz' ? 'Create quiz' : dialog === 'announcement' ? 'Post announcement' : 'Create meeting'}</button></div>
      </form></Modal>}
      {confirm && <ConfirmDialog
        title="Confirm action"
        message={confirm.label}
        error={error}
        confirmLabel={confirm.action === 'lessonStatus' ? 'Continue' : 'Delete'}
        tone={confirm.action === 'lessonStatus' ? 'primary' : 'danger'}
        busy={saving}
        onCancel={() => { if (!saving) { setConfirm(null); setError(''); } }}
        onConfirm={confirmAction}
      />}
    </>
  );
}

export { Modules, MeetingModal, Meetings, Attendance, ModuleWorkspace };
