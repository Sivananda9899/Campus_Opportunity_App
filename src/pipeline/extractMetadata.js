const dayjs = require("dayjs");
const customParseFormat = require("dayjs/plugin/customParseFormat");

dayjs.extend(customParseFormat);

const DEADLINE_KEYWORDS = ["deadline", "apply by", "last date", "register by", "registration closes", "due date"];
const ELIGIBILITY_KEYWORDS = ["eligibility", "eligible", "who can apply", "open to"];
const BENEFIT_KEYWORDS = [
  { phrase: "stipend", label: "Stipend" },
  { phrase: "prize", label: "Prize Money" },
  { phrase: "cash prize", label: "Prize Money" },
  { phrase: "certificate", label: "Certificate" },
  { phrase: "free food", label: "Free Food" },
  { phrase: "refreshments", label: "Free Food" },
  { phrase: "lunch provided", label: "Free Food" },
  { phrase: "dinner provided", label: "Free Food" },
  { phrase: "travel grant", label: "Travel Grant" },
  { phrase: "internship offer", label: "Internship Opportunity" },
];

const DATE_PATTERNS = [
  "D/M/YYYY",
  "DD/MM/YYYY",
  "D-M-YYYY",
  "DD-MM-YYYY",
  "D/M/YY",
  "DD/MM/YY",
  "D MMM YYYY",
  "DD MMM YYYY",
  "D MMMM YYYY",
  "DD MMMM YYYY",
  "MMM D YYYY",
  "MMMM D YYYY",
  "D MMM",
  "DD MMM",
  "D MMMM",
  "DD MMMM",
];

function normalizeText(email) {
  return `${email.subject ?? ""}\n${email.body ?? ""}`.replace(/\r/g, "");
}

function extractLinks(text) {
  const links = text.match(/https?:\/\/[^\s)]+/gi) ?? [];
  return [...new Set(links)];
}

function findLineByKeywords(lines, keywords) {
  return lines.find((line) => keywords.some((keyword) => line.toLowerCase().includes(keyword))) ?? null;
}

function extractDateFromText(text, baseDate) {
  if (!text) {
    return null;
  }
  const lowered = text.toLowerCase();
  if (lowered.includes("today")) {
    return dayjs(baseDate).endOf("day").toISOString();
  }
  if (lowered.includes("tomorrow")) {
    return dayjs(baseDate).add(1, "day").endOf("day").toISOString();
  }

  const numeric = text.match(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g) ?? [];
  const monthName =
    text.match(
      /\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s*\d{0,4}\b/gi,
    ) ?? [];

  const candidates = [...numeric, ...monthName].map((token) => token.replace(",", "").replace(/\.$/, ""));

  for (const token of candidates) {
    for (const pattern of DATE_PATTERNS) {
      let parsed = dayjs(token, pattern, true);
      if (!parsed.isValid() && !pattern.includes("YYYY")) {
        parsed = dayjs(`${token} ${dayjs(baseDate).year()}`, `${pattern} YYYY`, true);
      }
      if (parsed.isValid()) {
        if (parsed.isBefore(dayjs(baseDate).subtract(30, "day"))) {
          parsed = parsed.add(1, "year");
        }
        return parsed.endOf("day").toISOString();
      }
    }
  }

  return null;
}

function extractEligibility(lines) {
  const line = findLineByKeywords(lines, ELIGIBILITY_KEYWORDS);
  if (!line) {
    return null;
  }
  return line.replace(/^(eligibility|eligible|who can apply|open to)\s*[:\-]?\s*/i, "").trim();
}

function extractBenefits(text) {
  const lowered = text.toLowerCase();
  const benefits = BENEFIT_KEYWORDS
    .filter((item) => lowered.includes(item.phrase))
    .map((item) => item.label);
  return [...new Set(benefits)];
}

function extractLocation(lines) {
  const locationLine =
    lines.find((line) => /^(venue|location)\s*[:\-]/i.test(line)) ??
    lines.find((line) => /\b(at|venue)\b/i.test(line) && /iitm|iit madras|hostel|hall|auditorium/i.test(line));

  if (!locationLine) {
    return null;
  }

  return locationLine.replace(/^(venue|location)\s*[:\-]\s*/i, "").trim();
}

function summarizeBody(body) {
  const cleaned = body.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 240) {
    return cleaned;
  }
  return `${cleaned.slice(0, 237)}...`;
}

function extractMetadata(email) {
  const referenceDate = email.receivedAt ? dayjs(email.receivedAt) : dayjs();
  const mergedText = normalizeText(email);
  const lines = mergedText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const deadlineLine = findLineByKeywords(lines, DEADLINE_KEYWORDS);
  const inferredDeadline = extractDateFromText(deadlineLine ?? mergedText, referenceDate);

  return {
    title: (email.subject ?? "Untitled Opportunity").replace(/\s+/g, " ").trim(),
    description: summarizeBody(email.body ?? ""),
    deadline: inferredDeadline,
    eligibility: extractEligibility(lines),
    benefits: extractBenefits(mergedText),
    location: extractLocation(lines),
    links: extractLinks(mergedText),
  };
}

module.exports = {
  extractMetadata,
};
