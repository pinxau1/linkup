import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useCardExpiry } from '../utils/cardExpiry';
import { CardItem } from './CardItem';

// Lists all posts and provides the card creation form.
export function Feed({ currentUser, onOpenDeck, onViewProfile }) {
  const [cards, setCards] = useState([]);
  const visibleCards = useCardExpiry(cards);
  const [form, setForm] = useState({ title: '', body: '', expires_on: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [idea, setIdea] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  const [error, setError] = useState('');
  const [collaboratingId, setCollaboratingId] = useState(null);
  const titleInput = useRef(null);
  const draftPanel = useRef(null);

  async function load() {
    try {
      const data = await api('/cards');
      setCards(data.cards);
      setError('');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function createCard(event) {
    event.preventDefault();
    if (drafting || saving) return;
    setSaving(true);
    setError('');
    try {
      const data = await api('/cards', { method: 'POST', body: JSON.stringify({ ...form, expires_on: form.expires_on || null }) });
      setCards((items) => [data.card, ...items]);
      setForm({ title: '', body: '', expires_on: '' });
      setIdea('');
      setDraftOpen(false);
      setDraftError('');
      setDraftReady(false);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function draftCard() {
    if (!idea.trim() || drafting || saving) return;
    setDrafting(true);
    setDraftError('');
    setDraftReady(false);
    try {
      const { title, body } = await api('/cards/draft', {
        method: 'POST',
        body: JSON.stringify({ idea }),
      });
      setForm((current) => ({ ...current, title, body }));
      setDraftReady(true);
      if (draftPanel.current?.contains(document.activeElement)) titleInput.current?.focus();
      setDraftOpen(false);
    } catch (err) {
      setDraftError(err.message);
    } finally {
      setDrafting(false);
    }
  }

  async function like(id) {
    try {
      const data = await api(`/cards/${id}/like`, { method: 'POST' });
      setCards((items) => items.map((card) => card.id === id ? { ...card, liked_by_me: data.liked, like_count: data.like_count } : card));
    } catch (err) { setError(err.message); }
  }

  async function changeAvailability(id, action) {
    setError('');
    try {
      const { card } = await api(`/cards/${id}/${action}`, { method: 'PATCH' });
      setCards((items) => items.map((item) => item.id === id ? card : item));
    } catch (err) { setError(err.message); }
  }

  async function remove(id) {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    try {
      await api(`/cards/${id}`, { method: 'DELETE' });
      setCards((items) => items.filter((card) => card.id !== id));
    } catch (err) { setError(err.message); }
  }

  async function collaborate(id) {
    setCollaboratingId(id);
    setError('');
    try {
      const data = await api(`/cards/${id}/swipe`, { method: 'POST', body: JSON.stringify({ direction: 'right' }) });
      setCards((items) => items.map((card) => card.id === id ? { ...card, swipe_direction: 'right', connection_count: data.connection_count } : card));
    } catch (err) {
      if (err.status === 404 || err.code === 'CARD_UNAVAILABLE') await load();
      setError(err.message);
    } finally { setCollaboratingId(null); }
  }

  return (
    <div className="view feed-view">
      <header className="view-header"><div><p className="eyebrow">Organization network</p><h1>Feed</h1></div><button className="primary" onClick={onOpenDeck}>Open swipe deck →</button></header>
      <form className="composer" onSubmit={createCard}>
        <img className="avatar" src="/defaultprofile.jpg" alt="" />
        <div>
          <input ref={titleInput} aria-label="Post title" placeholder="Collaboration title" maxLength="20" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} readOnly={drafting} required />
          <textarea aria-label="Post description" placeholder="Describe the opportunity…" maxLength="100" rows="2" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} readOnly={drafting} required />
          <div className="composer-tools">
            <div>
              <small className="character-count">Title {form.title.length}/20 · Description {form.body.length}/100</small>
              <div className="draft-status" role="status">
                {drafting && 'Generating draft…'}
                {draftReady && 'Draft ready for review.'}
              </div>
            </div>
            <button
              type="button"
              className="composer-sparkle"
              aria-label="Gemini drafting tools"
              aria-expanded={draftOpen}
              aria-controls="composer-draft"
              title="Gemini drafting tools"
              onClick={() => setDraftOpen(!draftOpen)}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M12 1c1.2 6.3 4.7 9.8 11 11-6.3 1.2-9.8 4.7-11 11C10.8 16.7 7.3 13.2 1 12 7.3 10.8 10.8 7.3 12 1Z" />
              </svg>
            </button>
          </div>
          <div id="composer-draft" ref={draftPanel} className="draft-panel" hidden={!draftOpen}>
            <label className="draft-field">
              Collaboration idea
              <textarea
                placeholder="Need a designer for our campus recycling app"
                maxLength={500}
                rows={2}
                value={idea}
                onChange={(event) => { setIdea(event.target.value); setDraftReady(false); setDraftError(''); }}
                aria-describedby="draft-help"
                readOnly={drafting || saving}
              />
            </label>
            <div className="draft-actions">
              <small id="draft-help">Your idea is sent to Google Gemini.</small>
              <button type="button" className="secondary" onClick={draftCard} aria-disabled={!idea.trim() || drafting || saving}>
                Generate draft
              </button>
            </div>
          </div>
          {draftError && <p className="notice error" role="alert">{draftError}</p>}
          <div className="composer-footer">
            <label className="expiry-field">Expiry date (optional, Manila time)
              <input type="date" value={form.expires_on} onChange={(e) => setForm({ ...form, expires_on: e.target.value })} />
            </label>
            <button type="submit" className="primary" disabled={saving || drafting}>{saving ? 'Posting…' : 'Post to feed'}</button>
          </div>
        </div>
      </form>
      {error && <p className="notice error" role="alert">{error}</p>}
      {loading ? <div className="page-state"><span className="spinner" />Loading posts…</div> : visibleCards.length
        ? <div className="card-list">{visibleCards.map((card) => <CardItem key={card.id} card={card} currentUser={currentUser} onLike={like} onClose={(id) => changeAvailability(id, 'close')} onReopen={(id) => changeAvailability(id, 'reopen')} onDelete={remove} onViewProfile={onViewProfile} onCollaborate={collaborate} collaborating={collaboratingId === card.id} />)}</div>
        : <div className="empty-state"><h2>No posts yet</h2><p>Start the conversation with the first collaboration post.</p></div>}
    </div>
  );
}
