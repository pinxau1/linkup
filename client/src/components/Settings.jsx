import React, { useState } from 'react';
import { api } from '../api';

// Edits the current user's account.
export function Settings({ user, setUser }) {
  const [form, setForm] = useState({ username: user.username, name: user.name, org: user.org, bio: user.bio || '', currentPassword: '', password: '' });
  const [section, setSection] = useState('general');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      const { currentPassword, password, ...profile } = form;
      const changes = section === 'security' ? { ...profile, currentPassword, password } : profile;
      const data = await api('/me', { method: 'PUT', body: JSON.stringify(changes) });
      setUser(data.user);
      setForm((previous) => ({ ...previous, currentPassword: '', password: '' }));
      setMessage('Account updated.');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return <div className="view settings-view"><header className="settings-heading"><p className="eyebrow">Account</p><h1>Settings</h1></header><div className="settings-layout">
    <aside className="settings-nav"><button className={section === 'general' ? 'active' : ''} onClick={() => setSection('general')}>General</button><button className={section === 'security' ? 'active' : ''} onClick={() => setSection('security')}>Login &amp; security</button></aside>
    <form className="settings-card" onSubmit={save}>
      <div className="settings-profile-row"><img className="avatar xlarge" src="/defaultprofile.jpg" alt="" /><div><strong>{user.name}</strong><small>@{user.username} · {user.org}</small></div></div>
      {section === 'general' ? <div className="settings-fields"><label>Username<input value={form.username} minLength="3" maxLength="30" pattern="[a-zA-Z0-9_]+" onChange={(e) => setForm({ ...form, username: e.target.value })} required /></label><label>Name<input value={form.name} maxLength="100" onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label><label>Organization<input value={form.org} maxLength="150" onChange={(e) => setForm({ ...form, org: e.target.value })} required /></label><label>Bio <small>120 characters max</small><textarea value={form.bio} maxLength="120" rows="4" onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label></div>
      : <div className="settings-fields"><label>Email<input value={user.email} disabled /></label><label>Current password<input type="password" value={form.currentPassword} maxLength="128" onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} autoComplete="current-password" required /></label><label>New password<input type="password" value={form.password} minLength="8" required maxLength="128" onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" /></label></div>}
      {error && <p className="form-error">{error}</p>}{message && <p className="form-success">{message}</p>}<div className="settings-actions"><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
    </form>
  </div></div>;
}
