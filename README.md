# Campus Opportunity Intelligence API (IITM-focused MVP)

Backend MVP that transforms unstructured academic emails into a structured opportunity graph with:

- metadata extraction (`deadline`, `eligibility`, `benefits`, `links`, `location`)
- hierarchical category mapping into a tree
- priority scoring with urgency + value + personalization
- daily summaries and urgency-focused output

## Quick Start

```bash
npm install
npm run dev
```

Server starts on `http://localhost:4000`.
Dashboard UI: `http://localhost:4000/`

## API Endpoints

- `GET /health`
- `POST /api/emails/ingest`
- `POST /api/emails/ingest-batch`
- `GET /api/opportunities?category=Internships%20%3E%20Research%20Internships&urgencyLevel=high&limit=20`
- `GET /api/opportunities/tree?userId=user_1`
- `GET /api/opportunities/daily-summary?date=2026-04-20`
- `POST /api/opportunities/subscriptions`
- `DELETE /api/opportunities/subscriptions`
- `GET /api/gmail/auth-url?userId=student_123`
- `GET /api/gmail/connect?userId=student_123`
- `GET /api/gmail/oauth2/callback`
- `GET /api/gmail/connection?userId=student_123`
- `GET /api/gmail/profile?userId=student_123`
- `POST /api/gmail/sync`
- `DELETE /api/gmail/connection`

## Sample Ingest Payload

```json
{
  "userId": "student_123",
  "externalId": "mail_001",
  "sender": "placements@iitm.ac.in",
  "subject": "Summer Internship Opportunity - Apply by 25 Apr 2026",
  "body": "Open to BTech and Dual Degree students. Stipend available. Apply by 25 Apr 2026. Details: https://example.com/apply",
  "receivedAt": "2026-04-20T08:00:00+05:30"
}
```

## Connect Real Gmail (Free Method)

This app uses the official Gmail API with OAuth. For normal student/personal testing, this is a free method.

### 1) Create Google OAuth credentials

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create/select a project.
3. Enable **Gmail API** for that project.
4. Configure OAuth consent screen (External is fine for personal testing).
5. Create an OAuth Client ID (Web application).
6. Add authorized redirect URI:
   - `http://localhost:4000/api/gmail/oauth2/callback`

### 2) Set environment variables (PowerShell)

```powershell
$env:GMAIL_CLIENT_ID="your-client-id.apps.googleusercontent.com"
$env:GMAIL_CLIENT_SECRET="your-client-secret"
$env:GMAIL_REDIRECT_URI="http://localhost:4000/api/gmail/oauth2/callback"
$env:GMAIL_SCOPES="https://www.googleapis.com/auth/gmail.readonly"
```

You can also copy `.env.example` values into your own `.env` management flow.

### 3) Start app and connect account

```powershell
npm.cmd run dev
```

Open this in browser (recommended, no copy-paste issues):

```powershell
Start-Process "http://localhost:4000/api/gmail/connect?userId=student_123"
```

Or get auth URL manually:

```powershell
Invoke-RestMethod "http://localhost:4000/api/gmail/auth-url?userId=student_123"
```

Open `authUrl` returned in browser, login with your IITM mail, and allow read access.

### 4) Sync real emails into opportunity graph

```powershell
$body = @{
  userId = "student_123"
  maxResults = 30
  query = "newer_than:14d"
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
  -Uri "http://localhost:4000/api/gmail/sync" `
  -ContentType "application/json" `
  -Body $body
```

Then inspect:

```powershell
Invoke-RestMethod "http://localhost:4000/api/opportunities/tree?userId=student_123"
Invoke-RestMethod "http://localhost:4000/api/opportunities/daily-summary"
```
