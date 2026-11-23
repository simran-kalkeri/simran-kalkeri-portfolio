export type Project = {
  id: string;
  title: string;
  category: "Software" | "Hardware";
  track: "Data" | "Software" | "AI / ML" | "IoT";
  short: string;
  overview: string;
  highlights: string[];
  stack: string[];
  repository: string;
  visual: "reconciliation" | "helmet" | "modernizer" | "pipeline" | "search" | "inventory";
  featured?: boolean;
};

export const profile = {
  name: "Simran Kalkeri",
  firstName: "Simran",
  github: "https://github.com/simran-kalkeri",
  introduction: "Exploring code, data & the physical world.",
  about: "My projects explore the connections between data systems, intelligent software and connected hardware. This is a collection of experiments, applications and things I’m learning by building.",
};

export const projects: Project[] = [
  {
    id: "payment-reconciliation",
    title: "Payment Reconciliation Engine",
    category: "Software",
    track: "Data",
    short: "Making sense of late, duplicate and inconsistent settlements.",
    overview: "A reconciliation engine that compares expected collections with synthetic bank and UPI settlement data. It combines exact and fuzzy matching, routes uncertain matches to review, and supports replay without duplicating records.",
    highlights: [
      "Stages and validates CSV records in PostgreSQL, preserving the original inputs and quarantining invalid rows.",
      "Uses exact reference matching followed by a constrained fuzzy pass; ambiguous candidates go to an exception workbench.",
      "Produces daily reports and preserves review decisions and audit history across replayed inputs.",
    ],
    stack: ["Python", "PostgreSQL", "SQLAlchemy", "RapidFuzz", "Docker", "pytest"],
    repository: "payment-reconciliation-engine",
    visual: "reconciliation",
    featured: true,
  },
  {
    id: "smart-helmet",
    title: "Smart Helmet System",
    category: "Hardware",
    track: "IoT",
    short: "Connecting motion sensing, accident detection and real-time monitoring.",
    overview: "An IoT accident-detection and monitoring project connecting ESP32 hardware, an MPU6050 motion sensor, a mobile application, a Node.js server and a web dashboard. The documentation also describes a TensorFlow Lite detection path and sensor-data collection.",
    highlights: [
      "Connects an ESP32 and MPU6050 to the server through MQTT; the mobile app can also provide sensor data.",
      "Includes a cancellation countdown before classifying an unacknowledged alert as high severity.",
      "A Next.js dashboard brings together telemetry, maps, alerts, event history and CSV export, with optional MongoDB persistence.",
    ],
    stack: ["ESP32", "C++", "MQTT", "React Native", "Node.js", "Next.js", "MongoDB", "TensorFlow Lite"],
    repository: "smart-helmet-system",
    visual: "helmet",
    featured: true,
  },
  {
    id: "modernizer-agent",
    title: "Modernizer Agent",
    category: "Software",
    track: "AI / ML",
    short: "A local code-modernization assistant with a human in the loop.",
    overview: "A LangGraph-based assistant using a local Ollama model to scan a repository, make a file-by-file plan, propose diffs and request approval. Its documented workflow verifies changes before committing and retries or reverts when verification fails.",
    highlights: [
      "Separates planning, execution, verification and memory in an iterative workflow.",
      "Shows diffs and asks for Apply, Skip or Quit before changing a file.",
      "Uses lint and test checks before committing, with SQLite error-and-fix memory.",
    ],
    stack: ["Python", "LangGraph", "Ollama", "SQLite", "pytest", "Git"],
    repository: "codebase-improvising-agent",
    visual: "modernizer",
  },
  {
    id: "self-healing-pipeline",
    title: "Self-Healing ML Pipeline",
    category: "Software",
    track: "AI / ML",
    short: "An agentic pipeline that diagnoses failures and chooses what to try next.",
    overview: "A goal-aware machine-learning pipeline built with LangGraph and Groq. It detects data problems, trains and evaluates a model, selects repairs, records action scores and stops when the goal is reached or further attempts stop helping.",
    highlights: [
      "Coordinates detection, training, evaluation, decision, repair, memory and validation nodes.",
      "Uses past action scores and distance to the F1 goal to guide the next step.",
      "Supports schema repair, data-type fixes, rebalancing, model changes and GridSearchCV tuning.",
    ],
    stack: ["Python", "LangGraph", "Groq", "scikit-learn", "Pandas"],
    repository: "self-healing-pipeline-agent",
    visual: "pipeline",
  },
  {
    id: "search-engine",
    title: "Kintsugi Search Engine",
    category: "Software",
    track: "Data",
    short: "Turning imperfect product queries into useful search results.",
    overview: "An e-commerce search and information-retrieval workspace, documented as internship work. It includes a structured-query parser and a larger search engine with inverted indexing, fuzzy matching, ranking, recommendations and web interfaces.",
    highlights: [
      "Parses exact phrases, key:value filters and numeric comparisons.",
      "Combines normalization, inverted indexing, fuzzy search and ranking for incomplete or misspelled queries.",
      "Provides Streamlit and Flask interfaces alongside workflow and system-design documentation.",
    ],
    stack: ["Python", "Flask", "Streamlit", "Pandas", "Information retrieval"],
    repository: "search-engine",
    visual: "search",
  },
  {
    id: "inventory-management",
    title: "Inventory Management System",
    category: "Software",
    track: "Software",
    short: "A focused application for products, quantities and stock visibility.",
    overview: "An educational MERN-stack application for adding, viewing and updating inventory products. Its repository documents stock-level indicators, client and server validation and a React interface that updates without reloading the page.",
    highlights: [
      "Provides product creation, listing and quantity-update routes.",
      "Shows in-stock, low-stock and out-of-stock states.",
      "Uses React and Vite on the frontend with Express, MongoDB and Mongoose on the backend.",
    ],
    stack: ["React", "Vite", "Node.js", "Express", "MongoDB", "Mongoose"],
    repository: "inventory-management-system",
    visual: "inventory",
  },
];

