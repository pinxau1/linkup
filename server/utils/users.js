export const safeUser = (row) => ({
  id: row.id,
  email: row.email,
  username: row.username,
  name: row.name,
  org: row.org,
  bio: row.bio,
  created_at: row.created_at
});
export const publicUser = (row) => ({ id: row.id, username: row.username, name: row.name, org: row.org, bio: row.bio, created_at: row.created_at });
