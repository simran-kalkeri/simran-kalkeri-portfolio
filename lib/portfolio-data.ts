export type Project = {
  id: string;
  title: string;
  category: "Software" | "Hardware";
  track: "Data" | "Software" | "AI / ML" | "IoT";
  short: string;
  overview: string;
  highlights: string[];
  stack: string[];
  /** Public GitHub repository name; omitted for private projects. */
  repository?: string;
  live?: string;
  stat?: { value: string; label: string };
  visual: "cobot" | "echolens" | "webvla" | "reconciliation" | "helmet" | "synapse";
  /** Path to a short workflow demo video under /public. Empty until recorded. */
  video?: string;
  context?: string;
};

export type MinorProject = { title: string; note: string; overview: string; stack: string[]; track: Project["track"]; tag?: string; repository: string };

export const profile = {
  name: "Simran Kalkeri",
  firstName: "Simran",
  github: "https://github.com/simran-kalkeri",
  linkedin: "https://www.linkedin.com/in/simran-kalkeri",
  email: "kalkerisimran26@gmail.com",
  introduction: "Exploring code, data & the physical world.",
  about: "My projects explore the connections between data systems, intelligent software and connected hardware. This is a collection of experiments, applications and things I’m learning by building.",
};

export const projects: Project[] = [
  {
    id: "cobot",
    title: "Cobot",
    category: "Software",
    track: "Software",
    short: "Assessing team projects and each student’s own understanding, with faculty in control.",
    overview: "Cobot is a collaborative project assessment platform for colleges. It reads a team’s project material and GitHub repository, builds a structured understanding of what was actually built, prepares mixed question papers grounded in that project, and produces scores that faculty review, approve and publish. LLMs only work inside bounded, validated steps; they never control access, workflow state, answer keys or publication.",
    highlights: [
      "Institutional hierarchy from colleges and departments down to cohorts, teams and students, with role boundaries enforced in the backend.",
      "Analyses a team’s GitHub repository at an exact commit with static analysis only, separating what the documentation claims from what the code shows.",
      "Prepares fixed mixed papers (MCQ plus descriptive) across seven subject engines, with project-grounded questions checked by deterministic validation.",
      "Scores MCQs instantly against official answer keys, evaluates descriptive answers afterwards, and routes everything through faculty review, retests and audit.",
    ],
    stack: ["FastAPI", "Next.js", "React", "TypeScript", "SQLAlchemy", "Alembic", "SQLite", "Ollama", "GitPython"],
    stat: { value: "7", label: "subject engines, from data structures to networks" },
    visual: "cobot",
  },
  {
    id: "echolens",
    title: "EchoLens",
    category: "Software",
    track: "Data",
    short: "Turning app reviews, support chats and surveys into evidence-backed product insights.",
    overview: "EchoLens is a customer-feedback intelligence platform. An offline pipeline cleans feedback, enriches it with a distilled multi-task model, discovers themes and spots emerging issues; a FastAPI service and a nine-view dashboard serve the results, and a live AI analyst answers questions with cited, verified evidence.",
    highlights: [
      "Predicts sentiment, intent, urgency and aspect-level sentiment with a student model distilled from teacher labels.",
      "Discovers and names themes with embeddings, UMAP and HDBSCAN, and flags spikes against trailing baselines.",
      "A live analyst retrieves evidence, streams answers with citations and scores how well each claim is supported.",
      "Deployed: dashboard on GitHub Pages, API on Render with Swagger docs, CI and Docker.",
    ],
    stack: ["Python", "PySpark", "ModernBERT", "HDBSCAN", "FastAPI", "Next.js", "Groq", "Docker"],
    repository: "echolens",
    live: "https://simran-kalkeri.github.io/echolens/",
    stat: { value: "207,552", label: "feedback items processed in the live dataset" },
    visual: "echolens",
  },
  {
    id: "web-vla-agent",
    title: "Web VLA Agent",
    category: "Software",
    track: "AI / ML",
    short: "A vision-language-action agent that looks at real web pages and acts on them.",
    overview: "An end-to-end multimodal agent for autonomous web navigation. It takes a screenshot and the page’s elements, decides which element to act on and how (click, type or select), and steps through real websites in a Playwright environment. The backbone is Qwen2-VL-2B, fine-tuned with 4-bit QLoRA on human demonstrations from Multimodal-Mind2Web.",
    highlights: [
      "Fine-tunes Qwen2-VL-2B-Instruct with 4-bit QLoRA on Multimodal-Mind2Web (137 websites across 31 domains).",
      "Trains for robustness with DOM perturbation, visual augmentation and masked element text.",
      "Flags uncertain steps when beam-search candidates disagree on the action or target element.",
      "Evaluates element accuracy, action accuracy and task success across three held-out test splits.",
    ],
    stack: ["Python", "PyTorch", "Qwen2-VL", "QLoRA", "Transformers", "Playwright"],
    repository: "web-vla-agent",
    stat: { value: "2B", label: "parameter vision-language model, fine-tuned with QLoRA" },
    visual: "webvla",
  },
  {
    id: "payment-reconciliation",
    title: "Payment Reconciliation Engine",
    category: "Software",
    track: "Data",
    short: "Making sense of late, duplicate and inconsistent bank and UPI settlements.",
    overview: "A reconciliation engine that compares expected collections with bank and UPI settlement data. It combines exact and fuzzy matching, routes uncertain matches to review, and supports replay without duplicating records.",
    highlights: [
      "Stages and validates CSV records in PostgreSQL, preserving the original inputs and quarantining invalid rows.",
      "Uses exact reference matching followed by a constrained fuzzy pass; ambiguous candidates go to an exception workbench.",
      "Produces daily reports and preserves review decisions and audit history across replayed inputs.",
    ],
    stack: ["Python", "PostgreSQL", "SQLAlchemy", "RapidFuzz", "Docker", "pytest"],
    repository: "payment-reconciliation-engine",
    stat: { value: "12,248 / 12,260", label: "true pairs matched on the benchmark, with zero false links" },
    visual: "reconciliation",
  },
  {
    id: "smart-helmet",
    title: "Smart Helmet System",
    category: "Hardware",
    track: "IoT",
    short: "Detecting crashes on the road and getting help there fast.",
    overview: "An IoT accident-detection and monitoring system connecting ESP32 hardware, an MPU6050 motion sensor, a mobile application, a Node.js server and a web dashboard, with a TensorFlow Lite detection path and sensor-data collection.",
    highlights: [
      "Connects an ESP32 and MPU6050 to the server through MQTT; the mobile app can also provide sensor data.",
      "Includes a cancellation countdown before classifying an unacknowledged alert as high severity.",
      "A Next.js dashboard brings together telemetry, maps, alerts, event history and CSV export.",
    ],
    stack: ["ESP32", "C++", "MQTT", "React Native", "Node.js", "Next.js", "MongoDB", "TensorFlow Lite"],
    repository: "smart-helmet-system",
    visual: "helmet",
  },
  {
    id: "synapse-ai-tutor",
    title: "Synapse AI Tutor",
    category: "Software",
    track: "AI / ML",
    short: "An adaptive tutor that finds knowledge gaps and explains concepts visually.",
    overview: "Synapse is a multimodal tutoring platform. A 15-question adaptive diagnostic places each learner, GraphRAG retrieval pulls the right material, explanations stream in at the learner’s level, and a visual engine animates concepts like transformers, binary search and recursion step by step.",
    highlights: [
      "Hybrid GraphRAG retrieval combining FAISS vectors, BM25 and a NetworkX knowledge graph.",
      "Adaptive diagnostic with easy, intermediate and hard questions to estimate proficiency and spot gaps.",
      "Concept animations, voice input and output, and real-time streamed answers.",
    ],
    stack: ["Python", "FastAPI", "React", "TypeScript", "FAISS", "Groq", "Faster-Whisper"],
    repository: "synapse-ai-tutor",
    stat: { value: "15", label: "question adaptive diagnostic per learner" },
    visual: "synapse",
    context: "Gen AI Hackathon 2026",
  },
];

