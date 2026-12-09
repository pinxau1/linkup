import React, { useEffect, useState } from 'react';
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
  const [idea, setIdea] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  const [error, setError] = useState('');
  const [collaboratingId, setCollaboratingId] = useState(null);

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
          <label className="draft-field">
            Collaboration idea (optional)
            <textarea
              placeholder="Need a designer for our campus recycling app"
              maxLength={500}
              rows={2}
              value={idea}
              onChange={(event) => { setIdea(event.target.value); setDraftReady(false); }}
              aria-describedby="draft-help"
              disabled={drafting || saving}
            />
          </label>
          <small id="draft-help" className="character-count">Draft with AI sends your idea to Google Gemini and fills in the title and description.</small>
          <button type="button" className="secondary" onClick={draftCard} disabled={!idea.trim() || drafting || saving}>
            {drafting ? 'Drafting…' : 'Draft with AI'}
          </button>
          {draftError && <p className="notice error" role="alert">{draftError}</p>}
          <input aria-label="Post title" placeholder="Collaboration title" maxLength="20" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} disabled={drafting} required />
          <textarea aria-label="Post description" placeholder="Describe the opportunity in 100 characters…" maxLength="100" rows="3" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} disabled={drafting} required />
          <small className="character-count">Title: {form.title.length} of 20 · Description: {form.body.length} of 100</small>
          {draftReady && <small className="character-count" role="status">Draft ready. Review and edit it before posting.</small>}
          <label className="expiry-field">Expiry date (optional, Manila time)
            <input type="date" value={form.expires_on} onChange={(e) => setForm({ ...form, expires_on: e.target.value })} />
          </label>
          <button type="submit" className="primary" disabled={saving || drafting}>{saving ? 'Posting…' : 'Post to feed'}</button>
        </div>
      </form>
      {error && <p className="notice error" role="alert">{error}</p>}
      {loading ? <div className="page-state"><span className="spinner" />Loading posts…</div> : visibleCards.length
        ? <div className="card-list">{visibleCards.map((card) => <CardItem key={card.id} card={card} currentUser={currentUser} onLike={like} onClose={(id) => changeAvailability(id, 'close')} onReopen={(id) => changeAvailability(id, 'reopen')} onDelete={remove} onViewProfile={onViewProfile} onCollaborate={collaborate} collaborating={collaboratingId === card.id} />)}</div>
        : <div className="empty-state"><h2>No posts yet</h2><p>Start the conversation with the first collaboration post.</p></div>}
    </div>
  );
}
