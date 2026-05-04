const { google } = require("googleapis");

const DEFAULT_SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];
const DEFAULT_REDIRECT_URI = "http://localhost:4000/api/gmail/oauth2/callback";

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function getConfiguredScopes() {
  const fromEnv = process.env.GMAIL_SCOPES;
  if (!fromEnv) {
    return DEFAULT_SCOPES;
  }
  return fromEnv
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean);
}

function createOAuthClient(overrideRedirectUri = null) {
  const clientId = requireEnv("GMAIL_CLIENT_ID");
  const clientSecret = requireEnv("GMAIL_CLIENT_SECRET");
  const redirectUri = overrideRedirectUri ?? process.env.GMAIL_REDIRECT_URI ?? DEFAULT_REDIRECT_URI;
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

function encodeState(payload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeState(state) {
  if (!state) {
    return {};
  }
  try {
    return JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
  } catch (_error) {
    return {};
  }
}

function buildAuthUrl({ userId, redirectUri = null }) {
  const oauth2Client = createOAuthClient(redirectUri);
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: getConfiguredScopes(),
    state: encodeState({
      userId,
      redirectUri: redirectUri ?? process.env.GMAIL_REDIRECT_URI ?? DEFAULT_REDIRECT_URI,
    }),
  });
  return url;
}

async function exchangeCodeForTokens({ code, redirectUri = null }) {
  const oauth2Client = createOAuthClient(redirectUri);
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);
  return { oauth2Client, tokens };
}

function getOAuthClientForConnection(connection) {
  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials({
    access_token: connection.accessToken ?? undefined,
    refresh_token: connection.refreshToken ?? undefined,
    scope: connection.scope ?? undefined,
    token_type: connection.tokenType ?? undefined,
    expiry_date: connection.expiryDate ?? undefined,
  });
  return oauth2Client;
}

module.exports = {
  DEFAULT_REDIRECT_URI,
  createOAuthClient,
  getConfiguredScopes,
  buildAuthUrl,
  decodeState,
  exchangeCodeForTokens,
  getOAuthClientForConnection,
};
