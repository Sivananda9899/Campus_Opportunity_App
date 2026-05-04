const dayjs = require("dayjs");
const { extractMetadata } = require("./extractMetadata");
const { classifyOpportunity } = require("./classifyOpportunity");
const { scoreOpportunity } = require("./scoreOpportunity");
const { upsertEmail, upsertOpportunity, getUserSubscriptions } = require("../db/repository");
const { refreshTreeCounts } = require("../db/seedTaxonomy");

function normalizeIncomingEmail(payload) {
  const now = dayjs().toISOString();
  return {
    externalId: payload.externalId ?? payload.messageId ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    sender: payload.sender ?? "unknown@unknown",
    subject: payload.subject ?? "Untitled Opportunity",
    body: payload.body ?? "",
    receivedAt: payload.receivedAt ?? now,
    raw: payload.raw ?? payload,
  };
}

function processIncomingEmail(db, payload, userId = null) {
  const email = normalizeIncomingEmail(payload);
  const metadata = extractMetadata(email);
  const classification = classifyOpportunity(email, metadata);
  const subscriptions = getUserSubscriptions(db, userId);
  const scoring = scoreOpportunity({
    categoryPath: classification.categoryPath,
    deadline: metadata.deadline,
    benefits: metadata.benefits,
    subscriptions,
  });

  const opportunityPayload = {
    title: metadata.title,
    description: metadata.description,
    categoryPath: classification.categoryPath,
    confidence: classification.confidence,
    deadline: metadata.deadline,
    eligibility: metadata.eligibility,
    benefits: metadata.benefits.join(", ") || null,
    location: metadata.location,
    links: metadata.links,
    priorityScore: scoring.priorityScore,
    urgencyLevel: scoring.urgencyLevel,
    isActive: scoring.isActive,
  };

  const tx = db.transaction(() => {
    const emailId = upsertEmail(db, email);
    const opportunityId = upsertOpportunity(db, emailId, opportunityPayload);
    refreshTreeCounts(db);
    return { emailId, opportunityId };
  });

  const result = tx();

  return {
    id: result.opportunityId,
    emailId: result.emailId,
    ...opportunityPayload,
    subscriptionsApplied: subscriptions.length,
  };
}

module.exports = {
  processIncomingEmail,
};
