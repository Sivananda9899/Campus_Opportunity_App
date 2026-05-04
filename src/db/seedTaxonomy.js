const { TAXONOMY, flattenTaxonomy } = require("../config/taxonomy");

function seedTaxonomy(db) {
  const rows = flattenTaxonomy(TAXONOMY);
  const insert = db.prepare(`
    INSERT OR IGNORE INTO tree_nodes (name, path, parent_path, depth)
    VALUES (?, ?, ?, ?)
  `);

  const txn = db.transaction(() => {
    for (const row of rows) {
      insert.run(row.name, row.path, row.parentPath, row.depth);
    }
  });

  txn();
}

function refreshTreeCounts(db) {
  const reset = db.prepare("UPDATE tree_nodes SET item_count = 0");
  const increment = db.prepare("UPDATE tree_nodes SET item_count = item_count + 1 WHERE path = ?");
  const opportunities = db
    .prepare("SELECT category_path FROM opportunities WHERE is_active = 1")
    .all();

  const txn = db.transaction(() => {
    reset.run();
    for (const row of opportunities) {
      const parts = JSON.parse(row.category_path);
      increment.run("All Opportunities");
      for (let i = 0; i < parts.length; i += 1) {
        const path = `All Opportunities > ${parts.slice(0, i + 1).join(" > ")}`;
        increment.run(path);
      }
    }
  });

  txn();
}

function buildTree(db, userId = null) {
  const rows = db
    .prepare("SELECT name, path, parent_path AS parentPath, depth, item_count AS itemCount FROM tree_nodes ORDER BY depth, name")
    .all();

  const subscriptions = userId
    ? new Set(
        db
          .prepare("SELECT node_path FROM user_subscriptions WHERE user_id = ?")
          .all(userId)
          .map((row) => row.node_path),
      )
    : new Set();

  const nodeMap = new Map();
  for (const row of rows) {
    nodeMap.set(row.path, {
      name: row.name,
      path: row.path,
      depth: row.depth,
      itemCount: row.itemCount,
      subscribed: subscriptions.has(row.path),
      children: [],
    });
  }

  let root = null;
  for (const row of rows) {
    const node = nodeMap.get(row.path);
    if (!row.parentPath) {
      root = node;
      continue;
    }
    const parent = nodeMap.get(row.parentPath);
    if (parent) {
      parent.children.push(node);
    }
  }

  return root;
}

module.exports = {
  seedTaxonomy,
  refreshTreeCounts,
  buildTree,
};
