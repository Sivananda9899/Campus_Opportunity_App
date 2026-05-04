const express = require("express");
const path = require("node:path");
const { db } = require("./db/database");
const { emailRoutes } = require("./routes/emailRoutes");
const { opportunityRoutes } = require("./routes/opportunityRoutes");
const { gmailRoutes } = require("./routes/gmailRoutes");

const app = express();
const port = Number(process.env.PORT ?? 4000);

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.use((req, _res, next) => {
  req.db = db;
  next();
});

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "campus-opportunity-intelligence-api",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/emails", emailRoutes);
app.use("/api/opportunities", opportunityRoutes);
app.use("/api/gmail", gmailRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    ok: false,
    error: err.message ?? "Internal server error",
  });
});

app.listen(port, () => {
  console.log(`Campus opportunity API running at http://localhost:${port}`);
});
