import React, { useEffect, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { ErrorBox, PageHead, Skeleton } from '../../../components/index.jsx';
import ChatPanel from '../../../components/ChatPanel.jsx';
import { errorText } from '../helpers.js';
import { useNotify } from '../notify.jsx';

export function Messages() {
  const notify = useNotify();
  const [inbox, setInbox] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  function load(preferredId = selectedId) {
    try {
      const next = LMS.studentInbox();
      const id = preferredId || '';
      if (id) { setThread(LMS.studentConversation(id)); setSelectedId(id); }
      else { setSelectedId(''); setThread(null); }
      setInbox(LMS.studentInbox());
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load your messages.')); setInbox((current) => current || []); }
  }
  useEffect(() => { load(''); }, []);

  function send() {
    const body = text.trim();
    if (!body || sending || !selectedId) return;
    setSending(true);
    setError('');
    try {
      LMS.studentSend({ teacher: selectedId, body });
      setText('');
      load(selectedId);
    } catch (sendError) {
      setError(errorText(sendError, 'Could not send this message.'));
      notify('Message not sent.', 'error');
    } finally { setSending(false); }
  }

  if (!inbox) return <Skeleton lines={5} label="Loading messages" />;
  const unreadTotal = inbox.reduce((sum, item) => sum + item.unread, 0);
  const contacts = inbox
    .filter((item) => `${item.teacher.name} ${item.last?.body || ''} ${item.sections.join(' ')}`.toLowerCase().includes(search.toLowerCase()))
    .map((item) => ({
      id: item.teacher.id,
      name: item.teacher.name,
      preview: item.last?.body || item.sections.join(', ') || 'Private conversation',
      at: item.last?.at,
      unread: item.unread,
      detail: item.sections.join(', ')
    }));

  return <>
    <PageHead title="Messages" subtitle={unreadTotal ? `${unreadTotal} unread message${unreadTotal === 1 ? '' : 's'}.` : 'Contact teachers in your modules or reply to the Admin team.'} />
    {error && <ErrorBox title="" message={error} />}
    <ChatPanel
      contacts={contacts}
      selectedId={selectedId}
      onSelect={(id) => load(id)}
      search={search}
      onSearch={setSearch}
      title={thread?.teacher?.name}
      subtitle={thread?.sections?.join(', ') || 'Private conversation'}
      messages={(thread?.messages || []).map((message) => ({ id: message.id, body: message.body, at: message.at, mine: message.from === 'student' }))}
      emptyList="Teachers assigned to your modules will appear here."
      emptyThread="Choose a conversation to view messages."
      draft={text}
      onDraft={setText}
      onSend={send}
      sending={sending}
      onBack={() => { setThread(null); setSelectedId(''); }}
    />
  </>;
}
