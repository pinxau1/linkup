import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { CardItem } from './CardItem';

// Lists all posts and provides the card creation form.
export function Feed({ currentUser, onOpenDeck, onViewProfile }) {
  const [cards, setCards] = useState([]);
  const [form, setForm] = useState({ title: '', body: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
    setSaving(true);
    setError('');
    try {
      const data = await api('/cards', { method: 'POST', body: JSON.stringify(form) });
      setCards([data.card, ...cards]);
      setForm({ title: '', body: '' });
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function like(id) {
    try {
      const data = await api(`/cards/${id}/like`, { method: 'POST' });
      setCards((items) => items.map((card) => card.id === id ? { ...card, liked_by_me: data.liked, like_count: data.like_count } : card));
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
      await api(`/cards/${id}/swipe`, { method: 'POST', body: JSON.stringify({ direction: 'right' }) });
      setCards((items) => items.map((card) => card.id === id ? { ...card, swipe_direction: 'right' } : card));
    } catch (err) { setError(err.message); }
    finally { setCollaboratingId(null); }
  }

  return (
    <div className="view feed-view">
      <header className="view-header"><div><p className="eyebrow">Organization network</p><h1>Feed</h1></div><button className="primary" onClick={onOpenDeck}>Open swipe deck →</button></header>
      <form className="composer" onSubmit={createCard}>
        <img className="avatar" src="/defaultprofile.jpg" alt="" />
        <div>
          <input aria-label="Post title" placeholder="Collaboration title" maxLength="20" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea aria-label="Post description" placeholder="Describe the opportunity in 100 characters…" maxLength="100" rows="3" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
          <small className="character-count">Title: {form.title.length} of 20 · Description: {form.body.length} of 100</small>
          <button className="primary" disabled={saving}>{saving ? 'Posting…' : 'Post to feed'}</button>
        </div>
      </form>
      {error && <p className="notice error" role="alert">{error}</p>}
      {loading ? <div className="page-state"><span className="spinner" />Loading posts…</div> : cards.length
        ? <div className="card-list">{cards.map((card) => <CardItem key={card.id} card={card} currentUser={currentUser} onLike={like} onDelete={remove} onViewProfile={onViewProfile} onCollaborate={collaborate} collaborating={collaboratingId === card.id} />)}</div>
        : <div className="empty-state"><h2>No posts yet</h2><p>Start the conversation with the first collaboration post.</p></div>}
    </div>
  );
}