export function repositoryUrl(project: Project) {
  return profile.github + "/" + project.repository;
}

export function sourceUrl(project: Project) {
  return repositoryUrl(project) + "/blob/main/README.md";
}

export const skillGroups = [
  { title: "Languages", skills: ["Python", "TypeScript", "JavaScript", "C++"] },
  { title: "Applications & data", skills: ["React", "Next.js", "Node.js", "PostgreSQL", "MongoDB", "Flask"] },
  { title: "AI & retrieval", skills: ["LangGraph", "Groq", "Ollama", "scikit-learn", "Fuzzy search"] },
  { title: "Connected hardware", skills: ["ESP32", "MPU6050", "MQTT", "TensorFlow Lite"] },
];

export type KnowledgeChunk = {
  id: string;
  title: string;
  text: string;
  url: string;
  projectId?: string;
  tags: string[];
};

export const knowledge: KnowledgeChunk[] = [
  {
    id: "profile",
    title: "About Simran",
    text: "Simran Kalkeri’s GitHub account is simran-kalkeri. The portfolio groups public repository projects into Software and Hardware, with Data, Software and AI / ML within Software. The public project collection includes payment reconciliation, a smart helmet, code modernization, an agentic ML pipeline, search and inventory management.",
    url: profile.github,
    tags: ["simran", "kalkeri", "name", "background", "portfolio", "about", "projects"],
  },
  {
    id: "skills",
    title: "Technologies in the projects",
    text: "Technologies documented across the selected repositories include Python, TypeScript, JavaScript, C++, React, Next.js, React Native, Node.js, Express, PostgreSQL, MongoDB, LangGraph, Groq, Ollama, scikit-learn, ESP32, MQTT and TensorFlow Lite. These are technologies found in project documentation, not proficiency ratings or a claim of professional employment.",
    url: profile.github,
    tags: ["skills", "technologies", "stack", "languages", "tools", "experience"],
  },
  {
    id: "personal-context",
    title: "Personal details and soft skills",
    text: "Education, employment history, availability, a resume, personal interests and specific examples of teamwork, leadership or communication have not yet been provided for this portfolio. Do not invent them or infer them from repository ownership. Refer visitors to Simran’s GitHub when an answer is not documented.",
    url: profile.github,
    tags: ["education", "employment", "resume", "availability", "soft", "teamwork", "leadership", "communication", "personal"],
  },
  ...projects.flatMap((p) => [
    { id: p.id + "-overview", title: p.title, text: p.overview, url: sourceUrl(p), projectId: p.id, tags: [p.category, p.track, p.repository, ...p.stack] },
    { id: p.id + "-design", title: p.title + " — approach", text: p.highlights.join(" "), url: sourceUrl(p), projectId: p.id, tags: [p.category, p.track, "architecture", "design", "how", ...p.stack] },
    { id: p.id + "-stack", title: p.title + " — technologies", text: p.title + " uses the following documented technologies: " + p.stack.join(", ") + ". Its README describes " + p.short.charAt(0).toLowerCase() + p.short.slice(1), url: sourceUrl(p), projectId: p.id, tags: [p.track, "technology", "tools", "stack", ...p.stack] },
  ]),
];