export const moreProjects: MinorProject[] = [
  { title: "Self-Healing ML Agent", note: "Detects, diagnoses and repairs failures in an ML pipeline.", track: "AI / ML", tag: "In progress", repository: "self-healing-pipeline-agent",
    overview: "An agent that detects, diagnoses and repairs data and model failures in an ML pipeline, and measures how well it does that. The earlier tabular version used LangGraph and Groq to pick repairs until an F1 goal was reached; the new version extends it to image, text and tabular data.",
    stack: ["Python", "LangGraph", "Groq", "scikit-learn", "LightGBM", "Pandas"] },
  { title: "Modernizer Agent", note: "Local LangGraph assistant that plans, proposes and verifies code changes with a human in the loop.", track: "AI / ML", repository: "codebase-improvising-agent",
    overview: "A local code-modernization assistant built with LangGraph and an Ollama model. It scans a repository, plans file-by-file changes, shows each diff for approval, and runs lint and tests before committing, retrying or reverting when checks fail.",
    stack: ["Python", "LangGraph", "Ollama", "SQLite", "pytest", "Git"] },
  { title: "DC-SAM", note: "Domain generalisation on the PACS and VLCS benchmarks.", track: "AI / ML", tag: "Research", repository: "domain-bed",
    overview: "Research on domain generalisation, built on the DomainBed benchmark suite. With a ResNet-18 backbone, DC-SAM reached 85.59% average accuracy on PACS (ERM: 83.23%) and 77.65% on VLCS (ERM: 76.04%).",
    stack: ["Python", "PyTorch", "DomainBed", "ResNet-18"] },
  { title: "Email Summarizer", note: "Gmail summariser with RAG memory.", track: "AI / ML", tag: "Agentic Hackathon", repository: "email_summarizer_agent",
    overview: "A Streamlit app that fetches Gmail messages, classifies and summarises them with Groq, and evaluates the summaries. A second version adds retrieval memory with Chroma and sentence-transformers.",
    stack: ["Python", "Streamlit", "Gmail API", "Groq", "ChromaDB"] },
  { title: "Kintsugi Search Engine", note: "E-commerce search with fuzzy matching, ranking and a query parser.", track: "Data", tag: "Internship", repository: "search-engine",
    overview: "E-commerce search and information-retrieval work from an internship: a structured query parser for exact phrases, filters and numeric comparisons, and a search engine with inverted indexing, fuzzy matching, ranking and recommendations.",
    stack: ["Python", "Flask", "Streamlit", "Pandas"] },
  { title: "TouristGuardian", note: "Tourist safety, SOS handling and on-chain identity.", track: "Software", tag: "Smart India Hackathon", repository: "tourist-guardian",
    overview: "A tourist safety and incident-response system: every tourist gets a tamper-proof on-chain ID, a live map tracks movement through an IoT simulation, and SOS alerts reach responders.",
    stack: ["React", "Node.js", "Express", "MongoDB", "Solidity", "Leaflet"] },
];

