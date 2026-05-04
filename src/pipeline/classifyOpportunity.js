const { CATEGORY_RULES } = require("../config/taxonomy");

function includesAny(haystack, needles) {
  return needles.some((needle) => haystack.includes(needle));
}

function classifyOpportunity(email, metadata) {
  const sender = (email.sender ?? "").toLowerCase();
  const corpus = `${email.subject ?? ""}\n${email.body ?? ""}`.toLowerCase();

  let best = {
    path: ["General Announcements"],
    score: 0,
    confidence: 0.2,
  };

  for (const rule of CATEGORY_RULES) {
    let score = 0;

    if (rule.keywords) {
      for (const keyword of rule.keywords) {
        if (corpus.includes(keyword)) {
          score += 1;
        }
      }
    }

    if (rule.senders && includesAny(sender, rule.senders)) {
      score += 2;
    }

    if (score > best.score) {
      best = {
        path: rule.path,
        score,
        confidence: Math.min(0.98, 0.35 + score * 0.12),
      };
    }
  }

  if (best.score === 0 && metadata.benefits.includes("Free Food")) {
    return {
      categoryPath: ["Free Food Events", "Hostel Events"],
      confidence: 0.6,
    };
  }

  return {
    categoryPath: best.path,
    confidence: Number(best.confidence.toFixed(2)),
  };
}

module.exports = {
  classifyOpportunity,
};
