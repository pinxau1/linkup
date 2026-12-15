import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useCardExpiry } from '../utils/cardExpiry';

// Presents eligible posts as a draggable swipe deck.
export function Deck({ onOpenFeed }) {
  const [cards, setCards] = useState([]);
  const visibleCards = useCardExpiry(cards);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dragX, setDragX] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const drag = useRef(null);

  useEffect(() => {
    api('/cards/deck').then((data) => setCards(data.cards)).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, []);

  const active = visibleCards[0];
  const activeId = active?.id;

  useEffect(() => {
    drag.current = null;
    setDragX(0);
  }, [activeId]);

  function skip() {
    if (!active || submitting) return;
    setError('');
    setCards((items) => items.filter((card) => card.id !== activeId));
  }

  async function swipe(direction) {
    if (!active || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await api(`/cards/${activeId}/swipe`, { method: 'POST', body: JSON.stringify({ direction }) });
      setDragX(direction === 'right' ? window.innerWidth : -window.innerWidth);
      window.setTimeout(() => {
        setCards((items) => items.filter((card) => card.id !== activeId));
        setDragX(0);
        setSubmitting(false);
      }, 180);
    } catch (err) {
      if (err.status === 404 || err.code === 'CARD_UNAVAILABLE') {
        setCards((items) => items.filter((card) => card.id !== activeId));
      }
      setDragX(0);
      setSubmitting(false);
      setError(err.message);
    }
  }

  function pointerDown(event) {
    if (submitting) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX };
  }

  function pointerMove(event) {
    if (drag.current) setDragX(event.clientX - drag.current.startX);
  }

  function pointerUp() {
    if (!drag.current) return;
    drag.current = null;
    if (Math.abs(dragX) >= 100) swipe(dragX > 0 ? 'right' : 'left');
    else setDragX(0);
  }

  async function like(id) {
    try {
      const data = await api(`/cards/${id}/like`, { method: 'POST' });
      setCards((items) => items.map((card) => card.id === id ? { ...card, liked_by_me: data.liked, like_count: data.like_count } : card));
    } catch (err) { setError(err.message); }
  }

  if (loading) return <div className="page-state"><span className="spinner" />Building your deck…</div>;
  return (
    <div className="view deck-view">
      <header className="deck-header"><h1>Meet your next<br /><em>good idea.</em></h1><button className="secondary pill-button" onClick={onOpenFeed}>View the field <span>↗</span></button></header>
      {error && <p className="notice error" role="alert">{error}</p>}
      {!active ? <div className="empty-state deck-empty"><span>✓</span><h2>You’re all caught up</h2><p>New collaboration posts will appear here.</p><button className="primary" onClick={onOpenFeed}>Go to feed</button></div> : <>
        <div className="deck-stage">
          {visibleCards.slice(1, 3).reverse().map((card, index) => <div className={`deck-ghost ghost-${index}`} key={card.id} />)}
          <div className="swipe-card" style={{ transform: `translateX(${dragX}px) rotate(${dragX / 25}deg)`, transition: drag.current ? 'none' : 'transform .2s ease' }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
            <span className={`swipe-stamp reject ${dragX < -35 ? 'show' : ''}`}>PASS</span>
            <span className={`swipe-stamp accept ${dragX > 35 ? 'show' : ''}`}>CONNECT</span>
            <div className="swipe-accent"><img className="avatar large" src="/defaultprofile.jpg" alt="" /><span className="org-pill">{active.author.org}</span></div>
            <div className="swipe-content"><p className="eyebrow">{active.author.name} · {active.author.org}</p><h2>{active.title}</h2><p>{active.body}</p><div className="card-meta"><span>{active.connection_count} connected</span>{active.expires_on && <span>Expires <time dateTime={active.expires_on}>{active.expires_on}</time></span>}</div>{active.author.bio && <blockquote><span>About the collaborator</span>{active.author.bio}</blockquote>}</div>
            <button className={`like-button deck-like ${active.liked_by_me ? 'liked' : ''}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => like(active.id)}>{active.liked_by_me ? '♥' : '♡'} {active.like_count}</button>
          </div>
        </div>
        <div className="swipe-actions"><button className="reject-action" onClick={() => swipe('left')} disabled={submitting} aria-label="Pass"><span>×</span><small>Pass</small></button><button className="secondary" onClick={skip} disabled={submitting}><span aria-hidden="true">→</span><small>Skip</small></button><button className="accept-action" onClick={() => swipe('right')} disabled={submitting} aria-label="Collaborate"><span>✓</span><small>Connect</small></button></div>
      </>}
    </div>
  );
}