export function repositoryUrl(project: { repository?: string }) {
  return project.repository ? profile.github + "/" + project.repository : null;
}

export function sourceUrl(project: Project) {
  return project.repository ? profile.github + "/" + project.repository + "/blob/main/README.md" : profile.github;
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
    id: "contact",
    title: "Contacting Simran",
    text: "You can reach Simran by email at " + profile.email + ", on LinkedIn at " + profile.linkedin + ", or through GitHub at " + profile.github + ". The contact section at the bottom of the page has all three.",
    url: profile.linkedin,
    tags: ["contact", "email", "mail", "linkedin", "reach", "connect", "message", "hire", "talk"],
  },
  {
    id: "profile",
    title: "About Simran",
    text: "Simran Kalkeri’s GitHub account is simran-kalkeri. The portfolio groups public repository projects into Software and Hardware, with Data, Software and AI / ML within Software. The featured projects are Cobot (a team project assessment platform), EchoLens (customer feedback intelligence), a Web VLA agent, a payment reconciliation engine, a smart helmet system and the Synapse AI tutor. Other work includes a self-healing ML agent, a code modernizer agent, an internship search engine and hackathon projects.",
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
    { id: p.id + "-overview", title: p.title, text: p.overview, url: sourceUrl(p), projectId: p.id, tags: [p.category, p.track, p.repository ?? p.id, ...p.stack] },
    { id: p.id + "-design", title: p.title + " — approach", text: p.highlights.join(" "), url: sourceUrl(p), projectId: p.id, tags: [p.category, p.track, "architecture", "design", "how", ...p.stack] },
    { id: p.id + "-stack", title: p.title + " — technologies", text: p.title + " uses the following documented technologies: " + p.stack.join(", ") + ". Its README describes " + p.short.charAt(0).toLowerCase() + p.short.slice(1), url: sourceUrl(p), projectId: p.id, tags: [p.track, "technology", "tools", "stack", ...p.stack] },
  ]),
  ...moreProjects.map((m) => ({
    id: m.repository, title: m.title, text: m.title + ": " + m.overview + " Built with " + m.stack.join(", ") + ".",
    url: profile.github + "/" + m.repository, tags: [m.track, m.tag ?? "", "project", ...m.stack],
  })),
];
