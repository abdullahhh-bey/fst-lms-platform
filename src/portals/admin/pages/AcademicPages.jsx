import { React, useEffect, useState, Icon, Avatar, ConfirmAction, ErrorBox, Modal, PageHead, errorText, today } from './shared.jsx';
import { adminApi } from '../../../lib/adminApi.js';

const passwordRule = 'Use 8 to 128 characters with an uppercase letter, a lowercase letter, and a number.';
const passwordOk = (value) => value.length >= 8 && value.length <= 128 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);

function BatchForm({ batch, nextNum, onClose, onSave }) {
  const [form, setForm] = useState(() => batch ? { ...batch } : { num: String(nextNum || 1), name: '', desc: '', start: '', status: 'Upcoming' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try { await onSave({ ...form, num: Number(form.num) }); onClose(); }
    catch (saveError) { setError(errorText(saveError, 'Could not save this batch. Check the details and try again.')); }
    finally { setSaving(false); }
  }
  return <Modal onClose={onClose}><form className="mb" role="dialog" aria-modal="true" aria-label={batch ? 'Edit batch' : 'Create batch'} onSubmit={submit}>
    <h2>{batch ? 'Edit batch' : 'Create batch'}</h2>
    <label htmlFor="batch-num">Batch number</label><input id="batch-num" name="num" type="number" min="1" required value={form.num} onChange={update} />
    <label htmlFor="batch-name">Batch name (optional)</label><input id="batch-name" name="name" maxLength="120" value={form.name || ''} onChange={update} placeholder="e.g. Fall Intake" />
    <label htmlFor="batch-start">Start date (optional)</label><input id="batch-start" name="start" type="date" value={form.start || ''} onChange={update} />
    <label htmlFor="batch-status">Status</label><select id="batch-status" name="status" value={form.status} onChange={update}><option>Upcoming</option><option>Active</option><option>Completed</option></select>
    <label htmlFor="batch-desc">Description (optional)</label><textarea id="batch-desc" name="desc" maxLength="500" rows="3" value={form.desc || ''} onChange={update} />
    {error && <p className="err" role="alert">{error}</p>}
    <div className="btns justify-end mt-4"><button type="button" onClick={onClose}>Cancel</button><button className="p" disabled={saving}>{batch ? 'Save changes' : 'Create batch'}</button></div>
  </form></Modal>;
}

function CourseForm({ course, onClose, onSave }) {
  const [form, setForm] = useState(() => course ? { ...course } : { name: '', cat: 'Technical', desc: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try { await onSave(form); onClose(); }
    catch (saveError) { setError(errorText(saveError, 'Could not save this course. Check the details and try again.')); }
    finally { setSaving(false); }
  }
  return <Modal onClose={onClose}><form className="mb" role="dialog" aria-modal="true" aria-label={course ? 'Edit course' : 'Create course'} onSubmit={submit}>
    <h2>{course ? 'Edit course' : 'Create course'}</h2>
    <label htmlFor="course-name">Course name</label><input id="course-name" name="name" maxLength="120" required value={form.name || ''} onChange={update} placeholder="e.g. AI & ML Engineering" />
    <label htmlFor="course-category">Category</label><select id="course-category" name="cat" value={form.cat} onChange={update}><option>Technical</option><option>Non-Technical</option></select>
    <label htmlFor="course-desc">Description (optional)</label><textarea id="course-desc" name="desc" maxLength="500" rows="3" value={form.desc || ''} onChange={update} />
    {error && <p className="err" role="alert">{error}</p>}
    <div className="btns justify-end mt-4"><button type="button" onClick={onClose}>Cancel</button><button className="p" disabled={saving}>{course ? 'Save changes' : 'Create course'}</button></div>
  </form></Modal>;
}

function StudentForm({ student, onClose, onSave }) {
  const [form, setForm] = useState(() => student ? { name: student.name, email: student.email, trk: student.track || '', status: student.status, att: String(student.attendance) } : { name: '', email: '', trk: '', status: 'Active', att: '100', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const next = { ...form, name: String(data.get('name') || ''), email: String(data.get('email') || ''), trk: String(data.get('trk') || ''), status: String(data.get('status') || form.status), att: String(data.get('att') || form.att), password: String(data.get('password') || ''), confirmPassword: String(data.get('confirmPassword') || '') };
    setForm(next);
    if (!student) {
      if (!passwordOk(next.password)) { setError(passwordRule); return; }
      if (next.password !== next.confirmPassword) { setError('The two passwords do not match.'); return; }
    }
    setSaving(true);
    try { await onSave(next); onClose(); }
    catch (saveError) { setError(errorText(saveError, 'Could not save this student. Check the details and try again.')); }
    finally { setSaving(false); }
  }
  return <Modal onClose={onClose}><form className="mb" role="dialog" aria-modal="true" aria-label={student ? 'Edit student' : 'Add student'} onSubmit={submit}>
    <h2>{student ? 'Edit student' : 'Add student'}</h2>
    <label htmlFor="student-name">Full name</label><input id="student-name" name="name" maxLength="120" required value={form.name} onChange={update} />
    <label htmlFor="student-email">Email</label><input id="student-email" name="email" type="email" maxLength="254" required value={form.email} onChange={update} />
    <label htmlFor="student-track">Learning track</label><input id="student-track" name="trk" maxLength="120" value={form.trk} onChange={update} />
    <label htmlFor="student-status">Status</label><select id="student-status" name="status" value={form.status} onChange={update}><option>Active</option><option>Pending Fee</option><option>Pending Verification</option><option>On Leave</option><option>Graduated</option></select>
    {!student && <>
      <label htmlFor="student-password">Initial password</label><input id="student-password" name="password" type="password" autoComplete="new-password" required value={form.password} onChange={update} />
      <label htmlFor="student-confirm">Confirm password</label><input id="student-confirm" name="confirmPassword" type="password" autoComplete="new-password" required value={form.confirmPassword} onChange={update} />
      <p className="note">{passwordRule} The student uses this password to sign in. A welcome email is sent before this form finishes.</p>
    </>}
    {student && <><label htmlFor="student-attendance">Attendance (%)</label><input id="student-attendance" name="att" type="number" min="0" max="100" required value={form.att} onChange={update} /></>}
    {error && <p className="err" role="alert">{error}</p>}
    <div className="btns justify-end mt-4"><button type="button" onClick={onClose}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Saving…' : student ? 'Save changes' : 'Add student'}</button></div>
  </form></Modal>;
}

const money = (amount) => `$${Number(amount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const statusTone = (status) => status === 'Active' || status === 'Graduated' ? 'ok' : /Pending|Leave/.test(status) ? 'wn' : '';

function StudentProfile({ studentId, onClose, onEdit, go }) {
  const [student, setStudent] = useState(null);
  const [error, setError] = useState('');
  const titleId = `student-profile-${React.useId()}`;
  useEffect(() => {
    let live = true;
    adminApi.student(studentId)
      .then((record) => { if (live) setStudent(record); })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load this student profile.')); });
    return () => { live = false; };
  }, [studentId]);
  const paid = student?.invoices.filter((invoice) => invoice.status === 'Paid').reduce((sum, invoice) => sum + Number(invoice.amount || 0), 0) || 0;
  const due = student?.invoices.filter((invoice) => invoice.status !== 'Paid').reduce((sum, invoice) => sum + Number(invoice.amount || 0), 0) || 0;
  const attendanceTone = student ? (student.attendance >= 90 ? 'ok' : student.attendance >= 75 ? 'wn' : 'er') : '';
  function openModule(event, moduleId) {
    if (!go) return;
    event.preventDefault();
    onClose();
    go('module', { id: moduleId });
  }
  return <Modal onClose={onClose}><section className="mb sp" role="dialog" aria-modal="true" aria-labelledby={titleId}>
    <header className="sp-hero">
      <Avatar name={student?.name || 'Student'} size="large" />
      <div className="sp-identity">
        <div className="sp-title-row">
          <h2 id={titleId}>{student?.name || 'Student profile'}</h2>
          {student && <span className={`pill ${statusTone(student.status)}`}>{student.status}</span>}
        </div>
        {student && <p className="sp-meta">
          <span><Icon name="mail" className="i" aria-hidden="true" />{student.email}</span>
          <span className="mono"><Icon name="badge" className="i" aria-hidden="true" />{student.code || student.id}</span>
        </p>}
      </div>
      <button type="button" className="sp-close" aria-label="Close profile" onClick={onClose}><Icon name="close" className="i" aria-hidden="true" /></button>
    </header>

    {error && <p className="err" role="alert">{error}</p>}
    {student && <div className="sp-body">
      <div className="sp-stats">
        <div className={`sp-stat is-${attendanceTone}`}>
          <span className="sp-stat-label"><Icon name="how_to_reg" className="i" aria-hidden="true" />Attendance</span>
          <b>{student.attendance}%</b>
          <span className="sp-meter" role="progressbar" aria-label="Attendance" aria-valuemin="0" aria-valuemax="100" aria-valuenow={student.attendance}><i style={{ width: `${Math.min(100, Math.max(0, student.attendance))}%` }} /></span>
        </div>
        <div className="sp-stat">
          <span className="sp-stat-label"><Icon name="menu_book" className="i" aria-hidden="true" />Modules</span>
          <b>{student.modules.length}</b>
          <small>{student.modules.length === 1 ? 'Enrolled module' : 'Enrolled modules'}</small>
        </div>
        <div className={`sp-stat${due > 0 ? ' is-wn' : ''}`}>
          <span className="sp-stat-label"><Icon name="payments" className="i" aria-hidden="true" />Outstanding</span>
          <b>{money(due)}</b>
          <small>{money(paid)} paid</small>
        </div>
      </div>

      <dl className="sp-facts">
        <div><dt>Learning track</dt><dd>{student.track || 'Not assigned'}</dd></div>
        <div><dt>Added on</dt><dd className="mono">{student.added || '—'}</dd></div>
      </dl>

      <section className="sp-section" aria-labelledby={`${titleId}-modules`}>
        <h3 id={`${titleId}-modules`}>Enrolled modules <span className="sp-count">{student.modules.length}</span></h3>
        {student.modules.length ? <ul className="sp-list">
          {student.modules.map((module) => <li key={module.id}>
            <a className="sp-row" href={`/admin/module/${encodeURIComponent(module.id)}`} onClick={(event) => openModule(event, module.id)}>
              <span className="sp-row-icon"><Icon name="menu_book" className="i" aria-hidden="true" /></span>
              <span className="sp-row-copy"><b>{module.name}</b><small>{module.path}</small></span>
              <Icon name="chevron_right" className="i sp-row-arrow" aria-hidden="true" />
            </a>
          </li>)}
        </ul> : <p className="sp-empty">Not enrolled in any module yet.</p>}
      </section>

      <section className="sp-section" aria-labelledby={`${titleId}-invoices`}>
        <h3 id={`${titleId}-invoices`}>Invoices <span className="sp-count">{student.invoices.length}</span></h3>
        {student.invoices.length ? <ul className="sp-list">
          {student.invoices.map((invoice) => <li className="sp-row" key={invoice.id}>
            <span className="sp-row-icon"><Icon name="receipt_long" className="i" aria-hidden="true" /></span>
            <span className="sp-row-copy"><b>{invoice.title}</b><small className="mono">{invoice.id} · {invoice.date}</small></span>
            <span className="sp-amount">{money(invoice.amount)}</span>
            <span className={`pill ${invoice.status === 'Paid' ? 'ok' : 'wn'}`}>{invoice.status}</span>
          </li>)}
        </ul> : <p className="sp-empty">No invoices issued.</p>}
      </section>
    </div>}

    <div className="btns sp-foot">
      <span className="note">The student signs in with the initial password set when the account was created.</span>
      {student && onEdit && <button type="button" onClick={() => onEdit(student)}><Icon name="edit" className="i" aria-hidden="true" />Edit student</button>}
      <button type="button" className="p" onClick={onClose}>Done</button>
    </div>
  </section></Modal>;
}

function TeacherForm({ teacher, onClose, onSave }) {
  const [form, setForm] = useState(() => teacher ? { ...teacher, password: '', confirmPassword: '' } : { name: '', email: '', role: 'Instructor', spec: '', type: 'Full-time', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const next = {
      ...form,
      name: String(data.get('name') || '').trim(),
      email: String(data.get('email') || '').trim(),
      role: String(data.get('role') || '').trim(),
      spec: String(data.get('spec') || '').trim(),
      type: String(data.get('type') || form.type),
      password: String(data.get('password') || ''),
      confirmPassword: String(data.get('confirmPassword') || '')
    };
    setForm(next);
    if (!next.name || !next.email || !next.role || !next.spec) { setError('Fill in the teacher name, email, role, and specialization.'); return; }
    if (!teacher || next.password || next.confirmPassword) {
      if (!passwordOk(next.password)) { setError(passwordRule); return; }
      if (next.password !== next.confirmPassword) { setError('The two passwords do not match.'); return; }
    }
    setSaving(true);
    try { await onSave(next); onClose(); }
    catch (saveError) { setError(errorText(saveError, 'Could not save this teacher. Check the details and try again.')); }
    finally { setSaving(false); }
  }
  return <Modal onClose={onClose} closeOnBackdrop={!saving}><form className="mb" role="dialog" aria-modal="true" aria-label={teacher ? 'Edit teacher' : 'Add teacher'} onSubmit={submit}>
    <h2>{teacher ? 'Edit teacher' : 'Add new teacher'}</h2>
    {error && <p className="err" role="alert">{error}</p>}
    {saving && <p className="note" role="status">{teacher ? 'Saving teacher changes…' : 'Creating the teacher and sending the welcome email. This can take a few seconds.'}</p>}
    <label htmlFor="teacher-name">Full name</label><input id="teacher-name" name="name" maxLength="120" required value={form.name} onChange={update} disabled={saving} />
    <label htmlFor="teacher-email">Email</label><input id="teacher-email" name="email" type="email" maxLength="254" required value={form.email} onChange={update} disabled={saving} />
    <label htmlFor="teacher-role">Role</label><input id="teacher-role" name="role" maxLength="100" required value={form.role} onChange={update} disabled={saving} />
    <label htmlFor="teacher-spec">Specialization</label><input id="teacher-spec" name="spec" maxLength="120" required value={form.spec} onChange={update} disabled={saving} />
    <label htmlFor="teacher-type">Type</label><select id="teacher-type" name="type" value={form.type} onChange={update} disabled={saving}><option>Full-time</option><option>Visiting</option></select>
    <label htmlFor="teacher-password">{teacher ? 'New password' : 'Initial password'}</label><input id="teacher-password" name="password" type="password" autoComplete="new-password" required={!teacher} value={form.password} onChange={update} disabled={saving} />
    <label htmlFor="teacher-confirm">{teacher ? 'Confirm new password' : 'Confirm password'}</label><input id="teacher-confirm" name="confirmPassword" type="password" autoComplete="new-password" required={!teacher} value={form.confirmPassword} onChange={update} disabled={saving} />
    <p className="note">{teacher ? `${passwordRule} Leave both password fields blank to keep the current password.` : `${passwordRule} The teacher uses this password to sign in. A welcome email is sent before this form finishes.`}</p>
    <div className="btns justify-end mt-4"><button type="button" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="p" disabled={saving}>{saving ? (teacher ? 'Saving…' : 'Creating…') : teacher ? 'Save changes' : 'Add teacher'}</button></div>
  </form></Modal>;
}

function TeacherSchedule({ teacher, onClose }) {
  const [schedule, setSchedule] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    adminApi.sessions()
      .then((sessions) => { if (live) setSchedule(sessions.filter((session) => session.date >= today() && session.teacherName === teacher.name)); })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load upcoming classes.')); });
    return () => { live = false; };
  }, [teacher]);
  return <Modal onClose={onClose}><section className="mb" role="dialog" aria-modal="true" aria-label={`${teacher.name} live classes`}>
    <h2>{teacher.name} · Live classes</h2>{error && <p className="err" role="alert">{error}</p>}
    {schedule.map((session) => <div className="item" key={session.id}><span className="mono">{session.date} {session.time}</span><div className="grow"><b>{session.topic}</b><span className="note">{session.modulePath} · {session.mins} minutes</span></div></div>)}
    {!schedule.length && !error && <p className="note">No upcoming live classes.</p>}
    <div className="btns justify-end mt-4"><button onClick={onClose}>Close</button></div>
  </section></Modal>;
}

function Teachers({ go }) {
  const [teachers, setTeachers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [moduleCount, setModuleCount] = useState(0);
  const [filter, setFilter] = useState('All');
  const [specialization, setSpecialization] = useState('All');
  const [sort, setSort] = useState(false);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [scheduleTeacher, setScheduleTeacher] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function refresh() {
    try {
      const [nextTeachers, nextSessions, batches] = await Promise.all([adminApi.teachers(), adminApi.sessions(), adminApi.batches()]);
      setTeachers(nextTeachers);
      setSessions(nextSessions);
      setModuleCount(batches.reduce((total, batch) => total + (batch.modules || 0), 0));
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load teachers. Refresh and try again.')); }
  }
  useEffect(() => { refresh(); }, []);
  const specs = [...new Set(teachers.map((teacher) => teacher.spec).filter(Boolean))].sort();
  let visible = teachers.filter((teacher) => (filter === 'All' || teacher.type === filter) &&
    (specialization === 'All' || teacher.spec === specialization) &&
    `${teacher.name} ${teacher.spec} ${teacher.email} ${teacher.fid}`.toLowerCase().includes(search.toLowerCase()));
  if (sort) visible = [...visible].sort((a, b) => a.name.localeCompare(b.name));
  const coverage = teachers.reduce((count, teacher) => count + teacher.modules.length, 0);
  const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const thisWeek = sessions.filter((session) => session.date >= today() && session.date <= weekEnd).length;
  const saveTeacher = async (form) => {
    if (editing) {
      await adminApi.updateTeacher(editing.id, { name: form.name, email: form.email, role: form.role, spec: form.spec, type: form.type });
      if (form.password) {
        const result = await adminApi.setTeacherPassword(editing.id, { password: form.password, confirmPassword: form.confirmPassword });
        setNotice(result.message || 'Teacher updated and password changed.');
      } else setNotice('Teacher updated.');
    } else {
      const created = await adminApi.createTeacher({
        name: form.name, email: form.email, password: form.password, confirmPassword: form.confirmPassword,
        jobTitle: form.role, specialty: form.spec, employmentType: form.type
      });
      setNotice(created.message || 'Teacher created. The welcome email was sent.');
    }
    setEditing(null); setCreating(false); await refresh();
  };
  async function setActive() {
    try {
      const result = await adminApi.setTeacherActive(confirm.id, !confirm.active);
      setConfirm(null);
      setNotice(result.message || 'Teacher status updated.');
      await refresh();
    } catch (actionError) { setError(errorText(actionError, 'Could not update teacher status. Reassign their modules and try again.')); }
  }
  const days = [0, 1].map((offset) => {
    const date = new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    return { date, title: offset ? 'Tomorrow’s classes' : 'Today’s classes', items: sessions.filter((session) => session.date === date) };
  });
  return <>
    <PageHead title="Teachers & Faculty" subtitle="Manage instructors and the modules they teach." action={<><button onClick={() => setScheduleTeacher({ name: 'Faculty guidelines' })}>Faculty guidelines</button><button className="p" onClick={() => setCreating(true)}>Add new teacher</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[['Active faculty', teachers.filter((teacher) => teacher.active).length, 'Lead instructors'], ['Modules staffed', `${coverage} / ${moduleCount}`, 'Have an assigned teacher'], ['Live classes this week', thisWeek, 'Classes scheduled']].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div><div className="note">{note}</div></section>)}</div>
    <div className="flex justify-between gap-3 flex-wrap items-center">
      <div className="tabs">{[['All', 'All Instructors'], ['Full-time', 'Full-time'], ['Visiting', 'Visiting Experts']].map(([value, label]) => <button key={value} className={filter === value ? 'on' : ''} onClick={() => setFilter(value)}>{label} ({teachers.filter((teacher) => value === 'All' || teacher.type === value).length})</button>)}</div>
      <div className="btns"><select aria-label="Filter by specialization" value={specialization} onChange={(event) => setSpecialization(event.target.value)}><option>All</option>{specs.map((spec) => <option key={spec}>{spec}</option>)}</select><input aria-label="Search teachers" placeholder="Search teachers…" value={search} onChange={(event) => setSearch(event.target.value)} /><button onClick={() => setSort((value) => !value)}>Sort{sort ? ' ✓' : ''}</button></div>
    </div>
    <section className="card tbl"><table><thead><tr><th>Instructor</th><th>Specialization & role</th><th>Assigned modules</th><th>Email</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {visible.map((teacher) => <tr key={teacher.id}><td><b>{teacher.name}</b><div className="note mono">{teacher.fid}</div></td><td>{teacher.role}<div className="note">{teacher.spec}</div></td><td>{teacher.modules.length ? teacher.modules.map((module) => <button className="pill" key={module.id} onClick={() => go('module', { id: module.id })}>{module.name}</button>) : <span className="note">None</span>}</td><td className="mono">{teacher.email}</td><td><span className={`pill ${teacher.active ? 'ok' : 'er'}`}>{teacher.active ? 'Active' : 'Inactive'}</span></td><td><div className="btns"><button onClick={() => setEditing(teacher)}>Edit</button><button onClick={() => setScheduleTeacher(teacher)}>View live classes</button><button className={teacher.active ? 'd' : ''} onClick={async () => { setError(''); if (teacher.active) setConfirm({ id: teacher.id, name: teacher.name, active: true }); else { try { const result = await adminApi.setTeacherActive(teacher.id, true); setNotice(result.message || 'Teacher activated.'); await refresh(); } catch (actionError) { setError(errorText(actionError, 'Could not activate this teacher.')); } } }}>{teacher.active ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}
      {!visible.length && <tr><td colSpan="6" className="empty">No instructors match those filters.</td></tr>}
    </tbody></table></section>
    <PageHead title="Upcoming live classes" subtitle="Today and tomorrow’s instructor-led schedule." />
    <div className="two">{days.map((day) => <section className="card" key={day.date}><div className="ch"><h2>{day.title}</h2><span className="mono note">{day.date}</span></div>{day.items.map((session) => <div className="item" key={session.id}><span className="mono">{session.time}</span><div className="grow"><b>{session.teacherName || 'No teacher assigned'}</b><span className="note">{session.topic} · {session.modulePath}</span></div></div>)}{!day.items.length && <p className="note">No live classes.</p>}</section>)}</div>
    {creating && <TeacherForm onClose={() => setCreating(false)} onSave={saveTeacher} />}
    {editing && <TeacherForm teacher={editing} onClose={() => setEditing(null)} onSave={saveTeacher} />}
    {scheduleTeacher?.id && <TeacherSchedule teacher={scheduleTeacher} onClose={() => setScheduleTeacher(null)} />}
    {scheduleTeacher && !scheduleTeacher.id && <Modal onClose={() => setScheduleTeacher(null)}><section className="mb" role="dialog" aria-label="Faculty guidelines"><h2>Faculty guidelines</h2><p>1. Start live classes on time and record them.</p><p>2. Mark attendance within 24 hours.</p><p>3. Grade assignments within 5 working days.</p><p>4. Report student concerns to the Admin team.</p><button onClick={() => setScheduleTeacher(null)}>Close</button></section></Modal>}
    {confirm && <ConfirmAction title="Deactivate teacher?" message={`Do you want to deactivate ${confirm.name}? They will lose access to the Teacher Portal. Reassign their modules first.`} confirmLabel="Deactivate teacher" onClose={() => setConfirm(null)} action={setActive} error={error} />}
  </>;
}

function Students({ go }) {
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [profileId, setProfileId] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function refresh() {
    try {
      const [nextStudents, nextBatches] = await Promise.all([adminApi.students(), adminApi.batches()]);
      setStudents(nextStudents);
      setBatches(nextBatches);
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load students. Refresh and try again.')); }
  }
  useEffect(() => { refresh(); }, []);
  const filtered = students.filter((student) =>
    (statusFilter === 'All' || student.status === statusFilter) &&
    (batchFilter === 'All' || student.modules.some((module) => module.batchId === batchFilter)) &&
    `${student.name} ${student.email} ${student.code || ''} ${student.track}`.toLowerCase().includes(search.toLowerCase()));
  const enrolled = (student) => student.modules.length > 0;
  const noModule = students.filter((student) => !enrolled(student)).length;
  const pending = students.filter((student) => student.status === 'Pending Verification').length;
  async function saveStudent(form) {
    if (editing) {
      await adminApi.updateStudent(editing.id, { name: form.name, email: form.email, track: form.trk, status: form.status, attendance: Number(form.att) });
      setNotice('Student updated.');
    } else {
      const created = await adminApi.createStudent({
        name: form.name, email: form.email, password: form.password, confirmPassword: form.confirmPassword,
        track: form.trk, status: form.status
      });
      setNotice(created.message || 'Student created. The welcome email was sent.');
    }
    setEditing(null); setCreating(false); await refresh();
  }
  async function removeStudent() {
    try {
      const result = await adminApi.deleteStudent(confirm.id);
      setConfirm(null);
      setNotice(result.message || 'Student deleted.');
      await refresh();
    } catch (deleteError) { setError(errorText(deleteError, 'Could not delete this student.')); }
  }
  async function approveStudent() {
    try {
      const result = await adminApi.approveStudent(confirm.id);
      setConfirm(null);
      setNotice(result.message || 'Student approved.');
      await refresh();
    } catch (approveError) { setError(errorText(approveError, 'Could not approve this student.')); }
  }
  function exportCsv() {
    const rows = [['ID', 'Name', 'Email', 'Modules', 'Status', 'Attendance'], ...filtered.map((student) => [student.code || student.id, student.name, student.email, student.modules.map((module) => module.path).join(' | '), student.status, student.attendance])];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'students.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 0);
  }
  return <>
    <PageHead title="Students Directory" subtitle="Student records. Open a module to enroll students into it." action={<><a className="btn" href="/student">Student Portal</a><button onClick={exportCsv}>Export CSV</button><button className="p" onClick={() => setCreating(true)}>Add student</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[['Total students', students.length, 'Records'], ['Not enrolled yet', noModule, 'In no module'], ['Pending verification', pending, 'Requires approval']].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div><div className="note">{note}</div></section>)}</div>
    <section className="card flex flex-wrap items-center gap-3 mb-4 p-14">
      <label className="sr-only" htmlFor="students-batch-filter">Filter by batch</label><select id="students-batch-filter" value={batchFilter} onChange={(event) => setBatchFilter(event.target.value)}><option value="All">All batches</option>{batches.map((batch) => <option value={batch.id} key={batch.id}>Batch {batch.num}</option>)}</select>
      <label className="sr-only" htmlFor="students-status-filter">Filter by status</label><select id="students-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option><option>Active</option><option>Pending Fee</option><option>Pending Verification</option><option>On Leave</option><option>Graduated</option></select>
      <label className="sr-only" htmlFor="students-search">Search students</label><input id="students-search" placeholder="Search name, email or ID…" value={search} onChange={(event) => setSearch(event.target.value)} />
      <span className="note ml-auto">Showing {filtered.length} of {students.length}</span>
      <button className="l" onClick={() => { setBatchFilter('All'); setStatusFilter('All'); setSearch(''); }}>Reset</button>
    </section>
    <section className="card tbl"><table><thead><tr><th>Student</th><th>ID</th><th>Email</th><th>Modules</th><th>Added</th><th>Attendance</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {filtered.map((student) => <tr key={student.id}><td><b>{student.name}</b><div className="note">{student.track || '—'}</div></td><td className="mono">{student.code || student.id}</td><td className="note">{student.email}</td><td>{student.modules.slice(0, 2).map((module) => <span className="pill" key={module.id}>{module.name}</span>)}{student.modules.length > 2 && <span className="note">+{student.modules.length - 2}</span>}{!student.modules.length && <span className="note">None</span>}</td><td className="mono">{student.added || '—'}</td><td><span className={`pill ${student.attendance < 90 ? 'wn' : 'ok'}`}>{student.attendance}%</span></td><td><span className={`pill ${student.status === 'Active' ? 'ok' : /Pending|Leave/.test(student.status) ? 'wn' : ''}`}>{student.status}</span></td><td><div className="btns">{student.status === 'Pending Verification' && <button className="p" onClick={() => { setError(''); setConfirm({ type: 'approve', id: student.id, name: student.name }); }}>Approve</button>}<button onClick={() => setProfileId(student.id)}>Profile</button><button onClick={() => setEditing(student)}>Edit</button><button className="d" onClick={() => { setError(''); setConfirm({ type: 'delete', id: student.id, name: student.name, modules: student.modules.length }); }}>Delete</button></div></td></tr>)}
      {!filtered.length && <tr><td colSpan="8" className="empty">{students.length ? 'No students match these filters.' : 'No students yet. Add the first student.'}</td></tr>}
    </tbody></table></section>
    {creating && <StudentForm onClose={() => setCreating(false)} onSave={saveStudent} />}
    {editing && <StudentForm student={editing} onClose={() => setEditing(null)} onSave={saveStudent} />}
    {profileId && <StudentProfile studentId={profileId} go={go} onClose={() => setProfileId('')}
      onEdit={(student) => { setProfileId(''); setEditing(students.find((item) => item.id === student.id) || student); }} />}
    {confirm?.type === 'delete' && <ConfirmAction title="Delete student?" message={`Do you want to delete ${confirm.name}${confirm.modules ? ` and remove them from ${confirm.modules} module(s)` : ''}? Their submissions, quiz attempts, attendance entries, messages, and enrollments will also be deleted. This cannot be undone.`} onClose={() => setConfirm(null)} action={removeStudent} error={error} />}
    {confirm?.type === 'approve' && <ConfirmAction title="Approve student?" message={`Do you want to approve ${confirm.name} and activate their student account?`} confirmLabel="Approve student" onClose={() => setConfirm(null)} action={approveStudent} error={error} />}
  </>;
}

function Batches({ go }) {
  const [batches, setBatches] = useState([]);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function refresh() {
    try { setBatches(await adminApi.batches()); setError(''); }
    catch (loadError) { setError(errorText(loadError, 'Could not load batches. Refresh and try again.')); }
  }
  useEffect(() => { refresh(); }, []);
  const filtered = batches.filter((batch) => (filter === 'All' || batch.status === filter) &&
    `batch ${batch.num} ${batch.name || ''} ${batch.desc || ''}`.toLowerCase().includes(search.toLowerCase()));
  const summary = batches.reduce((totals, batch) => ({ courses: totals.courses + batch.courses, modules: totals.modules + batch.modules, students: totals.students + batch.students }), { courses: 0, modules: 0, students: 0 });
  const nextNum = Math.max(0, ...batches.map((item) => item.num), 0) + 1;
  async function saveBatch(form) {
    if (editing) await adminApi.updateBatch(editing.id, form);
    else await adminApi.createBatch(form);
    setCreating(false); setEditing(null); setNotice(editing ? 'Batch updated.' : 'Batch created.'); await refresh();
  }
  async function removeBatch() {
    try { await adminApi.deleteBatch(deleting.id); setDeleting(null); setNotice('Batch deleted.'); await refresh(); }
    catch (deleteError) { setError(errorText(deleteError, 'Could not delete this batch. Remove dependent records and try again.')); }
  }
  return <>
    <PageHead title="Batches" subtitle="Create batches and manage their courses, modules, teachers, and students." action={<button className="p" onClick={() => setCreating(true)}>Create batch</button>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[
      ['Batches', batches.length, `${batches.filter((batch) => batch.status === 'Active').length} active · ${batches.filter((batch) => batch.status === 'Upcoming').length} upcoming`],
      ['Courses', summary.courses, 'Across all batches'], ['Modules', summary.modules, 'Across all courses'], ['Enrolled students', summary.students, 'Enrollment counts across batches']
    ].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div><div className="note">{note}</div></section>)}</div>
    <div className="tabs">{['All', 'Active', 'Upcoming', 'Completed'].map((status) => <button key={status} className={filter === status ? 'on' : ''} onClick={() => setFilter(status)}>{status}{status === 'All' ? ' Batches' : ''}{status === 'All' ? ` (${batches.length})` : ` (${batches.filter((batch) => batch.status === status).length})`}</button>)}</div>
    <section className="card tbl"><div className="ch"><h2>Batch directory</h2><input className="max-w-sm" aria-label="Search batches" placeholder="Search batches…" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      <table><thead><tr><th>Batch</th><th>Start date</th><th>Courses</th><th>Modules</th><th>Students</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {filtered.map((batch) => <tr key={batch.id}><td><button className="l" onClick={() => go('batch', { id: batch.id })}><b>Batch {batch.num}</b></button><div className="note">{batch.name || '—'}</div></td><td className="mono">{batch.start || '—'}</td><td>{batch.courses}</td><td>{batch.modules}</td><td>{batch.students}</td><td><span className={`pill ${batch.status === 'Active' ? 'ok' : batch.status === 'Upcoming' ? 'wn' : ''}`}>{batch.status}</span></td><td><div className="btns"><button onClick={() => go('batch', { id: batch.id })}>Details</button><button onClick={() => setEditing(batch)}>Edit</button><button className="d" onClick={() => { setError(''); setDeleting(batch); }}>Delete</button></div></td></tr>)}
        {!filtered.length && <tr><td colSpan="7" className="empty">{batches.length ? 'No batches match this filter.' : 'No batches yet. Create your first batch.'}</td></tr>}
      </tbody></table>
    </section>
    {creating && <BatchForm nextNum={nextNum} onClose={() => setCreating(false)} onSave={saveBatch} />}
    {editing && <BatchForm batch={editing} onClose={() => setEditing(null)} onSave={saveBatch} />}
    {deleting && <ConfirmAction title="Delete batch?" message={`Do you want to delete Batch ${deleting.num}${deleting.name ? ` · ${deleting.name}` : ''}? Batches with courses cannot be deleted.`} onClose={() => setDeleting(null)} action={removeBatch} error={error} />}
  </>;
}

function BatchDetail({ batchId, go }) {
  const [batch, setBatch] = useState(null);
  const [filter, setFilter] = useState('All');
  const [editing, setEditing] = useState(false);
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [deletingCourse, setDeletingCourse] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function refresh() {
    try { setBatch(await adminApi.batch(batchId)); setError(''); }
    catch (loadError) { setError(errorText(loadError, 'Could not load this batch.')); }
  }
  useEffect(() => { refresh(); }, [batchId]);
  async function removeCourse() {
    try { await adminApi.deleteCourse(deletingCourse.id); setDeletingCourse(null); setNotice('Course deleted.'); await refresh(); }
    catch (deleteError) { setError(errorText(deleteError, 'Could not delete this course. Remove its modules first.')); }
  }
  if (!batch) return <><PageHead title="Batch unavailable" subtitle={error || 'Loading batch…'} />{error && <div className="alert" role="alert">{error}<button className="l" onClick={() => go('batches')}>Back to batches</button></div>}</>;
  const courses = batch.courses.filter((course) => filter === 'All' || course.cat === filter);
  return <>
    <div className="crumbs"><button className="l" onClick={() => go('batches')}>Batches</button><span className="sep">›</span><span>Batch {batch.num}</span></div>
    <PageHead title={`Batch ${batch.num}`} subtitle={`${batch.name || ''}${batch.name && batch.desc ? ' · ' : ''}${batch.desc || ''}`} action={<><span className={`pill ${batch.status === 'Active' ? 'ok' : batch.status === 'Upcoming' ? 'wn' : ''}`}>{batch.status}</span><button onClick={() => setEditing(true)}>Edit batch</button><button className="p" onClick={() => setCreatingCourse(true)}>Create course</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[['Start date', batch.start || '—', `Batch ${batch.num}`], ['Courses', batch.courses.length, `${batch.courses.filter((course) => course.cat === 'Technical').length} technical · ${batch.courses.filter((course) => course.cat === 'Non-Technical').length} non-technical`], ['Modules', batch.modules, 'In this batch'], ['Students', batch.students, 'Enrolled in at least one module']].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div><div className="note">{note}</div></section>)}</div>
    <div className="tabs">{['All', 'Technical', 'Non-Technical'].map((category) => <button key={category} className={filter === category ? 'on' : ''} onClick={() => setFilter(category)}>{category === 'All' ? 'All Courses' : category}{category === 'All' ? ` (${batch.courses.length})` : ` (${batch.courses.filter((course) => course.cat === category).length})`}</button>)}</div>
    <section className="card tbl"><table><thead><tr><th>Course</th><th>Category</th><th>Modules</th><th>Students</th><th>Actions</th></tr></thead><tbody>
      {courses.map((course) => <tr key={course.id}><td><button className="l" onClick={() => go('course', { id: course.id })}><b>{course.name}</b></button><div className="note">{course.desc || '—'}</div></td><td><span className="pill">{course.cat}</span></td><td>{course.modules}</td><td>{course.students}</td><td><div className="btns"><button onClick={() => go('course', { id: course.id })}>Open</button><button onClick={() => setEditingCourse(course)}>Edit</button><button className="d" onClick={() => { setError(''); setDeletingCourse(course); }}>Delete</button></div></td></tr>)}
      {!courses.length && <tr><td colSpan="5" className="empty">{batch.courses.length ? 'No courses in this category.' : 'No courses yet. Create the first course whenever you are ready.'}</td></tr>}
    </tbody></table></section>
    {editing && <BatchForm batch={batch} onClose={() => setEditing(false)} onSave={async (form) => { await adminApi.updateBatch(batch.id, form); setEditing(false); setNotice('Batch updated.'); await refresh(); }} />}
    {creatingCourse && <CourseForm onClose={() => setCreatingCourse(false)} onSave={async (form) => { await adminApi.createCourse(batch.id, form); setCreatingCourse(false); setNotice('Course created.'); await refresh(); }} />}
    {editingCourse && <CourseForm course={editingCourse} onClose={() => setEditingCourse(null)} onSave={async (form) => { await adminApi.updateCourse(editingCourse.id, form); setEditingCourse(null); setNotice('Course updated.'); await refresh(); }} />}
    {deletingCourse && <ConfirmAction title="Delete course?" message={`Delete “${deletingCourse.name}”? Courses with modules cannot be deleted.`} onClose={() => setDeletingCourse(null)} action={removeCourse} error={error} />}
  </>;
}

function ModuleForm({ module, onClose, onSave }) {
  const [form, setForm] = useState(() => module ? { name: module.name, desc: module.desc || '', cap: module.cap || '' } : { name: '', desc: '', cap: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try { await onSave(form); onClose(); }
    catch (saveError) { setError(errorText(saveError, 'Could not save this module. Check the details and try again.')); }
    finally { setSaving(false); }
  }
  return <Modal onClose={onClose}><form className="mb" role="dialog" aria-modal="true" aria-label={module ? 'Edit module' : 'Create module'} onSubmit={submit}>
    <h2>{module ? 'Edit module' : 'Create module'}</h2>
    <label htmlFor="module-name">Module name</label><input id="module-name" name="name" maxLength="120" required value={form.name} onChange={update} />
    <label htmlFor="module-cap">Capacity (blank means unlimited)</label><input id="module-cap" name="cap" type="number" min="1" value={form.cap} onChange={update} />
    <label htmlFor="module-desc">Description (optional)</label><textarea id="module-desc" name="desc" maxLength="500" rows="3" value={form.desc} onChange={update} />
    {error && <p className="err" role="alert">{error}</p>}
    <div className="btns justify-end mt-4"><button type="button" onClick={onClose}>Cancel</button><button className="p" disabled={saving}>{module ? 'Save changes' : 'Create module'}</button></div>
  </form></Modal>;
}

function ModuleDetail({ moduleId, go }) {
  const [module, setModule] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [editing, setEditing] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [selected, setSelected] = useState([]);
  const [sessionForm, setSessionForm] = useState(false);
  const [sessionFields, setSessionFields] = useState({ topic: '', date: today(), time: '10:00', mins: '90', link: '' });
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function refresh() {
    try {
      const [current, nextTeachers, nextStudents, nextSessions] = await Promise.all([
        adminApi.module(moduleId), adminApi.teachers(), adminApi.students(), adminApi.sessions()
      ]);
      setModule(current);
      setTeachers(nextTeachers.filter((teacher) => teacher.active));
      setStudents(nextStudents);
      setSessions(nextSessions.filter((session) => session.section === moduleId));
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load this module.')); }
  }
  useEffect(() => { refresh(); }, [moduleId]);
  async function removeEnrollment() {
    try { await adminApi.unenroll(moduleId, confirm.studentId); setConfirm(null); setNotice('Student removed from the module.'); await refresh(); }
    catch (actionError) { setError(errorText(actionError, 'Could not remove this student from the module.')); }
  }
  async function saveEnrollments(event) {
    event.preventDefault();
    try { const result = await adminApi.enroll(moduleId, selected); setEnrolling(false); setSelected([]); setNotice(result.message || 'Students enrolled.'); await refresh(); }
    catch (saveError) { setError(errorText(saveError, 'Could not enroll these students. Check module capacity.')); }
  }
  async function saveSession(event) {
    event.preventDefault();
    try {
      await adminApi.scheduleSession({ ...sessionFields, section: moduleId, mins: Number(sessionFields.mins) });
      setSessionForm(false);
      setSessionFields({ topic: '', date: today(), time: '10:00', mins: '90', link: '' });
      setNotice('Class scheduled.');
      await refresh();
    } catch (saveError) { setError(errorText(saveError, 'Could not schedule this class. Check the time and teacher schedule.')); }
  }
  async function removeSession() {
    try { await adminApi.deleteSession(confirm.id); setConfirm(null); setNotice('Class cancelled.'); await refresh(); }
    catch (actionError) { setError(errorText(actionError, 'Could not cancel this class.')); }
  }
  async function removeModule() {
    try { await adminApi.deleteModule(moduleId); setConfirm(null); go('course', { id: module.course.id }); }
    catch (actionError) { setError(errorText(actionError, 'Could not delete this module.')); }
  }
  if (!module) return <><PageHead title="Module unavailable" subtitle={error || 'Loading module…'} />{error && <div className="alert" role="alert">{error}<button className="l" onClick={() => go('batches')}>Back to batches</button></div>}</>;
  const notEnrolled = students.filter((student) => !module.roster.some((row) => row.id === student.id));
  const updateSessionField = (event) => setSessionFields((current) => ({ ...current, [event.target.name]: event.target.value }));
  return <>
    <div className="crumbs"><button className="l" onClick={() => go('batches')}>Batches</button><span className="sep">›</span><button className="l" onClick={() => go('batch', { id: module.batch.id })}>Batch {module.batch.num}</button><span className="sep">›</span><button className="l" onClick={() => go('course', { id: module.course.id })}>{module.course.name}</button><span className="sep">›</span><span>{module.name}</span></div>
    <PageHead title={module.name} subtitle={`${module.course.name} · ${module.course.cat}${module.desc ? ` · ${module.desc}` : ''}`} action={<><button onClick={() => setEditing(true)}>Edit module</button><button onClick={() => setSessionForm(true)}>Add class</button><button className="p" onClick={() => setEnrolling(true)}>Enroll students</button><button className="d" onClick={() => setConfirm({ type: 'module' })}>Delete module</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[['Enrolled', module.students, module.cap ? `${Math.max(0, module.cap - module.students)} seats left of ${module.cap}` : 'No capacity limit'], ['Teacher', module.teacher?.name || 'Unassigned', module.teacher?.email || 'Assign an instructor'], ['Upcoming classes', sessions.filter((session) => session.date >= today()).length, 'Scheduled live classes']].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big big-compact">{value}</div><div className="note">{note}</div></section>)}</div>
    <section className="card flex justify-between items-center gap-4 flex-wrap"><div><h2>Assigned teacher</h2><p className="note">{module.teacher ? `${module.teacher.spec} · ${module.teacher.email}` : 'No teacher assigned yet.'}</p></div><div className="btns"><label htmlFor="module-teacher" className="sr-only">Assign teacher</label><select id="module-teacher" value={module.teacher?.id || ''} onChange={async (event) => { try { await adminApi.assignTeacher(moduleId, event.target.value); setNotice('Teacher assignment saved.'); await refresh(); } catch (assignError) { setError(errorText(assignError, 'Could not assign this teacher.')); } }}><option value="">Unassigned</option>{teachers.map((teacher) => <option value={teacher.id} key={teacher.id}>{teacher.name} · {teacher.modules.length} modules</option>)}</select></div></section>
    <section className="card tbl"><div className="ch"><h2>Enrolled students</h2><span className="note">{module.students} students</span></div><table><thead><tr><th>Student</th><th>ID</th><th>Email</th><th>Status</th><th>Enrolled</th><th></th></tr></thead><tbody>
      {module.roster.map((student) => <tr key={student.id}><td><b>{student.name}</b></td><td className="mono">{student.code || student.id}</td><td>{student.email}</td><td><span className={`pill ${student.status === 'Active' ? 'ok' : 'wn'}`}>{student.status}</span></td><td>{student.enrolled}</td><td><button className="d" onClick={() => setConfirm({ type: 'enrollment', studentId: student.id, studentName: student.name })}>Remove</button></td></tr>)}
      {!module.roster.length && <tr><td colSpan="6" className="empty">No students enrolled. Use Enroll students to add specific students.</td></tr>}
    </tbody></table></section>
    <section className="card tbl"><div className="ch"><h2>Live classes</h2><button onClick={() => setSessionForm(true)}>Add class</button></div><table><thead><tr><th>Date & time</th><th>Topic</th><th>Duration</th><th>Join link</th><th></th></tr></thead><tbody>
      {sessions.map((session) => <tr key={session.id}><td className="mono">{session.date} · {session.time}</td><td><b>{session.topic}</b></td><td>{session.mins} min</td><td>{session.link ? <a className="lk" href={session.link} target="_blank" rel="noopener noreferrer">Join link</a> : <span className="note">No link</span>}</td><td><button className="d" onClick={() => setConfirm({ type: 'session', id: session.id, topic: session.topic, date: session.date, time: session.time })}>Cancel class</button></td></tr>)}
      {!sessions.length && <tr><td colSpan="5" className="empty">No live classes scheduled for this module.</td></tr>}
    </tbody></table></section>
    {editing && <ModuleForm module={module} onClose={() => setEditing(false)} onSave={async (form) => { await adminApi.updateModule(moduleId, form); setEditing(false); setNotice('Module updated.'); await refresh(); }} />}
    {enrolling && <Modal onClose={() => setEnrolling(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Enroll students" onSubmit={saveEnrollments}><h2>Enroll students · {module.name}</h2><p className="note">{module.cap ? `Capacity ${module.students}/${module.cap}` : 'No capacity limit'}. Students are explicitly selected for this module.</p><div className="meeting-audience">{notEnrolled.map((student) => <label className="meeting-choice" key={student.id}><input type="checkbox" checked={selected.includes(student.id)} onChange={() => setSelected((current) => current.includes(student.id) ? current.filter((id) => id !== student.id) : [...current, student.id])} /><span><b>{student.name}</b><small>{student.code || student.id} · {student.email} · {student.status}</small></span></label>)}{!notEnrolled.length && <p className="note">Every student is already enrolled.</p>}</div>{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end"><button type="button" onClick={() => setEnrolling(false)}>Cancel</button><button className="p" disabled={!selected.length}>Enroll selected</button></div></form></Modal>}
    {sessionForm && <Modal onClose={() => setSessionForm(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Add live class" onSubmit={saveSession}><h2>Add live class</h2><label htmlFor="live-topic">Topic</label><input id="live-topic" name="topic" maxLength="120" required value={sessionFields.topic} onChange={updateSessionField} /><div className="f"><div><label htmlFor="live-date">Date</label><input id="live-date" name="date" type="date" min={today()} required value={sessionFields.date} onChange={updateSessionField} /></div><div><label htmlFor="live-time">Start time</label><input id="live-time" name="time" type="time" required value={sessionFields.time} onChange={updateSessionField} /></div><div><label htmlFor="live-mins">Duration (min)</label><input id="live-mins" name="mins" type="number" min="1" max="600" required value={sessionFields.mins} onChange={updateSessionField} /></div></div><label htmlFor="live-link">Meeting link (optional)</label><input id="live-link" name="link" type="url" value={sessionFields.link} onChange={updateSessionField} placeholder="https://" />{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end"><button type="button" onClick={() => setSessionForm(false)}>Cancel</button><button className="p">Schedule class</button></div></form></Modal>}
    {confirm?.type === 'module' && <ConfirmAction title="Delete module?" message={`Delete “${module.name}”? It cannot be deleted while students remain enrolled. Its classes, learning materials, assignments, quizzes, attendance, and related work will also be deleted.`} onClose={() => setConfirm(null)} action={removeModule} error={error} />}
    {confirm?.type === 'enrollment' && <ConfirmAction title="Remove student?" message={`Remove ${confirm.studentName} from ${module.name}? Their existing class records will remain.`} confirmLabel="Remove student" onClose={() => setConfirm(null)} action={removeEnrollment} error={error} />}
    {confirm?.type === 'session' && <ConfirmAction title="Cancel live class?" message={`Cancel “${confirm.topic}” scheduled for ${confirm.date} at ${confirm.time}?`} confirmLabel="Cancel class" onClose={() => setConfirm(null)} action={removeSession} error={error} />}
  </>;
}

function CourseDetail({ courseId, go }) {
  const [course, setCourse] = useState(null);
  const [editing, setEditing] = useState(false);
  const [creatingModule, setCreatingModule] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function refresh() {
    try { setCourse(await adminApi.course(courseId)); setError(''); }
    catch (loadError) { setError(errorText(loadError, 'Could not load this course.')); }
  }
  useEffect(() => { refresh(); }, [courseId]);
  if (!course) return <><PageHead title="Course unavailable" subtitle={error || 'Loading course…'} />{error && <div className="alert" role="alert">{error}<button className="l" onClick={() => go('batches')}>Back to batches</button></div>}</>;
  return <>
    <div className="crumbs"><button className="l" onClick={() => go('batches')}>Batches</button><span className="sep">›</span><button className="l" onClick={() => go('batch', { id: course.batch.id })}>Batch {course.batch.num}</button><span className="sep">›</span><span>{course.name}</span></div>
    <PageHead title={course.name} subtitle={course.desc || 'No description.'} action={<><span className="pill">{course.cat}</span><button onClick={() => setEditing(true)}>Edit course</button><button className="p" onClick={() => setCreatingModule(true)}>Create module</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[['Modules', course.modules.length, 'In this course'], ['Students', course.students, 'Enrolled in at least one module'], ['Without a teacher', course.modules.filter((module) => !module.teacher).length, 'Modules to staff']].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div><div className="note">{note}</div></section>)}</div>
    <section className="card tbl"><div className="ch"><h2>Modules</h2></div>
      <table><thead><tr><th>Module</th><th>Teacher</th><th>Students</th><th>Actions</th></tr></thead><tbody>
        {course.modules.map((module) => <tr key={module.id}><td><button className="l" onClick={() => go('module', { id: module.id })}><b>{module.name}</b></button><div className="note">{module.desc || '—'}</div></td><td>{module.teacherName || <span className="note">Unassigned</span>}</td><td>{module.students}{module.cap ? ` / ${module.cap}` : ' (no limit)'}</td><td><button onClick={() => go('module', { id: module.id })}>Manage</button></td></tr>)}
        {!course.modules.length && <tr><td colSpan="4" className="empty">No modules yet. Create the first module for this course.</td></tr>}
      </tbody></table>
    </section>
    {editing && <CourseForm course={course} onClose={() => setEditing(false)} onSave={async (form) => { await adminApi.updateCourse(course.id, form); setEditing(false); setNotice('Course updated.'); await refresh(); }} />}
    {creatingModule && <ModuleForm onClose={() => setCreatingModule(false)} onSave={async (form) => { const module = await adminApi.createModule(course.id, form); setCreatingModule(false); await refresh(); go('module', { id: module.id }); }} />}
  </>;
}

export { BatchForm, CourseForm, ConfirmAction, StudentForm, StudentProfile, TeacherForm, TeacherSchedule, Teachers, Students, Batches, BatchDetail, ModuleForm, ModuleDetail, CourseDetail };
