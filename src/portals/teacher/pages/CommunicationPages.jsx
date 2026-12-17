import { React, useEffect, useState, Icon, LMS, toggleTheme, Avatar, Breadcrumbs, ConfirmDialog, CountUp, Empty, FormField, Modal, PageHead, SearchInput, Skeleton, Tabs, BrandPanel, CommandPalette, PortalMenus, errorText, pageNames, routes, navRoutes, today, esc } from './shared.jsx';

function Announcements() {
  const [data, setData] = useState(() => LMS.myAnnouncements());
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({ section: data.sections[0]?.id || '', subj: '', msg: '' });
  function refresh() {
    try { setData(LMS.myAnnouncements()); setError(''); }
    catch (loadError) { setError(loadError.message || 'Could not load announcements.'); }
  }
  function submit(event) {
    event.preventDefault();
    setError('');
    try {
      LMS.postAnnouncement(fields);
      setShowForm(false);
      setFields((current) => ({ ...current, subj: '', msg: '' }));
      refresh();
    } catch (postError) { setError(errorText(postError, 'Could not post announcement.')); }
  }
  return (
    <>
      <PageHead title="Announcements" subtitle="Read Admin updates and share announcements with your module students." action={data.sections.length > 0 && <button className="p" onClick={() => setShowForm(true)}>Post announcement</button>} />
      {error && <div className="alert" role="alert">{error}</div>}
      <section className="card">
        {data.items.map((item) => <article className="ann" key={item.id}><div className="meta"><b>{item.subj}</b><span className={`pill ${item.from === 'Admin' ? '' : 'ok'}`}>{item.from === 'Admin' ? 'From Admin' : `You${item.sectionName ? ` · ${item.sectionName}` : ''}`}</span><span className="note ml-auto">{new Date(item.t).toLocaleString()}</span></div><p>{item.msg}</p></article>)}
        {!data.items.length && <div className="empty">No announcements yet.</div>}
      </section>
      {showForm && <Modal onClose={() => setShowForm(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Post announcement" onSubmit={submit}><h2>Post announcement</h2><label htmlFor="announcement-module">Module</label><select id="announcement-module" value={fields.section} onChange={(event) => setFields({ ...fields, section: event.target.value })}>{data.sections.map((section) => <option value={section.id} key={section.id}>{section.name}</option>)}</select><label htmlFor="announcement-title">Subject</label><input id="announcement-title" maxLength="120" required value={fields.subj} onChange={(event) => setFields({ ...fields, subj: event.target.value })} /><label htmlFor="announcement-message">Message</label><textarea id="announcement-message" rows="5" maxLength="2000" required value={fields.msg} onChange={(event) => setFields({ ...fields, msg: event.target.value })} />{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end mt-4"><button type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="p">Post announcement</button></div></form></Modal>}
    </>
  );
}

function Messages() {
  const [channel, setChannel] = useState('students');
  const [conversations, setConversations] = useState(() => LMS.conversations());
  const [selectedId, setSelectedId] = useState('');
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  function selectChannel(next) {
    setChannel(next);
    setThread(null);
    setSelectedId('');
    setError('');
    if (next === 'students') {
      try { setConversations(LMS.conversations()); }
      catch (loadError) { setError(loadError.message || 'Could not load student messages.'); }
    } else {
      try { setThread(LMS.teacherAdminConversation()); setSelectedId('admin'); }
      catch (loadError) { setError(loadError.message || 'Could not load the Admin conversation.'); }
    }
  }
  function openConversation(id) {
    setError('');
    try {
      const next = LMS.conversation(id);
      setSelectedId(id);
      setThread(next);
      setConversations(LMS.conversations());
    } catch (loadError) { setError(loadError.message || 'Could not open this conversation.'); }
  }
  function send(event) {
    event.preventDefault();
    setError('');
    try {
      if (channel === 'admin') LMS.sendAdminMessage({ body: text });
      else LMS.sendMessage({ student: selectedId, body: text });
      setText('');
      if (channel === 'admin') setThread(LMS.teacherAdminConversation());
      else openConversation(selectedId);
      setConversations(LMS.conversations());
    } catch (sendError) { setError(errorText(sendError, 'Could not send this message.')); }
  }
  return (
    <>
      <PageHead title="Messages" subtitle="Private messages with your students and the Admin team." />
      <div className="tabs"><button className={channel === 'students' ? 'on' : ''} onClick={() => selectChannel('students')}>Students</button><button className={channel === 'admin' ? 'on' : ''} onClick={() => selectChannel('admin')}>Admin</button></div>
      {error && <div className="alert" role="alert">{error}</div>}
      <section className="card react-messages">
        {channel === 'students' && <aside className="react-message-list" aria-label="Student conversations">{conversations.map((item) => <button className={selectedId === item.student.id ? 'on' : ''} key={item.student.id} onClick={() => openConversation(item.student.id)}><b>{item.student.name}</b><span className="note">{item.last?.body || item.sections.join(', ')}</span>{item.unread > 0 && <span className="pill wn">{item.unread} unread</span>}</button>)}{!conversations.length && <p className="note">No enrolled student conversations.</p>}</aside>}
        <div className="react-message-thread">
          {!thread && channel === 'students' && <div className="empty">Choose a student conversation.</div>}
          {thread && <><div className="ch"><h2>{channel === 'admin' ? 'Admin team' : thread.student.name}</h2><span className="note">{channel === 'students' ? thread.sections.join(', ') : 'Private Admin conversation'}</span></div><div className="react-message-body">{thread.messages.map((message) => <article className={`react-message ${message.from === 'teacher' ? 'mine' : ''}`} key={message.id}><p>{message.body}</p><time className="note">{new Date(message.at).toLocaleString()}</time></article>)}{!thread.messages.length && <p className="note">No messages yet. Send a message to start the conversation.</p>}</div><form className="react-message-send" onSubmit={send}><textarea aria-label="Message" rows="3" maxLength="2000" required value={text} onChange={(event) => setText(event.target.value)} placeholder="Write a message…" /><button className="p">Send</button></form></>}
        </div>
      </section>
    </>
  );
}

export { Announcements, Messages };
