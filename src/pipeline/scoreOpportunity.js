const dayjs = require("dayjs");

function getUrgency(deadlineIso) {
  if (!deadlineIso) {
    return { boost: 0, label: "low", isActive: true };
  }

  const deadline = dayjs(deadlineIso);
  if (!deadline.isValid()) {
    return { boost: 0, label: "low", isActive: true };
  }

  const now = dayjs();
  const daysLeft = deadline.startOf("day").diff(now.startOf("day"), "day");

  if (daysLeft < 0) {
    return { boost: -10, label: "expired", isActive: false };
  }
  if (daysLeft === 0) {
    return { boost: 35, label: "urgent", isActive: true };
  }
  if (daysLeft <= 2) {
    return { boost: 28, label: "high", isActive: true };
  }
  if (daysLeft <= 7) {
    return { boost: 16, label: "medium", isActive: true };
  }
  return { boost: 6, label: "low", isActive: true };
}

function getBenefitBoost(benefits) {
  const set = new Set(benefits);
  let score = 0;
  if (set.has("Stipend")) {
    score += 14;
  }
  if (set.has("Prize Money")) {
    score += 10;
  }
  if (set.has("Internship Opportunity")) {
    score += 12;
  }
  if (set.has("Certificate")) {
    score += 6;
  }
  if (set.has("Travel Grant")) {
    score += 8;
  }
  if (set.has("Free Food")) {
    score += 4;
  }
  return score;
}

function getCategoryBoost(categoryPath) {
  const top = categoryPath[0];
  if (!top) {
    return 0;
  }
  if (top === "Internships") {
    return 18;
  }
  if (top === "Scholarships") {
    return 16;
  }
  if (top === "Competitions") {
    return 10;
  }
  if (top === "Club Applications") {
    return 8;
  }
  return 4;
}

function matchesSubscription(categoryPath, subscriptions) {
  if (!subscriptions.length) {
    return false;
  }
  const itemPath = `All Opportunities > ${categoryPath.join(" > ")}`;
  return subscriptions.some((nodePath) => itemPath.startsWith(nodePath));
}

function scoreOpportunity({ categoryPath, deadline, benefits, subscriptions }) {
  const urgency = getUrgency(deadline);
  const base = 30;
  const categoryBoost = getCategoryBoost(categoryPath);
  const benefitBoost = getBenefitBoost(benefits);
  const personalizationBoost = matchesSubscription(categoryPath, subscriptions) ? 20 : 0;

  const rawScore = base + categoryBoost + benefitBoost + urgency.boost + personalizationBoost;
  const priorityScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  return {
    priorityScore,
    urgencyLevel: urgency.label,
    isActive: urgency.isActive,
  };
}

module.exports = {
  scoreOpportunity,
};
