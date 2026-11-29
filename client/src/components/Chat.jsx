import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { formatDate } from '../utils/formatDate';

// Shows the conversation list, active thread, and message composer.
export function Chat({ currentUser, conversations, loading, conversationError, onRead, onViewProfile }) {
  const [selectedId, setSelectedId] = useState(null);
  const [thread, setThread] = useState({ id: null, messages: [] });
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const messageList = useRef(null);
  const followLatest = useRef(true);
  const active = conversations.find((item) => item.id === selectedId) || conversations[0];
  const activeId = active?.id;
  const messages = thread.id === activeId ? thread.messages : [];
  const latestId = messages.at(-1)?.id;

  useEffect(() => {
    if (!activeId) return undefined;
    setSelectedId(activeId);
    let stopped = false;
    let timer;
    followLatest.current = true;

    async function pollMessages() {
      try {
        const data = await api(`/conversations/${activeId}/messages`);
        if (!stopped) {
          setThread((previous) => {
            const latest = data.messages.at(-1)?.id ?? 0;
            const previousLatest = previous.messages.at(-1)?.id ?? 0;
            if (previous.id === activeId && (previousLatest > latest
              || (previousLatest === latest && previous.messages.length === data.messages.length))) return previous;
            return { id: activeId, messages: data.messages };
          });
        }
      } catch (err) {
        if (!stopped) setError(err.message);
      } finally {
        if (!stopped) timer = window.setTimeout(pollMessages, 3000);
      }
    }
    pollMessages();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [activeId]);

  useEffect(() => {
    const list = messageList.current;
    if (list && followLatest.current) list.scrollTop = list.scrollHeight;
  }, [activeId, latestId]);

  useEffect(() => {
    if (active?.latest_incoming_message_id && active.latest_incoming_message_id <= latestId) {
      onRead(activeId, active.latest_incoming_message_id);
    }
  }, [activeId, active?.latest_incoming_message_id, latestId, onRead]);

  async function send(event) {
    event.preventDefault();
    if (!draft.trim() || !activeId) return;
    const body = draft;
    setDraft('');
    try {
      const data = await api(`/conversations/${activeId}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
      setThread((previous) => {
        if (previous.id !== activeId || previous.messages.some((item) => item.id === data.message.id)) return previous;
        return { id: activeId, messages: [...previous.messages, data.message] };
      });
    } catch (err) { setDraft(body); setError(err.message); }
  }

  if (loading) return <div className="page-state"><span className="spinner" />Loading conversations…</div>;
  return (
    <div className="view chat-view">
      <header className="view-header"><div><p className="eyebrow">Your connections</p><h1>Chat</h1></div></header>
      {(error || conversationError) && <p className="notice error">{error || conversationError}</p>}
      {!conversations.length ? <div className="empty-state"><h2>No conversations yet</h2><p>Swipe right on a collaboration card to start one.</p></div> : <div className="chat-layout">
        <aside className="conversation-list">{conversations.map((conversation) => <button key={conversation.id} className={activeId === conversation.id ? 'active' : ''} onClick={() => setSelectedId(conversation.id)}>
          <img className="avatar" src="/defaultprofile.jpg" alt="" /><span><strong>{conversation.other_user.name}</strong><small>{conversation.other_user.org}</small><em>{conversation.last_message}</em></span>
        </button>)}</aside>
        <section className="thread">
          <header>
            <button className="thread-profile" type="button" onClick={() => onViewProfile(active.other_user.id)}>
              <img className="avatar" src="/defaultprofile.jpg" alt="" />
              <span><strong>{active.other_user.name}</strong><small>{active.other_user.org}</small></span>
            </button>
          </header>
          <div className="messages" ref={messageList} tabIndex={0} aria-label="Messages" onScroll={(event) => {
            const list = event.currentTarget;
            followLatest.current = list.scrollHeight - list.clientHeight - list.scrollTop < 32;
          }}>{messages.map((message) => <div key={message.id} className={`message ${message.sender_id === currentUser.id ? 'mine' : ''}`}><p>{message.body}</p><small>{formatDate(message.created_at)}</small></div>)}</div>
          <form className="message-form" onSubmit={send}><input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength="2000" placeholder="Write a message…" aria-label="Message" /><button className="primary">Send</button></form>
        </section>
      </div>}
    </div>
  );
}
