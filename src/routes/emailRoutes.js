const express = require("express");
const { processIncomingEmail } = require("../pipeline/processEmail");

const emailRoutes = express.Router();

emailRoutes.post("/ingest", (req, res, next) => {
  try {
    const userId = req.body.userId ?? null;
    const item = processIncomingEmail(req.db, req.body, userId);
    res.status(201).json({
      ok: true,
      item,
    });
  } catch (error) {
    next(error);
  }
});

emailRoutes.post("/ingest-batch", (req, res, next) => {
  try {
    const { emails, userId = null } = req.body;
    if (!Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ ok: false, error: "emails must be a non-empty array" });
    }

    const results = emails.map((email) => processIncomingEmail(req.db, email, userId));
    return res.status(201).json({
      ok: true,
      count: results.length,
      items: results,
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = {
  emailRoutes,
};
