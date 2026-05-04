const state = {
  summary: null,
  tree: null,
  opportunities: [],
};

function $(id) {
  return document.getElementById(id);
}

function setStatus(text, isError = false) {
  const el = $("statusText");
  el.textContent = text;
  el.style.color = isError ? "#ffb5b5" : "";
}

function getUserId() {
  return $("userIdInput").value.trim() || "student_123";
}

function formatDate(value) {
  if (!value) {
    return "No deadline";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString();
}

function urgencyPill(level) {
  const safe = String(level || "low");
  const cls = safe === "urgent" || safe === "high" ? "pill urgent" : "pill";
  return `<span class="${cls}">${safe.toUpperCase()}</span>`;
}

function setTodayDefault() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  $("summaryDateInput").value = `${yyyy}-${mm}-${dd}`;
}

async function apiJson(url, options = undefined) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed: ${response.status}`);
  }
  return response.json();
}

function renderKpis(summary) {
  $("kpiActive").textContent = summary?.totals?.active ?? 0;
  $("kpiReceivedToday").textContent = summary?.totals?.receivedToday ?? 0;
  $("kpiDueToday").textContent = summary?.totals?.dueToday ?? 0;
  $("kpiDueSoon").textContent = summary?.totals?.dueSoon ?? 0;
  $("kpiUrgent").textContent = summary?.totals?.urgent ?? 0;
}

function renderBars(summary) {
  const root = $("categoryBars");
  root.innerHTML = "";
  const categories = summary?.topCategories ?? [];
  if (!categories.length) {
    root.innerHTML = `<p class="empty">No categories yet.</p>`;
    return;
  }

  const maxCount = Math.max(...categories.map((item) => item.count), 1);
  for (const item of categories) {
    const row = document.createElement("div");
    row.className = "bar-row";
    const width = Math.max(4, Math.round((item.count / maxCount) * 100));
    row.innerHTML = `
      <span class="bar-label">${item.category}</span>
      <span class="bar-track"><span class="bar-fill" style="width:${width}%"></span></span>
      <span class="bar-value">${item.count}</span>
    `;
    root.appendChild(row);
  }
}

function renderItems(listId, items) {
  const root = $(listId);
  root.innerHTML = "";
  if (!items.length) {
    root.innerHTML = `<li class="empty">No items.</li>`;
    return;
  }
  for (const item of items) {
    const li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `
      <p class="item-title">${item.title}</p>
      <p class="item-meta">
        <span>${item.categoryPath.join(" > ")}</span>
        <span>${formatDate(item.deadline)}</span>
        ${urgencyPill(item.urgencyLevel)}
      </p>
    `;
    root.appendChild(li);
  }
}

function renderSummary() {
  const summary = state.summary;
  renderKpis(summary);
  renderBars(summary);
  renderItems("urgentList", summary?.urgent ?? []);
  renderItems("dueTodayList", summary?.dueToday ?? []);
  renderItems("dueSoonList", summary?.dueSoon ?? []);
}

function renderTreeNode(node) {
  const details = document.createElement("details");
  details.className = "tree-node";
  details.open = node.depth < 1;

  const summary = document.createElement("summary");
  const label = document.createElement("span");
  label.textContent = node.name;

  const right = document.createElement("span");
  right.className = "item-meta";
  right.innerHTML = `<span class="pill">${node.itemCount} items</span>${
    node.subscribed ? '<span class="pill">Subscribed</span>' : ""
  }`;
  summary.appendChild(label);
  summary.appendChild(right);
  details.appendChild(summary);

  const childrenWrap = document.createElement("div");
  childrenWrap.className = "tree-children";

  if (Array.isArray(node.children) && node.children.length) {
    for (const child of node.children) {
      childrenWrap.appendChild(renderTreeNode(child));
    }
  } else {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Leaf node";
    childrenWrap.appendChild(empty);
  }

  details.appendChild(childrenWrap);
  return details;
}

function renderTree() {
  const root = $("treeRoot");
  root.innerHTML = "";
  if (!state.tree) {
    root.innerHTML = `<p class="empty">No tree data.</p>`;
    return;
  }
  root.appendChild(renderTreeNode(state.tree));
}

function renderOpportunities() {
  const body = $("opportunitiesTableBody");
  body.innerHTML = "";
  if (!state.opportunities.length) {
    body.innerHTML = `<tr><td colspan="5" class="empty">No opportunities found.</td></tr>`;
    return;
  }

  for (const item of state.opportunities) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.title}</td>
      <td>${item.categoryPath.join(" > ")}</td>
      <td>${formatDate(item.deadline)}</td>
      <td>${urgencyPill(item.urgencyLevel)}</td>
      <td>${item.priorityScore}</td>
    `;
    body.appendChild(tr);
  }
}

async function loadSummary() {
  const date = $("summaryDateInput").value;
  const data = await apiJson(`/api/opportunities/daily-summary?date=${encodeURIComponent(date)}`);
  state.summary = data.summary;
  renderSummary();
}

async function loadTree() {
  const userId = getUserId();
  const data = await apiJson(`/api/opportunities/tree?userId=${encodeURIComponent(userId)}`);
  state.tree = data.tree;
  renderTree();
}

async function loadOpportunities() {
  const data = await apiJson("/api/opportunities?limit=40");
  state.opportunities = data.items ?? [];
  renderOpportunities();
}

async function refreshDashboard() {
  setStatus("Refreshing summary, tree, and opportunities...");
  try {
    await Promise.all([loadSummary(), loadTree(), loadOpportunities()]);
    $("lastUpdated").textContent = `Last updated: ${new Date().toLocaleString()}`;
    setStatus("Dashboard refreshed.");
  } catch (error) {
    setStatus(`Refresh failed: ${error.message}`, true);
  }
}

async function syncGmail() {
  const userId = getUserId();
  const query = $("gmailQueryInput").value.trim() || "newer_than:14d";
  const maxResults = Number($("gmailMaxInput").value || 30);

  setStatus("Syncing Gmail...");
  try {
    const data = await apiJson("/api/gmail/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        query,
        maxResults,
      }),
    });

    setStatus(`Gmail sync complete: ${data.ingested} email(s) processed.`);
    await refreshDashboard();
  } catch (error) {
    setStatus(`Gmail sync failed: ${error.message}`, true);
  }
}

function connectGmail() {
  const userId = getUserId();
  window.location.href = `/api/gmail/connect?userId=${encodeURIComponent(userId)}`;
}

function wireEvents() {
  $("refreshAllBtn").addEventListener("click", refreshDashboard);
  $("loadSummaryBtn").addEventListener("click", async () => {
    try {
      await loadSummary();
      setStatus("Summary loaded.");
    } catch (error) {
      setStatus(`Summary failed: ${error.message}`, true);
    }
  });
  $("loadTreeBtn").addEventListener("click", async () => {
    try {
      await loadTree();
      setStatus("Tree loaded.");
    } catch (error) {
      setStatus(`Tree failed: ${error.message}`, true);
    }
  });
  $("syncGmailBtn").addEventListener("click", syncGmail);
  $("connectGmailBtn").addEventListener("click", connectGmail);
}

async function bootstrap() {
  setTodayDefault();
  wireEvents();
  await refreshDashboard();
}

bootstrap();
