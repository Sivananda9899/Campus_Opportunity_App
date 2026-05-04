const { db } = require("../db/database");
const { processIncomingEmail } = require("../pipeline/processEmail");
const { buildTree, refreshTreeCounts } = require("../db/seedTaxonomy");
const { listOpportunities, getDailySummary, setSubscription } = require("../db/repository");

function run() {
  db.exec("DELETE FROM opportunities; DELETE FROM emails; DELETE FROM user_subscriptions;");

  setSubscription(db, "student_1", "All Opportunities > Internships");

  const examples = [
    {
      externalId: "sample_mail_1",
      sender: "placements@iitm.ac.in",
      subject: "Corporate Internship Drive - Apply by 22 Apr 2026",
      body: "Eligibility: Open to BTech 3rd year and Dual Degree students. Stipend provided. Apply by 22 Apr 2026. Link: https://example.com/intern",
      receivedAt: "2026-04-20T09:15:00+05:30",
    },
    {
      externalId: "sample_mail_2",
      sender: "hostel5@smail.iitm.ac.in",
      subject: "Movie Night + Free Food at Hostel 5",
      body: "Free food and refreshments for all residents. Venue: Hostel 5 common hall. Register by 21/04/2026",
      receivedAt: "2026-04-20T12:30:00+05:30",
    },
    {
      externalId: "sample_mail_3",
      sender: "research.office@iitm.ac.in",
      subject: "Summer Research Internship in AI Lab",
      body: "Who can apply: BTech, MTech students with ML background. Last date: 30 Apr 2026. Internship offer and certificate provided.",
      receivedAt: "2026-04-20T14:20:00+05:30",
    },
  ];

  for (const email of examples) {
    processIncomingEmail(db, email, "student_1");
  }

  refreshTreeCounts(db);
  const items = listOpportunities(db, { limit: 20 });
  const tree = buildTree(db, "student_1");
  const summary = getDailySummary(db, "2026-04-20");

  console.log("SMOKE TEST RESULT");
  console.log("=================");
  console.log(`Items extracted: ${items.length}`);
  console.log(
    items.map((item) => ({
      title: item.title,
      categoryPath: item.categoryPath.join(" > "),
      priority: item.priorityScore,
      urgency: item.urgencyLevel,
      deadline: item.deadline,
    })),
  );
  console.log("Root count:", tree.itemCount);
  console.log("Top categories:", summary.topCategories.slice(0, 5));
  console.log("Urgent count:", summary.totals.urgent);
}

run();
