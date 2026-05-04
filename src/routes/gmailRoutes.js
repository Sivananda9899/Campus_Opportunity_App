const express = require("express");
const { google } = require("googleapis");
const { buildAuthUrl, decodeState, exchangeCodeForTokens, getConfiguredScopes } = require("../integrations/gmailAuth");
const { processIncomingEmail } = require("../pipeline/processEmail");
const { fetchGmailMessages, fetchGmailProfile } = require("../integrations/gmailSync");
const {
  upsertGmailConnection,
  getGmailConnection,
  deleteGmailConnection,
  updateGmailSyncState,
} = require("../db/repository");

const gmailRoutes = express.Router();

function readUserId(input, fallback = "default_user") {
  if (!input || typeof input !== "string") {
    return fallback;
  }
  return input.trim() || fallback;
}

gmailRoutes.get("/auth-url", (req, res, next) => {
  try {
    const userId = readUserId(req.query.userId, "default_user");
    const redirectUri = req.query.redirectUri ?? null;
    const url = buildAuthUrl({ userId, redirectUri });

    res.json({
      ok: true,
      userId,
      scopes: getConfiguredScopes(),
      authUrl: url,
    });
  } catch (error) {
    next(error);
  }
});

gmailRoutes.get("/connect", (req, res, next) => {
  try {
    const userId = readUserId(req.query.userId, "default_user");
    const redirectUri = req.query.redirectUri ?? null;
    const url = buildAuthUrl({ userId, redirectUri });
    res.redirect(url);
  } catch (error) {
    next(error);
  }
});

gmailRoutes.get("/oauth2/callback", async (req, res, next) => {
  try {
    if (req.query.error) {
      return res.status(400).send(`Gmail connection failed: ${req.query.error}`);
    }
    const code = req.query.code;
    if (!code) {
      return res.status(400).send("Missing OAuth code");
    }

    const state = decodeState(req.query.state);
    const userId = readUserId(state.userId, "default_user");
    const redirectUri = state.redirectUri ?? null;

    const { oauth2Client, tokens } = await exchangeCodeForTokens({ code, redirectUri });
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    const profileResponse = await gmail.users.getProfile({ userId: "me" });
    const profile = profileResponse.data;

    upsertGmailConnection(req.db, {
      userId,
      gmailAddress: profile.emailAddress ?? null,
      accessToken: tokens.access_token ?? null,
      refreshToken: tokens.refresh_token ?? null,
      scope: tokens.scope ?? null,
      tokenType: tokens.token_type ?? null,
      expiryDate: tokens.expiry_date ?? null,
      historyId: profile.historyId ?? null,
      lastSyncAt: null,
    });

    return res.status(200).send(
      `Gmail connected for ${userId} (${profile.emailAddress ?? "unknown"}). You can close this tab.`,
    );
  } catch (error) {
    return next(error);
  }
});

gmailRoutes.get("/connection", (req, res, next) => {
  try {
    const userId = readUserId(req.query.userId, "default_user");
    const connection = getGmailConnection(req.db, userId);
    if (!connection) {
      return res.json({
        ok: true,
        connected: false,
        userId,
      });
    }

    return res.json({
      ok: true,
      connected: true,
      userId,
      gmailAddress: connection.gmailAddress,
      lastSyncAt: connection.lastSyncAt,
      hasRefreshToken: Boolean(connection.refreshToken),
      scopes: connection.scope ? connection.scope.split(" ") : [],
    });
  } catch (error) {
    return next(error);
  }
});

gmailRoutes.post("/sync", async (req, res, next) => {
  try {
    const userId = readUserId(req.body.userId, "default_user");
    const maxResults = Number(req.body.maxResults ?? 25);
    const query = req.body.query ?? "newer_than:14d";
    const pageToken = req.body.pageToken ?? null;

    const connection = getGmailConnection(req.db, userId);
    if (!connection) {
      return res.status(400).json({
        ok: false,
        error: `No Gmail connection for userId=${userId}. Connect first via /api/gmail/auth-url.`,
      });
    }

    const result = await fetchGmailMessages(connection, {
      maxResults: Number.isNaN(maxResults) ? 25 : Math.max(1, Math.min(100, maxResults)),
      query,
      pageToken,
    });

    const items = [];
    for (const email of result.emails) {
      const processed = processIncomingEmail(req.db, email, userId);
      items.push({
        id: processed.id,
        title: processed.title,
        categoryPath: processed.categoryPath,
        priorityScore: processed.priorityScore,
        urgencyLevel: processed.urgencyLevel,
      });
    }

    const nowIso = new Date().toISOString();
    upsertGmailConnection(req.db, {
      userId,
      gmailAddress: connection.gmailAddress,
      accessToken: result.credentials.access_token ?? connection.accessToken ?? null,
      refreshToken: result.credentials.refresh_token ?? connection.refreshToken ?? null,
      scope: result.credentials.scope ?? connection.scope ?? null,
      tokenType: result.credentials.token_type ?? connection.tokenType ?? null,
      expiryDate: result.credentials.expiry_date ?? connection.expiryDate ?? null,
      historyId: result.latestHistoryId ?? connection.historyId ?? null,
      lastSyncAt: nowIso,
    });

    updateGmailSyncState(req.db, userId, {
      historyId: result.latestHistoryId ?? null,
      lastSyncAt: nowIso,
    });

    return res.json({
      ok: true,
      userId,
      ingested: items.length,
      query,
      nextPageToken: result.nextPageToken,
      items,
    });
  } catch (error) {
    return next(error);
  }
});

gmailRoutes.get("/profile", async (req, res, next) => {
  try {
    const userId = readUserId(req.query.userId, "default_user");
    const connection = getGmailConnection(req.db, userId);
    if (!connection) {
      return res.status(400).json({
        ok: false,
        error: `No Gmail connection for userId=${userId}.`,
      });
    }

    const profile = await fetchGmailProfile(connection);

    upsertGmailConnection(req.db, {
      userId,
      gmailAddress: profile.emailAddress ?? connection.gmailAddress,
      accessToken: profile.credentials.access_token ?? connection.accessToken ?? null,
      refreshToken: profile.credentials.refresh_token ?? connection.refreshToken ?? null,
      scope: profile.credentials.scope ?? connection.scope ?? null,
      tokenType: profile.credentials.token_type ?? connection.tokenType ?? null,
      expiryDate: profile.credentials.expiry_date ?? connection.expiryDate ?? null,
      historyId: profile.historyId ?? connection.historyId ?? null,
      lastSyncAt: connection.lastSyncAt ?? null,
    });

    return res.json({
      ok: true,
      userId,
      emailAddress: profile.emailAddress,
      messagesTotal: profile.messagesTotal,
      threadsTotal: profile.threadsTotal,
      historyId: profile.historyId,
    });
  } catch (error) {
    return next(error);
  }
});

gmailRoutes.delete("/connection", (req, res, next) => {
  try {
    const userId = readUserId(req.body.userId, "default_user");
    deleteGmailConnection(req.db, userId);
    res.json({
      ok: true,
      userId,
      disconnected: true,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = {
  gmailRoutes,
};
