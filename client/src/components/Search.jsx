import React, { useEffect, useState } from 'react';
import { api } from '../api';

// Searches usernames and opens public user profiles.
export function Search({ onViewProfile }) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (query.trim().length < 2) { setUsers([]); setLoading(false); return undefined; }
    setLoading(true); setError('');
    const timer = window.setTimeout(() => {
      api(`/users/search?q=${encodeURIComponent(query.trim())}`).then((data) => setUsers(data.users)).catch((err) => setError(err.message)).finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  return <div className="view search-view"><header className="social-view-header"><p className="eyebrow">People directory</p><h1>Search</h1><p>Find collaborators by username and explore the work they have shared.</p></header>
    <div className="search-panel"><label htmlFor="people-search">Username</label><div className="search-input-wrap"><span aria-hidden="true">⌕</span><input id="people-search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search @username" autoComplete="off" /></div></div>
    {error && <p className="notice error">{error}</p>}
    <div className="people-results">{query.trim().length < 2 ? <div className="search-prompt"><span>◎</span><h2>Find your people</h2><p>Type at least two characters to begin.</p></div> : loading ? <div className="page-state"><span className="spinner" />Searching…</div> : users.length ? users.map((user) => <button key={user.id} onClick={() => onViewProfile(user.id)}><img className="avatar search-avatar" src="/defaultprofile.jpg" alt="" /><span className="person-copy"><strong>{user.name}</strong><small>@{user.username}</small><em>{user.org}</em></span><b>View profile ↗</b></button>) : <div className="search-prompt"><h2>No users found</h2><p>Try another username.</p></div>}</div>
  </div>;
}
