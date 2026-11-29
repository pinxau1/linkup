import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { clean } from "../utils/clean.js";
import { cardSelect, formatCard } from "../db/cards.js";

export const router = Router();

// Lists the newest cards for the feed.
router.get("/cards", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `${cardSelect} ORDER BY c.created_at DESC, c.id DESC`,
      [req.userId, req.userId],
    );
    res.json({ cards: rows.map(formatCard) });
  } catch (error) {
    next(error);
  }
});

// Lists newest eligible cards for the current user's swipe deck.
router.get("/cards/deck", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `${cardSelect} WHERE c.user_id <> ? AND NOT EXISTS
       (SELECT 1 FROM swipes s WHERE s.user_id = ? AND s.card_id = c.id)
       ORDER BY c.created_at DESC, c.id DESC`,
      [req.userId, req.userId, req.userId, req.userId],
    );
    res.json({ cards: rows.map(formatCard) });
  } catch (error) {
    next(error);
  }
});

// Creates a card owned by the current user.
router.post("/cards", requireAuth, async (req, res, next) => {
  try {
    const title = clean(req.body.title);
    const body = clean(req.body.body);
    if (!title || !body || title.length > 20 || body.length > 100) {
      return res
        .status(400)
        .json({
          error:
            "Title must be at most 20 characters and description at most 100.",
        });
    }
    const [result] = await pool.execute(
      "INSERT INTO cards (user_id, title, body) VALUES (?, ?, ?)",
      [req.userId, title, body],
    );
    const [rows] = await pool.execute(`${cardSelect} WHERE c.id = ?`, [
      req.userId,
      req.userId,
      result.insertId,
    ]);
    res.status(201).json({ card: formatCard(rows[0]) });
  } catch (error) {
    next(error);
  }
});

// Deletes a card only when it belongs to the current user.
router.delete("/cards/:id", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      "SELECT user_id FROM cards WHERE id = ?",
      [req.params.id],
    );
    if (!rows[0]) return res.status(404).json({ error: "Card not found." });
    if (rows[0].user_id !== req.userId)
      return res
        .status(403)
        .json({ error: "Only the card owner can delete it." });
    await pool.execute("DELETE FROM cards WHERE id = ?", [req.params.id]);
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

// Toggles the current user's like on a card.
router.post("/cards/:id/like", requireAuth, async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [cards] = await connection.execute(
      "SELECT id FROM cards WHERE id = ? FOR UPDATE",
      [req.params.id],
    );
    if (!cards[0]) {
      await connection.rollback();
      return res.status(404).json({ error: "Card not found." });
    }
    const [likes] = await connection.execute(
      "SELECT user_id FROM likes WHERE user_id = ? AND card_id = ?",
      [req.userId, req.params.id],
    );
    let liked;
    if (likes[0]) {
      await connection.execute(
        "DELETE FROM likes WHERE user_id = ? AND card_id = ?",
        [req.userId, req.params.id],
      );
      liked = false;
    } else {
      await connection.execute(
        "INSERT INTO likes (user_id, card_id) VALUES (?, ?)",
        [req.userId, req.params.id],
      );
      liked = true;
    }
    const [[count]] = await connection.execute(
      "SELECT COUNT(*) AS total FROM likes WHERE card_id = ?",
      [req.params.id],
    );
    await connection.commit();
    res.json({ liked, like_count: Number(count.total) });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

// Records a swipe and starts or reuses a conversation after a right swipe.
router.post("/cards/:id/swipe", requireAuth, async (req, res, next) => {
  const direction = req.body.direction;
  if (!["left", "right"].includes(direction))
    return res.status(400).json({ error: "Direction must be left or right." });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [cards] = await connection.execute(
      "SELECT user_id, title, body FROM cards WHERE id = ? FOR UPDATE",
      [req.params.id],
    );
    if (!cards[0]) {
      await connection.rollback();
      return res.status(404).json({ error: "Card not found." });
    }
    if (cards[0].user_id === req.userId) {
      await connection.rollback();
      return res.status(400).json({ error: "You cannot swipe your own card." });
    }
    const [existing] = await connection.execute(
      "SELECT direction FROM swipes WHERE user_id = ? AND card_id = ?",
      [req.userId, req.params.id],
    );
    const upgrading =
      existing[0]?.direction === "left" && direction === "right";
    if (existing[0] && !upgrading) {
      let conversationId = null;
      if (direction === "right") {
        const userA = Math.min(req.userId, cards[0].user_id);
        const userB = Math.max(req.userId, cards[0].user_id);
        const [conversations] = await connection.execute(
          "SELECT id FROM conversations WHERE user_a = ? AND user_b = ?",
          [userA, userB],
        );
        conversationId = conversations[0]?.id || null;
      }
      await connection.rollback();
      if (existing[0].direction !== direction)
        return res
          .status(409)
          .json({ error: "An accepted card cannot be passed later." });
      return res.json({
        direction,
        conversation_id: conversationId,
        already_recorded: true,
      });
    }
    if (upgrading)
      await connection.execute(
        "UPDATE swipes SET direction = ? WHERE user_id = ? AND card_id = ?",
        ["right", req.userId, req.params.id],
      );
    else
      await connection.execute(
        "INSERT INTO swipes (user_id, card_id, direction) VALUES (?, ?, ?)",
        [req.userId, req.params.id, direction],
      );
    let conversationId = null;
    if (direction === "right") {
      const userA = Math.min(req.userId, cards[0].user_id);
      const userB = Math.max(req.userId, cards[0].user_id);
      const [conversation] = await connection.execute(
        "INSERT INTO conversations (user_a, user_b) VALUES (?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
        [userA, userB],
      );
      conversationId = conversation.insertId;
      const contextMessage = `Collaborate on “${cards[0].title}” .. ${cards[0].body}`;
      await connection.execute(
        "INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)",
        [conversationId, req.userId, contextMessage],
      );
    }
    await connection.commit();
    res.status(201).json({ direction, conversation_id: conversationId });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});
