export const cardSelect = `
  SELECT c.id, c.user_id, c.title, c.body, c.created_at,
    u.username AS author_username, u.name AS author_name, u.org AS author_org, u.bio AS author_bio,
    (SELECT COUNT(*) FROM likes l WHERE l.card_id = c.id) AS like_count,
    EXISTS(SELECT 1 FROM likes l WHERE l.card_id = c.id AND l.user_id = ?) AS liked_by_me,
    (SELECT s.direction FROM swipes s WHERE s.card_id = c.id AND s.user_id = ?) AS swipe_direction
  FROM cards c JOIN users u ON u.id = c.user_id`;

export const formatCard = (row) => ({
  id: row.id,
  title: row.title,
  body: row.body,
  created_at: row.created_at,
  like_count: Number(row.like_count),
  liked_by_me: Boolean(row.liked_by_me),
  swipe_direction: row.swipe_direction || null,
  author: { id: row.user_id, username: row.author_username, name: row.author_name, org: row.author_org, bio: row.author_bio }
});
