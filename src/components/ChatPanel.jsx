import React, { useEffect, useRef } from 'react';
import { Avatar } from './index.jsx';
import { Icon } from './Icon.jsx';
import '../styles/chat.css';

const LIMIT = 2000;

function clock(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function dayLabel(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function ChatPanel({
  contacts = [],
  selectedId = '',
  onSelect,
  search = '',
  onSearch,
  searchPlaceholder = 'Search conversations',
  title = '',
  subtitle = '',
  messages = [],
  emptyList = 'No conversations yet.',
  emptyThread = 'Select a conversation to start messaging.',
  draft = '',
  onDraft,
  onSend,
  sending = false,
  placeholder = 'Write a message',
  onBack,
  tabs = null
}) {
  const bodyRef = useRef(null);
  const selected = contacts.find((item) => item.id === selectedId) || null;

  useEffect(() => {
    const node = bodyRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length, selectedId]);

  function submit(event) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    onSend?.();
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!draft.trim() || sending) return;
      onSend?.();
    }
  }

  let lastDay = '';

  return (
    <section className={`chat-shell${selectedId ? ' has-thread' : ''}`}>
      <aside className="chat-sidebar" aria-label="Conversations">
        {tabs}
        {onSearch && (
          <label className="chat-search">
            <Icon name="search" className="i" aria-hidden="true" />
            <input value={search} onChange={(event) => onSearch(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
          </label>
        )}
        <div className="chat-contact-list">
          {contacts.map((contact) => (
            <button
              type="button"
              key={contact.id}
              className={`chat-contact${contact.id === selectedId ? ' on' : ''}${contact.unread ? ' unread' : ''}`}
              onClick={() => onSelect(contact.id)}
            >
              <Avatar name={contact.name} size="small" />
              <span className="chat-contact-copy">
                <span className="chat-contact-top">
                  <b>{contact.name}</b>
                  <time>{clock(contact.at)}</time>
                </span>
                <span className="chat-contact-preview">{contact.preview || contact.detail || 'No messages yet'}</span>
              </span>
              {contact.unread > 0 && <span className="chat-unread">{contact.unread > 99 ? '99+' : contact.unread}</span>}
            </button>
          ))}
          {!contacts.length && <p className="chat-empty-list">{emptyList}</p>}
        </div>
      </aside>
      <div className="chat-thread">
        {selectedId ? (
          <>
            <header className="chat-thread-head">
              {onBack && <button type="button" className="chat-back" onClick={onBack} aria-label="Back to conversations"><Icon name="arrow_back" className="i" /></button>}
              <Avatar name={title || selected?.name || 'Chat'} size="small" />
              <div>
                <h2>{title || selected?.name}</h2>
                {subtitle && <p>{subtitle}</p>}
              </div>
            </header>
            <div className="chat-thread-body" ref={bodyRef} role="log" aria-live="polite" aria-label={`Conversation with ${title || selected?.name || 'contact'}`}>
              {messages.map((message) => {
                const day = message.at ? new Date(message.at).toDateString() : '';
                const showDay = day && day !== lastDay;
                lastDay = day || lastDay;
                return (
                  <React.Fragment key={message.id}>
                    {showDay && <div className="chat-day"><span>{dayLabel(message.at)}</span></div>}
                    <article className={`chat-bubble${message.mine ? ' mine' : ''}`}>
                      <p>{message.body}</p>
                      <time>{clock(message.at)}</time>
                    </article>
                  </React.Fragment>
                );
              })}
              {!messages.length && <p className="chat-empty-thread">No messages yet. Send the first one.</p>}
            </div>
            <form className="chat-composer" onSubmit={submit}>
              <textarea
                aria-label="Message"
                rows="1"
                maxLength={LIMIT}
                value={draft}
                placeholder={placeholder}
                disabled={sending}
                onChange={(event) => onDraft(event.target.value)}
                onKeyDown={onKeyDown}
              />
              <button className="chat-send" type="submit" disabled={!draft.trim() || sending} aria-label={sending ? 'Sending' : 'Send'}>
                <Icon name="send" className="i" aria-hidden="true" />
              </button>
            </form>
          </>
        ) : (
          <div className="chat-empty-thread spacious">{emptyThread}</div>
        )}
      </div>
    </section>
  );
}
