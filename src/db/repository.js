const dayjs = require("dayjs");

function upsertEmail(db, email) {
  const select = db.prepare("SELECT id FROM emails WHERE external_id = ?");
  const existing = select.get(email.externalId);

  if (!existing) {
    const insert = db.prepare(`
      INSERT INTO emails (external_id, sender, subject, body_text, received_at, raw_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = insert.run(
      email.externalId,
      email.sender,
      email.subject,
      email.body,
      email.receivedAt,
      JSON.stringify(email.raw ?? null),
    );
    return result.lastInsertRowid;
  }

  const update = db.prepare(`
    UPDATE emails
    SET sender = ?, subject = ?, body_text = ?, received_at = ?, raw_json = ?
    WHERE id = ?
  `);
  update.run(
    email.sender,
    email.subject,
    email.body,
    email.receivedAt,
    JSON.stringify(email.raw ?? null),
    existing.id,
  );
  return existing.id;
}

function upsertOpportunity(db, emailId, payload) {
  const select = db.prepare("SELECT id FROM opportunities WHERE email_id = ?");
  const existing = select.get(emailId);

  if (!existing) {
    const insert = db.prepare(`
      INSERT INTO opportunities (
        email_id, title, description, category_path, confidence, deadline, eligibility, benefits,
        location, links, priority_score, urgency_level, is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = insert.run(
      emailId,
      payload.title,
      payload.description,
      JSON.stringify(payload.categoryPath),
      payload.confidence,
      payload.deadline,
      payload.eligibility,
      payload.benefits,
      payload.location,
      JSON.stringify(payload.links),
      payload.priorityScore,
      payload.urgencyLevel,
      payload.isActive ? 1 : 0,
    );
    return result.lastInsertRowid;
  }

  const update = db.prepare(`
    UPDATE opportunities
    SET title = ?, description = ?, category_path = ?, confidence = ?, deadline = ?, eligibility = ?,
        benefits = ?, location = ?, links = ?, priority_score = ?, urgency_level = ?, is_active = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `);
  update.run(
    payload.title,
    payload.description,
    JSON.stringify(payload.categoryPath),
    payload.confidence,
    payload.deadline,
    payload.eligibility,
    payload.benefits,
    payload.location,
    JSON.stringify(payload.links),
    payload.priorityScore,
    payload.urgencyLevel,
    payload.isActive ? 1 : 0,
    existing.id,
  );

  return existing.id;
}

function getUserSubscriptions(db, userId) {
  if (!userId) {
    return [];
  }
  return db
    .prepare("SELECT node_path FROM user_subscriptions WHERE user_id = ?")
    .all(userId)
    .map((row) => row.node_path);
}

function setSubscription(db, userId, nodePath) {
  db.prepare("INSERT OR IGNORE INTO user_subscriptions (user_id, node_path) VALUES (?, ?)").run(
    userId,
    nodePath,
  );
}

function removeSubscription(db, userId, nodePath) {
  db.prepare("DELETE FROM user_subscriptions WHERE user_id = ? AND node_path = ?").run(
    userId,
    nodePath,
  );
}

function upsertGmailConnection(db, connection) {
  const existing = db
    .prepare("SELECT id, refresh_token FROM gmail_connections WHERE user_id = ?")
    .get(connection.userId);

  const refreshToken = connection.refreshToken ?? existing?.refresh_token ?? null;

  if (!existing) {
    const result = db
      .prepare(`
        INSERT INTO gmail_connections (
          user_id, gmail_address, access_token, refresh_token, scope, token_type, expiry_date, history_id, last_sync_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        connection.userId,
        connection.gmailAddress ?? null,
        connection.accessToken ?? null,
        refreshToken,
        connection.scope ?? null,
        connection.tokenType ?? null,
        connection.expiryDate ?? null,
        connection.historyId ?? null,
        connection.lastSyncAt ?? null,
      );
    return result.lastInsertRowid;
  }

  db.prepare(`
    UPDATE gmail_connections
    SET gmail_address = ?, access_token = ?, refresh_token = ?, scope = ?, token_type = ?,
        expiry_date = ?, history_id = ?, last_sync_at = ?, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    connection.gmailAddress ?? null,
    connection.accessToken ?? null,
    refreshToken,
    connection.scope ?? null,
    connection.tokenType ?? null,
    connection.expiryDate ?? null,
    connection.historyId ?? null,
    connection.lastSyncAt ?? null,
    connection.userId,
  );

  return existing.id;
}

function getGmailConnection(db, userId) {
  return (
    db
      .prepare(`
        SELECT user_id AS userId, gmail_address AS gmailAddress, access_token AS accessToken,
               refresh_token AS refreshToken, scope, token_type AS tokenType, expiry_date AS expiryDate,
               history_id AS historyId, last_sync_at AS lastSyncAt, created_at AS createdAt, updated_at AS updatedAt
        FROM gmail_connections
        WHERE user_id = ?
      `)
      .get(userId) ?? null
  );
}

function deleteGmailConnection(db, userId) {
  db.prepare("DELETE FROM gmail_connections WHERE user_id = ?").run(userId);
}

function updateGmailSyncState(db, userId, { historyId = null, lastSyncAt = null }) {
  db.prepare(`
    UPDATE gmail_connections
    SET history_id = COALESCE(?, history_id), last_sync_at = COALESCE(?, last_sync_at), updated_at = datetime('now')
    WHERE user_id = ?
  `).run(historyId, lastSyncAt, userId);
}

function listOpportunities(db, options = {}) {
  const where = [];
  const args = [];

  if (options.activeOnly !== false) {
    where.push("o.is_active = 1");
  }
  if (options.urgencyLevel) {
    where.push("o.urgency_level = ?");
    args.push(options.urgencyLevel);
  }

  const sql = `
    SELECT o.*, e.sender, e.subject, e.received_at
    FROM opportunities o
    JOIN emails e ON e.id = o.email_id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY o.priority_score DESC, o.deadline ASC, e.received_at DESC
    LIMIT ?
  `;
  args.push(options.limit ?? 50);
  const rows = db.prepare(sql).all(...args);

  const categoryFilter = options.categoryPrefix
    ? options.categoryPrefix.split(">").map((part) => part.trim()).filter(Boolean)
    : null;

  const filtered = rows
    .map((row) => ({
      id: row.id,
      emailId: row.email_id,
      sender: row.sender,
      subject: row.subject,
      title: row.title,
      description: row.description,
      categoryPath: JSON.parse(row.category_path),
      deadline: row.deadline,
      eligibility: row.eligibility,
      benefits: row.benefits,
      location: row.location,
      links: JSON.parse(row.links || "[]"),
      priorityScore: row.priority_score,
      urgencyLevel: row.urgency_level,
      receivedAt: row.received_at,
      extractedAt: row.extracted_at,
    }))
    .filter((row) => {
      if (!categoryFilter) {
        return true;
      }
      if (categoryFilter.length > row.categoryPath.length) {
        return false;
      }
      for (let i = 0; i < categoryFilter.length; i += 1) {
        if (row.categoryPath[i] !== categoryFilter[i]) {
          return false;
        }
      }
      return true;
    });

  return filtered;
}

function getDailySummary(db, dateInput = null) {
  const baseDate = dateInput ? dayjs(dateInput) : dayjs();
  const dayStart = baseDate.startOf("day").toISOString();
  const dayEnd = baseDate.endOf("day").toISOString();
  const soonCutoff = baseDate.add(3, "day").endOf("day").toISOString();

  const rows = db
    .prepare(`
      SELECT o.*, e.sender, e.received_at
      FROM opportunities o
      JOIN emails e ON e.id = o.email_id
      WHERE o.is_active = 1
      ORDER BY o.priority_score DESC, o.deadline ASC
    `)
    .all();

  const parsed = rows.map((row) => ({
    id: row.id,
    sender: row.sender,
    title: row.title,
    categoryPath: JSON.parse(row.category_path),
    deadline: row.deadline,
    priorityScore: row.priority_score,
    urgencyLevel: row.urgency_level,
    receivedAt: row.received_at,
  }));

  const todayItems = parsed.filter((item) => item.receivedAt >= dayStart && item.receivedAt <= dayEnd);
  const dueToday = parsed.filter((item) => item.deadline && item.deadline >= dayStart && item.deadline <= dayEnd);
  const dueSoon = parsed.filter((item) => item.deadline && item.deadline > dayEnd && item.deadline <= soonCutoff);
  const urgent = parsed.filter((item) => item.urgencyLevel === "urgent" || item.urgencyLevel === "high");

  const byCategory = new Map();
  for (const item of parsed) {
    const top = item.categoryPath[0] ?? "General Announcements";
    byCategory.set(top, (byCategory.get(top) ?? 0) + 1);
  }

  return {
    date: baseDate.format("YYYY-MM-DD"),
    totals: {
      active: parsed.length,
      receivedToday: todayItems.length,
      dueToday: dueToday.length,
      dueSoon: dueSoon.length,
      urgent: urgent.length,
    },
    topCategories: [...byCategory.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
    urgent: urgent.slice(0, 10),
    dueToday: dueToday.slice(0, 10),
    dueSoon: dueSoon.slice(0, 10),
  };
}

module.exports = {
  upsertEmail,
  upsertOpportunity,
  getUserSubscriptions,
  setSubscription,
  removeSubscription,
  upsertGmailConnection,
  getGmailConnection,
  deleteGmailConnection,
  updateGmailSyncState,
  listOpportunities,
  getDailySummary,
};
