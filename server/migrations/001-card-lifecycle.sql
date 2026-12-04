-- Apply once to the existing database before starting the updated API.
-- mysql -u root -p linkup < server/migrations/001-card-lifecycle.sql
use linkup;

ALTER TABLE cards
  ADD COLUMN expires_on DATE NULL,
  ADD COLUMN closed_at DATETIME NULL;
