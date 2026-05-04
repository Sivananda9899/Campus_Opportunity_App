const express = require("express");
const { buildTree, refreshTreeCounts } = require("../db/seedTaxonomy");
const {
  listOpportunities,
  setSubscription,
  removeSubscription,
  getDailySummary,
} = require("../db/repository");

const opportunityRoutes = express.Router();

opportunityRoutes.get("/", (req, res, next) => {
  try {
    const opportunities = listOpportunities(req.db, {
      activeOnly: req.query.activeOnly !== "false",
      urgencyLevel: req.query.urgencyLevel ?? null,
      categoryPrefix: req.query.category ?? null,
      limit: Number(req.query.limit ?? 50),
    });
    res.json({
      ok: true,
      count: opportunities.length,
      items: opportunities,
    });
  } catch (error) {
    next(error);
  }
});

opportunityRoutes.get("/tree", (req, res, next) => {
  try {
    refreshTreeCounts(req.db);
    const tree = buildTree(req.db, req.query.userId ?? null);
    res.json({
      ok: true,
      tree,
    });
  } catch (error) {
    next(error);
  }
});

opportunityRoutes.get("/daily-summary", (req, res, next) => {
  try {
    const summary = getDailySummary(req.db, req.query.date ?? null);
    res.json({
      ok: true,
      summary,
    });
  } catch (error) {
    next(error);
  }
});

opportunityRoutes.post("/subscriptions", (req, res, next) => {
  try {
    const { userId, nodePath } = req.body;
    if (!userId || !nodePath) {
      return res.status(400).json({ ok: false, error: "userId and nodePath are required" });
    }
    setSubscription(req.db, userId, nodePath);
    return res.status(201).json({ ok: true, userId, nodePath });
  } catch (error) {
    return next(error);
  }
});

opportunityRoutes.delete("/subscriptions", (req, res, next) => {
  try {
    const { userId, nodePath } = req.body;
    if (!userId || !nodePath) {
      return res.status(400).json({ ok: false, error: "userId and nodePath are required" });
    }
    removeSubscription(req.db, userId, nodePath);
    return res.json({ ok: true, userId, nodePath });
  } catch (error) {
    return next(error);
  }
});

module.exports = {
  opportunityRoutes,
};
