const dayjs = require("dayjs");
const { google } = require("googleapis");
const { getOAuthClientForConnection } = require("./gmailAuth");

function decodeBase64Url(input) {
  if (!input) {
    return "";
  }
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf8");
}

function getHeaderValue(headers, key) {
  if (!Array.isArray(headers)) {
    return null;
  }
  const found = headers.find((header) => header.name.toLowerCase() === key.toLowerCase());
  return found?.value ?? null;
}

function stripHtml(htmlText) {
  return htmlText
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function getTextFromPart(part, mimeType) {
  if (!part?.body?.data) {
    return "";
  }
  const decoded = decodeBase64Url(part.body.data);
  if (mimeType === "text/html") {
    return stripHtml(decoded);
  }
  return decoded;
}

function extractBodyFromPayload(payload) {
  if (!payload) {
    return "";
  }

  const queue = [payload];
  let htmlFallback = "";

  while (queue.length) {
    const part = queue.shift();
    if (!part) {
      continue;
    }

    if (part.mimeType === "text/plain") {
      const text = getTextFromPart(part, "text/plain");
      if (text) {
        return text;
      }
    }

    if (part.mimeType === "text/html") {
      const text = getTextFromPart(part, "text/html");
      if (text && !htmlFallback) {
        htmlFallback = text;
      }
    }

    if (Array.isArray(part.parts)) {
      for (const child of part.parts) {
        queue.push(child);
      }
    }
  }

  return htmlFallback;
}

function parseReceivedAt({ dateHeader, internalDate }) {
  const fromHeader = dateHeader ? dayjs(dateHeader) : null;
  if (fromHeader?.isValid()) {
    return fromHeader.toISOString();
  }
  if (internalDate) {
    return dayjs(Number(internalDate)).toISOString();
  }
  return dayjs().toISOString();
}

function toNormalizedEmail(message) {
  const payload = message.payload ?? {};
  const headers = payload.headers ?? [];

  const subject = getHeaderValue(headers, "Subject") ?? message.snippet ?? "Untitled";
  const sender = getHeaderValue(headers, "From") ?? "unknown@gmail.com";
  const dateHeader = getHeaderValue(headers, "Date");
  const body = extractBodyFromPayload(payload) || message.snippet || "";

  return {
    externalId: `gmail:${message.id}`,
    sender,
    subject,
    body,
    receivedAt: parseReceivedAt({ dateHeader, internalDate: message.internalDate }),
    raw: {
      id: message.id,
      threadId: message.threadId,
      labelIds: message.labelIds ?? [],
      snippet: message.snippet ?? "",
      historyId: message.historyId ?? null,
    },
  };
}

async function fetchGmailMessages(connection, options = {}) {
  const oauth2Client = getOAuthClientForConnection(connection);
  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const list = await gmail.users.messages.list({
    userId: "me",
    maxResults: options.maxResults ?? 25,
    q: options.query ?? "newer_than:14d",
    pageToken: options.pageToken ?? undefined,
  });

  const messages = list.data.messages ?? [];
  const normalized = [];
  let newestHistoryId = connection.historyId ?? null;

  for (const item of messages) {
    const full = await gmail.users.messages.get({
      userId: "me",
      id: item.id,
      format: "full",
    });
    const message = full.data;
    normalized.push(toNormalizedEmail(message));
    if (message.historyId && (!newestHistoryId || Number(message.historyId) > Number(newestHistoryId))) {
      newestHistoryId = message.historyId;
    }
  }

  return {
    emails: normalized,
    nextPageToken: list.data.nextPageToken ?? null,
    latestHistoryId: newestHistoryId,
    credentials: oauth2Client.credentials,
  };
}

async function fetchGmailProfile(connection) {
  const oauth2Client = getOAuthClientForConnection(connection);
  const gmail = google.gmail({ version: "v1", auth: oauth2Client });
  const profile = await gmail.users.getProfile({ userId: "me" });
  return {
    emailAddress: profile.data.emailAddress ?? null,
    historyId: profile.data.historyId ?? null,
    messagesTotal: profile.data.messagesTotal ?? null,
    threadsTotal: profile.data.threadsTotal ?? null,
    credentials: oauth2Client.credentials,
  };
}

module.exports = {
  fetchGmailMessages,
  fetchGmailProfile,
};
