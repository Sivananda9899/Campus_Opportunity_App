const TAXONOMY = {
  name: "All Opportunities",
  children: [
    {
      name: "Club Applications",
      children: [
        {
          name: "Technical Clubs",
          children: [{ name: "Coding" }, { name: "Robotics" }, { name: "AI" }],
        },
        {
          name: "Non-Technical Clubs",
          children: [{ name: "Literary" }, { name: "Design" }, { name: "Entrepreneurship" }],
        },
      ],
    },
    {
      name: "Cultural Events",
      children: [{ name: "Music" }, { name: "Dance" }, { name: "Drama" }, { name: "Festivals" }],
    },
    {
      name: "Free Food Events",
      children: [{ name: "Hostel Events" }, { name: "Department Events" }, { name: "Club Meets" }],
    },
    {
      name: "Scholarships",
      children: [{ name: "Merit-based" }, { name: "Need-based" }, { name: "External Grants" }],
    },
    {
      name: "Internships",
      children: [{ name: "Research Internships" }, { name: "Corporate Internships" }, { name: "Startup Internships" }],
    },
    {
      name: "Competitions",
      children: [{ name: "Hackathons" }, { name: "Case Competitions" }, { name: "Technical Challenges" }],
    },
    {
      name: "Workshops and Talks",
      children: [{ name: "Technical Workshops" }, { name: "Career Talks" }, { name: "Academic Seminars" }],
    },
    { name: "General Announcements" },
  ],
};

const CATEGORY_RULES = [
  {
    path: ["Club Applications", "Technical Clubs", "Coding"],
    keywords: ["club application", "coding club", "cp club", "competitive programming", "join us", "recruitment"],
    senders: ["coding", "cfi", "acm"],
  },
  {
    path: ["Club Applications", "Technical Clubs", "Robotics"],
    keywords: ["robotics club", "drone", "automation", "hardware", "electronics club"],
    senders: ["robotics", "nccr", "clt"],
  },
  {
    path: ["Club Applications", "Technical Clubs", "AI"],
    keywords: ["ai club", "machine learning", "deep learning", "data science", "nlp", "computer vision"],
    senders: ["ai", "ml", "analytics"],
  },
  {
    path: ["Cultural Events", "Music"],
    keywords: ["music night", "band", "battle of bands", "orchestra", "singing"],
  },
  {
    path: ["Cultural Events", "Dance"],
    keywords: ["dance", "choreo", "choreography", "crew audition"],
  },
  {
    path: ["Cultural Events", "Drama"],
    keywords: ["drama", "theatre", "play", "auditions", "acting"],
  },
  {
    path: ["Cultural Events", "Festivals"],
    keywords: ["saarang", "fest", "cultural fest", "celebration"],
  },
  {
    path: ["Free Food Events", "Hostel Events"],
    keywords: ["free food", "snacks", "dinner provided", "refreshments", "pizza", "lunch provided", "high tea"],
    senders: ["hostel"],
  },
  {
    path: ["Scholarships", "Merit-based"],
    keywords: ["merit scholarship", "cgpa", "academic excellence", "fellowship"],
  },
  {
    path: ["Scholarships", "Need-based"],
    keywords: ["financial aid", "need based", "fee waiver", "aid application"],
  },
  {
    path: ["Scholarships", "External Grants"],
    keywords: ["external scholarship", "foundation", "international scholarship", "grant"],
  },
  {
    path: ["Internships", "Research Internships"],
    keywords: ["research internship", "summer research", "ra position", "professor", "lab internship"],
    senders: ["research", "lab", "prof"],
  },
  {
    path: ["Internships", "Corporate Internships"],
    keywords: ["internship", "campus internship", "placement office", "industrial internship", "ppi", "ppo"],
    senders: ["placement", "career", "cdc"],
  },
  {
    path: ["Internships", "Startup Internships"],
    keywords: ["startup internship", "early stage startup", "founder office"],
    senders: ["nirmaan", "incubation"],
  },
  {
    path: ["Competitions", "Hackathons"],
    keywords: ["hackathon", "buildathon", "24-hour coding", "ideathon"],
  },
  {
    path: ["Competitions", "Case Competitions"],
    keywords: ["case competition", "case study", "consulting challenge", "strategy challenge"],
  },
  {
    path: ["Competitions", "Technical Challenges"],
    keywords: ["contest", "challenge", "coding competition", "problem statement", "prototype challenge"],
  },
  {
    path: ["Workshops and Talks", "Technical Workshops"],
    keywords: ["workshop", "hands-on session", "bootcamp", "masterclass"],
  },
  {
    path: ["Workshops and Talks", "Career Talks"],
    keywords: ["career talk", "alumni talk", "industry session", "placement prep"],
  },
  {
    path: ["Workshops and Talks", "Academic Seminars"],
    keywords: ["seminar", "colloquium", "guest lecture", "research talk"],
  },
];

function flattenTaxonomy(node, parentPath = null, currentPath = null, depth = 0, rows = []) {
  const path = currentPath ? `${currentPath} > ${node.name}` : node.name;
  rows.push({
    name: node.name,
    path,
    parentPath,
    depth,
  });

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      flattenTaxonomy(child, path, path, depth + 1, rows);
    }
  }

  return rows;
}

module.exports = {
  TAXONOMY,
  CATEGORY_RULES,
  flattenTaxonomy,
};
