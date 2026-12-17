import { React, useEffect, useState, Icon, LMS, toggleTheme, Avatar, ConfirmDialog, ConfirmAction, CountUp, ErrorBox, Modal, PageHead, Skeleton, AreaChart, Sparkline, CommandPalette, PortalMenus, errorText, pageNames, routes, navGroups, pageGroups, today, monthlySeries } from './shared.jsx';

function LiveClasses({ go }) {
  const [sessions, setSessions] = useState([]);
  const [modules, setModules] = useState([]);
  const [form, setForm] = useState({ topic: '', section: '', date: today(), time: '10:00', mins: '90', link: '' });
  const [showForm, setShowForm] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  function refresh() {
    try {
      setSessions(LMS.adminSessions());
      const options = LMS.adminBatches().flatMap((batch) => LMS.adminBatch(batch.id).courses.flatMap((course) =>
        LMS.adminCourse(course.id).modules.map((module) => ({ ...module, courseName: course.name, batchNum: batch.num }))));
      setModules(options);
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load live classes.')); }
  }
  useEffect(() => { refresh(); }, []);
  function create(event) {
    event.preventDefault();
    try { LMS.adminScheduleSession(form); setShowForm(false); setForm({ topic: '', section: '', date: today(), time: '10:00', mins: '90', link: '' }); refresh(); }
    catch (saveError) { setError(errorText(saveError, 'Could not schedule this class. Check the module, date, and teacher’s schedule.')); }
  }
  function cancel() {
    try { LMS.adminDeleteSession(confirm.id); setConfirm(null); refresh(); }
    catch (deleteError) { setError(errorText(deleteError, 'Could not cancel this class.')); }
  }
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const active = sessions.filter((session) => session.date >= today());
  const past = sessions.filter((session) => session.date < today());
  return <>
    <PageHead title="Live Classes" subtitle="Schedule and manage instructor-led classes across all courses." action={<button className="p" onClick={() => { setError(''); setShowForm(true); }}>Schedule class</button>} />
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="grid">{[['Upcoming classes', active.length, 'Today and future'], ['Today', active.filter((session) => session.date === today()).length, 'Scheduled for today'], ['Past classes', past.length, 'Previous sessions']].map(([label, count, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{count}</div><div className="note">{note}</div></section>)}</div>
    <section className="card tbl"><div className="ch"><h2>Upcoming</h2><span className="note">Classes are grouped by their module and teacher.</span></div><table><thead><tr><th>Date & time</th><th>Class</th><th>Course / module</th><th>Teacher</th><th>Duration</th><th>Actions</th></tr></thead><tbody>
      {active.map((session) => <tr key={session.id}><td className="mono">{session.date}<div>{session.time}</div></td><td><b>{session.topic}</b></td><td>{session.modulePath || 'Unassigned module'}</td><td>{session.teacherName || <span className="note">Unassigned</span>}</td><td>{session.mins} min</td><td><div className="btns"><button onClick={() => go('module', { id: session.section })}>Open module</button><button className="d" onClick={() => setConfirm(session)}>Cancel</button></div></td></tr>)}
      {!active.length && <tr><td className="empty" colSpan="6">No upcoming live classes. Schedule one to get started.</td></tr>}
    </tbody></table></section>
    <section className="card tbl"><div className="ch"><h2>Past classes</h2></div><table><thead><tr><th>Date & time</th><th>Class</th><th>Course / module</th><th>Teacher</th><th>Duration</th><th></th></tr></thead><tbody>
      {past.map((session) => <tr key={session.id}><td className="mono">{session.date}<div>{session.time}</div></td><td>{session.topic}</td><td>{session.modulePath}</td><td>{session.teacherName || 'Unassigned'}</td><td>{session.mins} min</td><td><button onClick={() => go('module', { id: session.section })}>Open module</button></td></tr>)}
      {!past.length && <tr><td className="empty" colSpan="6">Past classes will appear here.</td></tr>}
    </tbody></table></section>
    {showForm && <Modal onClose={() => setShowForm(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Schedule live class" onSubmit={create}><h2>Schedule a live class</h2>
      <label htmlFor="admin-live-topic">Topic</label><input id="admin-live-topic" name="topic" maxLength="120" required value={form.topic} onChange={update} />
      <label htmlFor="admin-live-section">Course module</label><select id="admin-live-section" name="section" required value={form.section} onChange={update}><option value="">Choose a module</option>{modules.map((module) => <option key={module.id} value={module.id}>{module.courseName} · {module.name} · {module.teacherName || 'No teacher assigned'}</option>)}</select>
      <div className="f"><div><label htmlFor="admin-live-date">Date</label><input id="admin-live-date" name="date" type="date" min={today()} required value={form.date} onChange={update} /></div><div><label htmlFor="admin-live-time">Start time</label><input id="admin-live-time" name="time" type="time" required value={form.time} onChange={update} /></div><div><label htmlFor="admin-live-mins">Duration (min)</label><input id="admin-live-mins" name="mins" type="number" min="1" max="600" required value={form.mins} onChange={update} /></div></div>
      <label htmlFor="admin-live-link">Meeting link (optional)</label><input id="admin-live-link" name="link" type="url" placeholder="https://" value={form.link} onChange={update} />
      {error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end"><button type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="p">Schedule class</button></div>
    </form></Modal>}
    {confirm && <ConfirmAction title="Cancel live class?" message={`Cancel “${confirm.topic}” scheduled for ${confirm.date} at ${confirm.time}?`} confirmLabel="Cancel class" onClose={() => setConfirm(null)} action={cancel} error={error} />}
  </>;
}

function MeetingForm({ onClose, onCreated }) {
  const [options, setOptions] = useState({ courses: [], teachers: [] });
  const [courseIds, setCourseIds] = useState([]);
  const [teacherIds, setTeacherIds] = useState([]);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({ title: '', date: today(), time: '10:00', mins: '30' });
  useEffect(() => {
    try { setOptions(LMS.adminMeetingOptions()); }
    catch (loadError) { setError(loadError.message || 'Could not load meeting audiences.'); }
  }, []);

  function toggle(value, current, setCurrent) {
    setCurrent(current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  }
  function update(event) {
    setFields((current) => ({ ...current, [event.target.name]: event.target.value }));
  }
  function submit(event) {
    event.preventDefault();
    setError('');
    try {
      LMS.adminCreateMeeting({ ...fields, courses: courseIds, teachers: teacherIds });
      onCreated();
    } catch (createError) {
      setError(errorText(createError, 'Could not create meeting. Check the details and audience.'));
    }
  }

  return (
    <Modal onClose={onClose}>
      <form className="mb" role="dialog" aria-modal="true" aria-label="Create Admin meeting" onSubmit={submit}>
        <h2>Create meeting</h2>
        <p className="note">Select courses to invite their enrolled students, and/or select teachers or faculty. Admin meetings record participant history only; they do not create class attendance.</p>
        <fieldset className="meeting-audience">
          <legend>Students in courses</legend>
          {options.courses.map((course) => <label className="meeting-choice" key={course.id}><input type="checkbox" checked={courseIds.includes(course.id)} onChange={() => toggle(course.id, courseIds, setCourseIds)} /><span><b>{course.name}</b><small>{course.batchName}</small></span></label>)}
          {!options.courses.length && <p className="note">No courses available.</p>}
        </fieldset>
        <fieldset className="meeting-audience">
          <legend>Teachers and faculty</legend>
          {options.teachers.map((teacher) => <label className="meeting-choice" key={teacher.id}><input type="checkbox" checked={teacherIds.includes(teacher.id)} onChange={() => toggle(teacher.id, teacherIds, setTeacherIds)} /><span><b>{teacher.name}</b><small>{teacher.role}</small></span></label>)}
          {!options.teachers.length && <p className="note">No active teachers available.</p>}
        </fieldset>
        <label htmlFor="admin-meeting-title">Meeting title</label><input id="admin-meeting-title" name="title" maxLength="120" required value={fields.title} onChange={update} />
        <div className="f">
          <div><label htmlFor="admin-meeting-date">Date</label><input id="admin-meeting-date" name="date" type="date" min={today()} required value={fields.date} onChange={update} /></div>
          <div><label htmlFor="admin-meeting-time">Time</label><input id="admin-meeting-time" name="time" type="time" required value={fields.time} onChange={update} /></div>
          <div className="w"><label htmlFor="admin-meeting-duration">Duration (minutes)</label><input id="admin-meeting-duration" name="mins" type="number" min="15" max="240" required value={fields.mins} onChange={update} /></div>
        </div>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="btns justify-end mt-4"><button type="button" onClick={onClose}>Cancel</button><button className="p">Create meeting</button></div>
      </form>
    </Modal>
  );
}

function HistoryDialog({ meetingId, onClose }) {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    try { setHistory(LMS.adminMeetingHistory(meetingId)); }
    catch (loadError) { setError(loadError.message || 'Could not load participant history.'); }
  }, [meetingId]);
  return (
    <Modal onClose={onClose}>
      <section className="mb" role="dialog" aria-modal="true" aria-label="Meeting participant history">
        <h2>Participant history</h2>
        {error && <p className="err" role="alert">{error}</p>}
        {history && <>
          <p className="note">{history.meeting.title} · Join history only; no attendance record is created.</p>
          <div className="meeting-history">{history.participants.map((participant, index) => <article key={`${participant.role}-${participant.name}-${index}`}><b>{participant.name}</b><span className="note"> · {participant.role}</span>{participant.sessions.map((session, sessionIndex) => <div className="note" key={sessionIndex}>{new Date(session.joinedAt).toLocaleString()}{session.leftAt ? ` – left ${new Date(session.leftAt).toLocaleTimeString()}` : ' – currently in room'}</div>)}</article>)}{!history.participants.length && <p className="note">No one has joined this meeting yet.</p>}</div>
        </>}
        <div className="btns justify-end mt-18"><button type="button" onClick={onClose}>Close</button></div>
      </section>
    </Modal>
  );
}

function Meetings() {
  const [meetings, setMeetings] = useState(() => LMS.adminMeetings());
  const [showForm, setShowForm] = useState(false);
  const [historyId, setHistoryId] = useState('');
  const [cancelId, setCancelId] = useState('');
  const [error, setError] = useState('');
  function refresh() {
    try { setMeetings(LMS.adminMeetings()); setError(''); }
    catch (loadError) { setError(loadError.message || 'Could not load meetings. Refresh and try again.'); }
  }
  function open(meeting) {
    try {
      if (meeting.status === 'Scheduled') LMS.adminStartMeeting(meeting.id);
      else LMS.adminJoinMeeting(meeting.id);
      window.location.href = `/meeting?meeting=${encodeURIComponent(meeting.id)}&role=admin`;
    } catch (openError) { setError(openError.message || 'Could not open this meeting. Refresh and try again.'); }
  }
  function cancel() {
    try {
      LMS.adminCancelMeeting(cancelId);
      setCancelId('');
      refresh();
    } catch (cancelError) { setError(cancelError.message || 'Could not cancel this meeting.'); }
  }
  return (
    <>
      <PageHead title="Meetings" subtitle="Create meetings with students from one or more courses, teachers, and faculty." action={<button className="p" onClick={() => setShowForm(true)}>Create meeting</button>} />
      <div className="alert"><Icon name="info" className="i" />Demo rooms simulate meeting presence; no Zoom video or audio SDK is connected. Admin can open any room directly.</div>
      {error && <div className="alert" role="alert">{error}</div>}
      <section className="card tbl"><table><thead><tr><th>Meeting</th><th>Audience</th><th>Date & time</th><th>Duration</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
        {meetings.map((meeting) => <tr key={meeting.id}><td><b>{meeting.title}</b><div className="note">{meeting.organizerName}</div></td><td>{meeting.audienceLabel || 'Selected participants'}</td><td className="mono">{meeting.date} · {meeting.time}</td><td>{meeting.mins} min</td><td><span className={`pill ${meeting.status === 'Live' ? 'ok' : meeting.status === 'Scheduled' ? 'wn' : meeting.status === 'Cancelled' ? 'er' : ''}`}>{meeting.status}</span></td><td className="mono">{meeting.participantCount || 0}</td><td><div className="btns">{['Scheduled', 'Live'].includes(meeting.status) && <button className="p" onClick={() => open(meeting)}>{meeting.status === 'Live' ? 'Open room' : 'Start'}</button>}<button onClick={() => setHistoryId(meeting.id)}>Join history</button>{meeting.status === 'Scheduled' && <button className="d" onClick={() => setCancelId(meeting.id)}>Cancel</button>}</div></td></tr>)}
        {!meetings.length && <tr><td colSpan="7" className="empty">No meetings yet. Create one to invite a course’s students, teachers, or faculty.</td></tr>}
      </tbody></table></section>
      {showForm && <MeetingForm onClose={() => setShowForm(false)} onCreated={() => { setShowForm(false); refresh(); }} />}
      {historyId && <HistoryDialog meetingId={historyId} onClose={() => setHistoryId('')} />}
      {cancelId && <ConfirmDialog
        title="Cancel meeting?"
        message={`Do you want to cancel “${meetings.find((meeting) => meeting.id === cancelId)?.title}”?`}
        confirmLabel="Cancel meeting"
        cancelLabel="Keep meeting"
        onCancel={() => setCancelId('')}
        onConfirm={cancel}
      />}
    </>
  );
}

function Messages() {
  const [audience, setAudience] = useState('teachers');
  const [contacts, setContacts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [conversation, setConversation] = useState(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState({ teachers: 0, students: 0 });
  const [error, setError] = useState('');
  function loadContacts(kind = audience, currentId = selectedId) {
    try {
      const list = kind === 'students' ? LMS.adminStudentConversations() : LMS.adminConversations();
      setContacts(list);
      setUnread({ teachers: LMS.adminUnreadMessages(), students: LMS.adminUnreadStudentMessages() });
      if (currentId) {
        const detail = kind === 'students' ? LMS.adminStudentConversation(currentId) : LMS.adminConversation(currentId);
        setConversation(detail);
      } else setConversation(null);
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load messages. Refresh and try again.')); }
  }
  useEffect(() => { loadContacts(); }, []);
  function switchAudience(kind) {
    setAudience(kind); setSelectedId(''); setConversation(null); setDraft(''); loadContacts(kind, '');
  }
  function openConversation(id) {
    setSelectedId(id); setDraft(''); loadContacts(audience, id);
  }
  function send(event) {
    event.preventDefault();
    try {
      if (!draft.trim()) return setError('Write a message before sending.');
      if (audience === 'students') LMS.adminSendStudentMessage({ student: selectedId, body: draft });
      else LMS.adminSendMessage({ teacher: selectedId, body: draft });
      setDraft(''); loadContacts(audience, selectedId);
    } catch (sendError) { setError(errorText(sendError, 'Could not send this message. Check the message and try again.')); }
  }
  const contactKey = audience === 'students' ? 'student' : 'teacher';
  const visible = contacts.filter((thread) => `${thread[contactKey].name} ${thread[contactKey].email} ${thread.last?.body || ''}`.toLowerCase().includes(search.toLowerCase()));
  const peer = conversation?.[contactKey];
  return <>
    <PageHead title="Messages" subtitle="Private, one-to-one conversations with teachers and students." />
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="tabs" role="tablist" aria-label="Message recipients">
      <button role="tab" aria-selected={audience === 'teachers'} className={audience === 'teachers' ? 'on' : ''} onClick={() => switchAudience('teachers')}>Teachers {unread.teachers ? <span className="pill wn">{unread.teachers}</span> : ''}</button>
      <button role="tab" aria-selected={audience === 'students'} className={audience === 'students' ? 'on' : ''} onClick={() => switchAudience('students')}>Students {unread.students ? <span className="pill wn">{unread.students}</span> : ''}</button>
    </div>
    <div className="grid conversation-layout">
      <section className="card"><div className="ch"><div><h2>{audience === 'students' ? 'Students' : 'Teachers'}</h2><p className="note">Only you and the selected contact can see the conversation.</p></div></div>
        <label className="sr-only" htmlFor="message-search">Search contacts</label><input id="message-search" placeholder="Search contacts…" value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="msg-contact-list">{visible.map((thread) => {
          const contact = thread[contactKey];
          return <button className={`msg-contact ${contact.id === selectedId ? 'on' : ''}`} key={contact.id} onClick={() => openConversation(contact.id)}>
            <span className="av">{contact.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
            <span className="grow"><b>{contact.name}</b><span className="preview">{thread.last ? `${thread.last.from === 'admin' ? 'You: ' : ''}${thread.last.body}` : 'No messages yet · start a conversation'}</span></span>
            {thread.unread > 0 && <span className="ub">{thread.unread}</span>}
          </button>;
        })}{!visible.length && <p className="empty">{contacts.length ? 'No contacts match your search.' : 'No conversations available.'}</p>}</div>
      </section>
      <section className="card">
        {peer ? <>
          <div className="ch"><span className="av">{peer.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><div><h2>{peer.name}</h2><span className="note">{peer.email} · {audience === 'students' ? peer.status : peer.active ? 'Active teacher' : 'Inactive teacher'}</span></div></div>
          <div className="msg-thread">{conversation.messages.map((message) => <div className={`msg-bubble ${message.from === 'admin' ? 'me' : ''}`} key={message.id}><p>{message.body}</p><small>{new Date(message.at).toLocaleString()}</small></div>)}{!conversation.messages.length && <p className="empty">Start a private conversation with this {contactKey}.</p>}</div>
          <form className="msg-composer" onSubmit={send}><label className="sr-only" htmlFor="admin-message-reply">Message to {peer.name}</label><textarea id="admin-message-reply" rows="2" maxLength="2000" placeholder="Write a private message…" value={draft} onChange={(event) => setDraft(event.target.value)} /><button className="p">Send</button></form>
        </> : <div className="empty empty-spacious">Select a {contactKey} to read or start a private conversation.</div>}
      </section>
    </div>
  </>;
}

function Announcements() {
  const [items, setItems] = useState([]);
  const [batches, setBatches] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ subj: '', msg: '', aud: 'all' });
  const [error, setError] = useState('');
  function refresh() {
    try { setItems(LMS.adminAnnouncements()); setBatches(LMS.adminBatches()); setError(''); }
    catch (loadError) { setError(errorText(loadError, 'Could not load announcements.')); }
  }
  useEffect(() => { refresh(); }, []);
  function send(event) {
    event.preventDefault();
    try { LMS.adminCreateAnnouncement(form); setForm({ subj: '', msg: '', aud: 'all' }); setShowForm(false); refresh(); }
    catch (saveError) { setError(errorText(saveError, 'Could not send this announcement. Check the audience and message.')); }
  }
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  return <>
    <PageHead title="Announcements" subtitle="Broadcast notices to students, batches, or teachers." action={<button className="p" onClick={() => { setError(''); setShowForm(true); }}>Send announcement</button>} />
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="card">{items.map((announcement) => <article className="announcement" key={announcement.id}><div className="ch"><b>{announcement.subj}</b><span className="note mono">{new Date(announcement.t).toLocaleString()}</span></div><p>{announcement.msg}</p><span className="pill">{announcement.audience} · {announcement.n} recipients</span></article>)}{!items.length && <div className="empty">No announcements sent yet.</div>}</div>
    {showForm && <Modal onClose={() => setShowForm(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Send announcement" onSubmit={send}><h2>Send announcement</h2>
      <label htmlFor="announcement-subject">Subject</label><input id="announcement-subject" name="subj" maxLength="120" required value={form.subj} onChange={update} />
      <label htmlFor="announcement-audience">Audience</label><select id="announcement-audience" name="aud" value={form.aud} onChange={update}><option value="all">All students</option><option value="teachers">All teachers</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>Batch {batch.num}{batch.name ? ` · ${batch.name}` : ''}</option>)}</select>
      <label htmlFor="announcement-body">Message</label><textarea id="announcement-body" name="msg" rows="5" maxLength="2000" required value={form.msg} onChange={update} />
      {error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end"><button type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="p">Send announcement</button></div>
    </form></Modal>}
  </>;
}

export { LiveClasses, MeetingForm, HistoryDialog, Meetings, Messages, Announcements };
