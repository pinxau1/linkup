import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { clean } from "../utils/clean.js";
import { cardExpired, cardSelect, formatCard, manilaToday } from "../db/cards.js";
import { CARD_TITLE_LIMIT, CARD_BODY_LIMIT, cardDraftEnabled, generateCardDraft } from "../services/cardDraft.js";

export const router = Router();
const draftCooldownMs = 15_000;
const draftCooldowns = new Map();

function cardText(input) {
  const title = clean(input?.title);
  const body = clean(input?.body);
  if (!title || !body || title.length > CARD_TITLE_LIMIT || body.length > CARD_BODY_LIMIT) return null;
  return { title, body };
}

// Lists the newest cards for the feed.
router.get("/cards", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `${cardSelect} WHERE NOT ${cardExpired} ORDER BY c.created_at DESC, c.id DESC`,
      [req.userId, req.userId],
    );
    res.json({ cards: rows.map(formatCard) });
  } catch (error) {
    next(error);
  }
});

// Lists oldest eligible cards for the current user's swipe deck.
router.get("/cards/deck", requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `${cardSelect} WHERE c.user_id <> ? AND c.closed_at IS NULL AND NOT ${cardExpired} AND NOT EXISTS
       (SELECT 1 FROM swipes s WHERE s.user_id = ? AND s.card_id = c.id)
       ORDER BY c.created_at ASC, c.id ASC`,
      [req.userId, req.userId, req.userId, req.userId],
    );
    res.json({ cards: rows.map(formatCard) });
  } catch (error) {
    next(error);
  }
});

// Suggests card text for the user to review in the composer.
router.post("/cards/draft", requireAuth, async (req, res) => {
  const idea = clean(req.body?.idea);
  if (!idea || idea.length > 500) {
    return res.status(400).json({ error: "Enter a collaboration idea of up to 500 characters.", code: "INVALID_IDEA" });
  }
  if (!cardDraftEnabled) {
    return res.status(503).json({ error: "AI drafting is unavailable on this server.", code: "DRAFT_UNAVAILABLE" });
  }

  const now = Date.now();
  const retryAt = draftCooldowns.get(req.userId);
  if (retryAt > now) {
    res.set("Retry-After", String(Math.ceil((retryAt - now) / 1000)));
    return res.status(429).json({ error: "Wait a few seconds before requesting another draft.", code: "DRAFT_RATE_LIMIT" });
  }
  const nextDraftAt = now + draftCooldownMs;
  draftCooldowns.set(req.userId, nextDraftAt);
  setTimeout(() => {
    if (draftCooldowns.get(req.userId) === nextDraftAt) draftCooldowns.delete(req.userId);
  }, draftCooldownMs).unref();

  const signal = AbortSignal.timeout(12_000);
  try {
    const draft = cardText(await generateCardDraft(idea, signal));
    if (!draft) {
      return res.status(502).json({ error: "The draft did not fit the card fields. Try again with a shorter idea.", code: "INVALID_DRAFT" });
    }
    return res.json(draft);
  } catch (error) {
    if (signal.aborted) {
      return res.status(504).json({ error: "Drafting took too long. Try again shortly.", code: "DRAFT_TIMEOUT" });
    }
    console.error("Gemini card draft request failed", { status: error?.status });
    return res.status(502).json({ error: "Could not generate a draft. Try again shortly.", code: "DRAFT_FAILED" });
  }
});

// Creates a card owned by the current user.
router.post("/cards", requireAuth, async (req, res, next) => {
  try {
    const text = cardText(req.body);
    if (!text) {
      return res
        .status(400)
        .json({
          error:
            `Title must be at most ${CARD_TITLE_LIMIT} characters and description at most ${CARD_BODY_LIMIT}.`,
        });
    }
    const { title, body } = text;
    const expiresOn = req.body.expires_on ?? null;
    if (expiresOn !== null) {
      const valid = typeof expiresOn === "string" && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(expiresOn);
      const date = valid ? new Date(expiresOn + "T00:00:00Z") : null;
      if (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== expiresOn) {
        return res.status(400).json({ error: "Enter a valid expiry date." });
      }
    }
    const [result] = await pool.execute(
      `INSERT INTO cards (user_id, title, body, expires_on)
       SELECT ?, ?, ?, ? WHERE ? IS NULL OR ? > ${manilaToday}`,
      [req.userId, title, body, expiresOn, expiresOn, expiresOn],
    );
    if (!result.affectedRows) {
      return res.status(400).json({ error: "Choose an expiry date after today in Manila." });
    }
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

// Updates availability without changing the post's expiry or swipe history.
const updateAvailability = (reopening) => async (req, res, next) => {
  try {
    await pool.execute(
      reopening
        ? `UPDATE cards c SET closed_at = NULL WHERE c.id = ? AND c.user_id = ? AND NOT ${cardExpired}`
        : "UPDATE cards SET closed_at = COALESCE(closed_at, UTC_TIMESTAMP()) WHERE id = ? AND user_id = ?",
      [req.params.id, req.userId],
    );
    const [[card]] = await pool.execute(`${cardSelect} WHERE c.id = ?`, [
      req.userId, req.userId, req.params.id,
    ]);
    if (!card) return res.status(404).json({ error: "Card not found." });
    if (card.user_id !== req.userId) {
      return res.status(403).json({ error: "Only the card owner can change its availability." });
    }
    if (reopening && card.status === "expired") {
      return res.status(409).json({ error: "Expired posts cannot be reopened.", code: "CARD_UNAVAILABLE" });
    }
    res.json({ card: formatCard(card) });
  } catch (error) {
    next(error);
  }
};

router.patch("/cards/:id/close", requireAuth, updateAvailability(false));
router.patch("/cards/:id/reopen", requireAuth, updateAvailability(true));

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
    if (existing[0]?.direction !== direction) {
      const [[availability]] = await connection.execute(
        `SELECT (c.closed_at IS NOT NULL OR ${cardExpired}) AS unavailable FROM cards c WHERE c.id = ?`,
        [req.params.id],
      );
      if (availability.unavailable) {
        await connection.rollback();
        return res.status(409).json({ error: "This card is no longer open.", code: "CARD_UNAVAILABLE" });
      }
    }
    const countConnections = async () => {
      const [[row]] = await connection.execute(
        "SELECT COUNT(*) AS total FROM swipes WHERE card_id = ? AND direction = 'right'",
        [req.params.id],
      );
      return Number(row.total);
    };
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
      const connectionCount = await countConnections();
      await connection.rollback();
      if (existing[0].direction !== direction)
        return res
          .status(409)
          .json({ error: "An accepted card cannot be passed later." });
      return res.json({
        direction,
        conversation_id: conversationId,
        already_recorded: true,
        connection_count: connectionCount,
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
    const connectionCount = await countConnections();
    await connection.commit();
    res.status(201).json({ direction, conversation_id: conversationId, connection_count: connectionCount });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});
