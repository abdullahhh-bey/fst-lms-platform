import { React, useEffect, useState, Modal, PageHead, Skeleton, errorText } from './shared.jsx';
import { teacherApi } from '../../../lib/teacherApi.js';
import ChatPanel from '../../../components/ChatPanel.jsx';

function Announcements() {
  const [data, setData] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);
  const [fields, setFields] = useState({ section: '', subj: '', msg: '' });
  async function refresh() {
    try {
      const next = await teacherApi.announcements();
      setData(next);
      setFields((current) => ({ ...current, section: current.section || next.sections[0]?.id || '' }));
      setError('');
    } catch (loadError) { setError(loadError.message || 'Could not load announcements.'); }
  }
  useEffect(() => { refresh(); }, []);
  async function submit(event) {
    event.preventDefault();
    if (posting) return;
    setError('');
    setPosting(true);
    try {
      await teacherApi.postAnnouncement(fields);
      setShowForm(false);
      setFields((current) => ({ ...current, subj: '', msg: '' }));
      await refresh();
    } catch (postError) { setError(errorText(postError, 'Could not post announcement.')); }
    finally { setPosting(false); }
  }
  if (!data && !error) return <Skeleton lines={4} label="Loading announcements" />;
  if (!data) return <><PageHead title="Announcements" subtitle={error} /><div className="alert" role="alert">{error}</div></>;
  return (
    <>
      <PageHead title="Announcements" subtitle="Read Admin updates and share announcements with your module students." action={data.sections.length > 0 && <button className="p" onClick={() => setShowForm(true)}>Post announcement</button>} />
      {error && <div className="alert" role="alert">{error}</div>}
      <section className="card">
        {data.items.map((item) => <article className="ann" key={item.id}><div className="meta"><b>{item.subj}</b><span className={`pill ${item.from === 'Admin' ? '' : 'ok'}`}>{item.from === 'Admin' ? 'From Admin' : `You${item.sectionName ? ` · ${item.sectionName}` : ''}`}</span><span className="note ml-auto">{new Date(item.t).toLocaleString()}</span></div><p>{item.msg}</p></article>)}
        {!data.items.length && <div className="empty">No announcements yet.</div>}
      </section>
      {showForm && <Modal onClose={() => !posting && setShowForm(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Post announcement" onSubmit={submit}><h2>Post announcement</h2><label htmlFor="announcement-module">Module</label><select id="announcement-module" value={fields.section} disabled={posting} onChange={(event) => setFields({ ...fields, section: event.target.value })}>{data.sections.map((section) => <option value={section.id} key={section.id}>{section.name}</option>)}</select><label htmlFor="announcement-title">Subject</label><input id="announcement-title" maxLength="120" required disabled={posting} value={fields.subj} onChange={(event) => setFields({ ...fields, subj: event.target.value })} /><label htmlFor="announcement-message">Message</label><textarea id="announcement-message" rows="5" maxLength="2000" required disabled={posting} value={fields.msg} onChange={(event) => setFields({ ...fields, msg: event.target.value })} />{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end mt-4"><button type="button" disabled={posting} onClick={() => setShowForm(false)}>Cancel</button><button className="p" disabled={posting}>{posting ? 'Posting…' : 'Post announcement'}</button></div></form></Modal>}
    </>
  );
}

function Messages() {
  const [channel, setChannel] = useState('students');
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  async function loadStudents(keepId = selectedId) {
    const rows = await teacherApi.conversations();
    setConversations(rows);
    if (keepId && keepId !== 'admin') {
      const next = await teacherApi.conversation(keepId);
      setSelectedId(keepId);
      setThread(next);
    }
  }

  useEffect(() => {
    let live = true;
    teacherApi.conversations()
      .then((rows) => { if (live) { setConversations(rows); setLoading(false); } })
      .catch((loadError) => { if (live) { setError(loadError.message || 'Could not load student messages.'); setLoading(false); } });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (channel === 'students') loadStudents(selectedId).catch(() => {});
      else teacherApi.adminConversation().then(setThread).catch(() => {});
    }, 5000);
    return () => window.clearInterval(timer);
  }, [channel, selectedId]);

  async function selectChannel(next) {
    setChannel(next);
    setThread(null);
    setSelectedId('');
    setText('');
    setSearch('');
    setError('');
    try {
      if (next === 'students') setConversations(await teacherApi.conversations());
      else { setThread(await teacherApi.adminConversation()); setSelectedId('admin'); }
    } catch (loadError) { setError(loadError.message || 'Could not load messages.'); }
  }

  async function openConversation(id) {
    setError('');
    try {
      const next = await teacherApi.conversation(id);
      setSelectedId(id);
      setThread(next);
      setConversations(await teacherApi.conversations());
    } catch (loadError) { setError(loadError.message || 'Could not open this conversation.'); }
  }

  async function send() {
    if (sending) return;
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setError('');
    try {
      if (channel === 'admin') await teacherApi.sendAdminMessage({ body });
      else await teacherApi.sendMessage(selectedId, { body });
      setText('');
      if (channel === 'admin') setThread(await teacherApi.adminConversation());
      else await openConversation(selectedId);
    } catch (sendError) { setError(errorText(sendError, 'Could not send this message.')); }
    finally { setSending(false); }
  }

  if (loading) return <Skeleton lines={4} label="Loading messages" />;

  const contacts = channel === 'admin'
    ? [{ id: 'admin', name: 'Admin team', preview: thread?.messages?.at(-1)?.body || 'Private Admin conversation', at: thread?.messages?.at(-1)?.at, unread: 0, detail: 'Private Admin conversation' }]
    : conversations
      .filter((item) => `${item.student.name} ${item.last?.body || ''} ${item.sections.join(' ')}`.toLowerCase().includes(search.toLowerCase()))
      .map((item) => ({
        id: item.student.id,
        name: item.student.name,
        preview: item.last?.body || item.sections.join(', '),
        at: item.last?.at,
        unread: item.unread,
        detail: item.sections.join(', ')
      }));

  return (
    <>
      <PageHead title="Messages" subtitle="Private messages with your students and the Admin team." />
      {error && <div className="alert" role="alert">{error}</div>}
      <ChatPanel
        contacts={contacts}
        selectedId={selectedId}
        onSelect={(id) => channel === 'admin' ? null : openConversation(id)}
        search={channel === 'students' ? search : ''}
        onSearch={channel === 'students' ? setSearch : undefined}
        title={channel === 'admin' ? 'Admin team' : thread?.student?.name}
        subtitle={channel === 'admin' ? 'Private Admin conversation' : (thread?.sections || []).join(', ')}
        messages={(thread?.messages || []).map((message) => ({ id: message.id, body: message.body, at: message.at, mine: message.from === 'teacher' }))}
        emptyList={channel === 'students' ? 'No enrolled student conversations.' : 'No Admin conversation.'}
        emptyThread="Choose a conversation to start messaging."
        draft={text}
        onDraft={setText}
        onSend={send}
        sending={sending}
        onBack={() => { setSelectedId(''); setThread(null); }}
        tabs={<div className="tabs"><button type="button" className={channel === 'students' ? 'on' : ''} onClick={() => selectChannel('students')}>Students</button><button type="button" className={channel === 'admin' ? 'on' : ''} onClick={() => selectChannel('admin')}>Admin</button></div>}
      />
    </>
  );
}

export { Announcements, Messages };
