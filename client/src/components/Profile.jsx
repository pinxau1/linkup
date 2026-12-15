import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useCardExpiry } from '../utils/cardExpiry';
import { CardItem } from './CardItem';

// Displays any user's public profile and their posts.
export function Profile({ currentUser, userId }) {
  const [cards, setCards] = useState([]);
  const visibleCards = useCardExpiry(cards, true);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true); setError('');
    api(`/users/${userId}`).then((data) => { setProfile(data.user); setCards(data.cards); }).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [userId]);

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
    try { await api(`/cards/${id}`, { method: 'DELETE' }); setCards((items) => items.filter((card) => card.id !== id)); }
    catch (err) { setError(err.message); }
  }

  const shownUser = profile || (userId === currentUser.id ? currentUser : null);
  return <div className="view profile-view">{shownUser && <><div className="profile-topline"><strong>@{shownUser.username}</strong><span>{userId === currentUser.id ? 'Your profile' : 'Public profile'}</span></div><header className="profile-header"><div className="profile-avatar-ring"><img className="avatar xlarge" src="/defaultprofile.jpg" alt="" /></div><div className="profile-identity"><h1>{shownUser.name}</h1><strong>{shownUser.org}</strong><p>{shownUser.bio || 'No bio added yet.'}</p></div><div className="profile-stats"><span><b>{visibleCards.length}</b><small>Posts</small></span><span><b>{new Date(shownUser.created_at).getFullYear()}</b><small>Joined</small></span></div></header><div className="profile-tabs"><span>▦</span> Posts</div></>}
    {error && <p className="notice error">{error}</p>}{loading ? <div className="page-state"><span className="spinner" />Loading profile…</div> : visibleCards.length ? <div className="card-list profile-post-grid">{visibleCards.map((card) => <CardItem key={card.id} variant="profile" card={card} currentUser={currentUser} onLike={like} onClose={(id) => changeAvailability(id, 'close')} onReopen={(id) => changeAvailability(id, 'reopen')} onDelete={userId === currentUser.id ? remove : undefined} />)}</div> : !error && <div className="empty-state"><h2>No posts yet</h2><p>{userId === currentUser.id ? 'Create one from the feed.' : 'This user has not posted yet.'}</p></div>}</div>;
}
