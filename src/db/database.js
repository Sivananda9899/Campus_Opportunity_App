const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");
const { initializeSchema } = require("./schema");
const { seedTaxonomy } = require("./seedTaxonomy");

const dataDir = path.resolve(__dirname, "../../data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, "opportunities.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

initializeSchema(db);
seedTaxonomy(db);

module.exports = {
  db,
};
