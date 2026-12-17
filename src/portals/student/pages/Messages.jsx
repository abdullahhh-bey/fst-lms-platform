import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useRef, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { Avatar, Empty, ErrorBox, PageHead, Skeleton } from '../../../components/index.jsx';
import { errorText } from '../helpers.js';
import { useNotify } from '../notify.jsx';

const LIMIT = 2000;

export function Messages() {
  const notify = useNotify();
  const [inbox, setInbox] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const bodyRef = useRef(null);

  function load(preferredId = selectedId) {
    try {
      const next = LMS.studentInbox();
      const id = preferredId || next[0]?.teacher.id || '';
      if (id) { setThread(LMS.studentConversation(id)); setSelectedId(id); }
      else { setSelectedId(''); setThread(null); }
      setInbox(LMS.studentInbox());
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load your messages.')); setInbox((current) => current || []); }
  }
  useEffect(() => { load(''); }, []);

  useEffect(() => {
    const element = bodyRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [thread?.messages.length, selectedId]);

  function send(event) {
    event?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true); setError('');
    try {
      LMS.studentSend({ teacher: selectedId, body });
      setText('');
      load(selectedId);
    } catch (sendError) {
      setError(errorText(sendError, 'Could not send this message.'));
      notify('Message not sent.', 'error');
    } finally { setSending(false); }
  }

  const onKeyDown = (event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) send(event); };

  if (!inbox) return <Skeleton lines={5} label="Loading messages" />;
  const unreadTotal = inbox.reduce((sum, item) => sum + item.unread, 0);

  return <>
    <PageHead title="Messages" subtitle={unreadTotal ? `${unreadTotal} unread message${unreadTotal === 1 ? '' : 's'}.` : 'Contact teachers in your modules or reply to the Admin team.'} />
    {error && <ErrorBox title="" message={error} />}
    {!inbox.length ? <Empty icon="forum" title="No conversations yet" description="Teachers assigned to your modules will appear here so you can message them." /> :
      <section className={`card student-chat ${thread ? 'has-thread' : ''}`}>
        <aside className="student-chat-list" aria-label="Conversations">
          {inbox.map((item) => <button className={`${selectedId === item.teacher.id ? 'on' : ''}${item.unread ? ' has-unread' : ''}`} key={item.teacher.id} onClick={() => load(item.teacher.id)}>
            <span className="student-chat-who"><Avatar name={item.teacher.name} size="small" /><b>{item.teacher.name}</b>{item.unread > 0 && <span className="pill wn">{item.unread}</span>}</span>
            <span className="note">{item.last?.body || item.sections.join(', ') || 'Private Admin conversation'}</span>
          </button>)}
        </aside>
        <div className="student-chat-thread">
          {thread ? <>
            <div className="ch"><div><h2>{thread.teacher.name}</h2><span className="note">{thread.sections.join(', ') || 'Private conversation'}</span></div><button className="l student-chat-back" onClick={() => { setThread(null); setSelectedId(''); }}>All conversations</button></div>
            <div className="student-chat-body" ref={bodyRef} role="log" aria-live="polite" aria-label={`Conversation with ${thread.teacher.name}`}>
              {thread.messages.map((message) => <article className={`student-message ${message.from === 'student' ? 'mine' : ''}`} key={message.id}>
                <p>{message.body}</p><time className="note">{new Date(message.at).toLocaleString()}</time>
              </article>)}
              {!thread.messages.length && <p className="student-chat-empty">No messages yet. Say hello to start the conversation.</p>}
            </div>
            <form className="student-chat-send" onSubmit={send}>
              <div className="student-compose">
                <textarea aria-label="Message" rows="3" maxLength={LIMIT} value={text} onKeyDown={onKeyDown} onChange={(event) => setText(event.target.value)} placeholder="Write a message…" />
                <div className="student-counter"><span className="note">Ctrl + Enter to send</span><span className={`note${text.length > LIMIT * 0.9 ? ' tone-wn' : ''}`}>{text.length} / {LIMIT}</span></div>
              </div>
              <button className="p" disabled={!text.trim() || sending}><Icon name="send" className="i" aria-hidden="true" />Send</button>
            </form>
          </> : <div className="student-chat-empty">Choose a conversation to view messages.</div>}
        </div>
      </section>}
  </>;
}
