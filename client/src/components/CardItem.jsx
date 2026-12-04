import React, { useRef } from 'react';
import { formatDate } from '../utils/formatDate';

// Displays a standard post with like and optional delete actions.
export function CardItem({ card, currentUser, onLike, onClose, onReopen, onDelete, onViewProfile, onCollaborate, collaborating, variant = 'feed' }) {
  const owned = currentUser?.id === card.author.id;
  const profile = variant === 'profile';
  const canClose = owned && onClose && card.status === 'open';
  const canReopen = owned && onReopen && card.status === 'closed';
  const canDelete = owned && onDelete;
  const options = useRef(null);

  function runOption(action) {
    options.current.open = false;
    options.current.querySelector('summary').focus();
    action(card.id);
  }

  return (
    <article className={profile ? 'post-card profile-post-card' : 'post-card'}>
      {!profile && <header className="card-author">
        <button className="author-link" onClick={() => onViewProfile?.(card.author.id)} disabled={!onViewProfile} aria-label={`View ${card.author.username}'s profile`}>
          <img className="avatar" src="/defaultprofile.jpg" alt="" />
          <span><strong>{card.author.name}</strong><small>@{card.author.username} · {card.author.org}</small></span>
        </button>
        <time>{formatDate(card.created_at)}</time>
      </header>}
      <div className="post-title">
        <h3>{card.title}</h3>
        {profile && (canClose || canReopen || canDelete) && (
          <details className="post-options" ref={options}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && options.current.open) {
                event.preventDefault();
                options.current.open = false;
                options.current.querySelector('summary').focus();
              }
            }}>
            <summary aria-label="Post options"><span aria-hidden="true">•••</span></summary>
            <div className="post-options-panel">
              {canClose && <button type="button" onClick={() => runOption(onClose)}>Close</button>}
              {canReopen && <button type="button" onClick={() => runOption(onReopen)}>Reopen</button>}
              {canDelete && <button type="button" className="text-danger" onClick={() => runOption(onDelete)}>Delete</button>}
            </div>
          </details>
        )}
      </div>
      <p className="card-body">{card.body}</p>
      <p className="card-meta">
        <span>{profile && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a4 4 0 0 0 6 .4l4-4a4 4 0 0 0-5.7-5.7l-2.3 2.3m2 5a4 4 0 0 0-6-.4l-4 4a4 4 0 0 0 5.7 5.7L12 18" /></svg>}{card.connection_count} connected</span>
        {card.expires_on && <span>Expires <time dateTime={card.expires_on}>{card.expires_on}</time></span>}
        {card.status !== 'open' && <strong className="post-status">{profile && card.status === 'closed' && <svg viewBox="0 0 24 24" aria-hidden="true" className="post-status-icon"><circle cx="12" cy="12" r="10" /><path d="m8 12 2.6 2.6L16 9" /></svg>}{card.status === 'expired' ? 'Expired' : 'Closed'}</strong>}
      </p>
      <footer>
        <div>{onLike && <button className={`like-button ${card.liked_by_me ? 'liked' : ''}`} onClick={() => onLike(card.id)} aria-label={card.liked_by_me ? 'Unlike card' : 'Like card'}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className={card.liked_by_me ? 'filled' : undefined}><path d="M20.8 8.5c0 4.4-8.8 9.5-8.8 9.5s-8.8-5.1-8.8-9.5a4.6 4.6 0 0 1 8.8-2 4.6 4.6 0 0 1 8.8 2Z" /></svg>{card.like_count}
        </button>}</div>
        <div className="card-actions">
          {!owned && onCollaborate && (card.status === 'open' || card.swipe_direction === 'right') && <button className={`collaborate-button ${card.swipe_direction === 'right' ? 'connected' : ''}`} onClick={() => onCollaborate(card.id)} disabled={collaborating || card.swipe_direction === 'right'}>{card.swipe_direction === 'right' ? 'Connected ✓' : collaborating ? 'Connecting…' : 'Collaborate ↗'}</button>}
          {!profile && canClose && <button className="secondary" onClick={() => onClose(card.id)}>Close</button>}
          {!profile && canReopen && <button className="secondary" onClick={() => onReopen(card.id)}>Reopen</button>}
          {!profile && canDelete && <button className="text-danger" onClick={() => onDelete(card.id)}>Delete</button>}
        </div>
      </footer>
    </article>
  );
}
