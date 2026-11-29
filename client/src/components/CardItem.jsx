import React from 'react';
import { formatDate } from '../utils/formatDate';

// Displays a standard post with like and optional delete actions.
export function CardItem({ card, currentUser, onLike, onDelete, onViewProfile, onCollaborate, collaborating, className = '' }) {
  const owned = currentUser?.id === card.author.id;
  return (
    <article className={`post-card ${className}`}>
      <header className="card-author">
        <button className="author-link" onClick={() => onViewProfile?.(card.author.id)} disabled={!onViewProfile} aria-label={`View ${card.author.username}'s profile`}>
          <img className="avatar" src="/defaultprofile.jpg" alt="" />
          <span><strong>{card.author.name}</strong><small>@{card.author.username} · {card.author.org}</small></span>
        </button>
        <time>{formatDate(card.created_at)}</time>
      </header>
      <h3>{card.title}</h3>
      <p className="card-body">{card.body}</p>
      {card.author.bio && <p className="author-bio">About {card.author.name}: {card.author.bio}</p>}
      <footer>
        <div>{onLike && <button className={`like-button ${card.liked_by_me ? 'liked' : ''}`} onClick={() => onLike(card.id)} aria-label={card.liked_by_me ? 'Unlike card' : 'Like card'}>
          {card.liked_by_me ? '♥' : '♡'} {card.like_count}
        </button>}</div>
        <div className="card-actions">
          {!owned && onCollaborate && <button className={`collaborate-button ${card.swipe_direction === 'right' ? 'connected' : ''}`} onClick={() => onCollaborate(card.id)} disabled={collaborating || card.swipe_direction === 'right'}>{card.swipe_direction === 'right' ? 'Connected ✓' : collaborating ? 'Connecting…' : 'Collaborate ↗'}</button>}
          {owned && onDelete && <button className="text-danger" onClick={() => onDelete(card.id)}>Delete</button>}
        </div>
      </footer>
    </article>
  );
}
