/**
 * ============================================================================
 * Application Data Layer: Skills, Experience, and Theme Disclaimers
 * ============================================================================
 * Keycaps on the interactive 3D Chibi keyboard are bound to the SKILLS record.
 * You can customize the shortcuts, colors, labels, and experience timeline here.
 * ============================================================================
 */

export interface SkillItem {
  id: string;
  name: string;
  label: string;
  shortDescription: string;
  color: string;
  icon: string;
  keyboardIcon: string;
  keyboardColor: string;
  shortcut: string;
}

export interface ExperienceItem {
  periods: string;
  title: string;
  company: string;
  description: string;
  skills: string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  badge: string;
  metrics: string;
  technologies: string[];
  link: string;
  demoUrl?: string;
  githubUrl?: string;
}

/**
 * 3D Keyboard Skill Mapping
 * Each entry maps to a keycap on the interactive 3D keyboard.
 */
export const SKILLS: Record<string, SkillItem> = {
  // Row 1: Number/Symbol row & Primary Web Stack
  nextjs: {
    id: "nextjs",
    name: "Next.js 16",
    label: "Next.js App Router",
    shortDescription: "Turbopack, Server Components, Streaming SSR, and React 19.",
    color: "#ffffff",
    icon: "https://assets.vercel.com/image/upload/v1662130559/nextjs/Icon_light_background.png",
    keyboardIcon: "⚡",
    keyboardColor: "#171717",
    shortcut: "KeyQ",
  },
  typescript: {
    id: "typescript",
    name: "TypeScript",
    label: "Strict Type Safety",
    shortDescription: "End-to-end type safety, generative schema inference, and contract validation.",
    color: "#3178c6",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/typescript/typescript-original.svg",
    keyboardIcon: "TS",
    keyboardColor: "#1e3a8a",
    shortcut: "KeyW",
  },
  threejs: {
    id: "threejs",
    name: "Three.js & R3F",
    label: "3D WebGL Graphics",
    shortDescription: "Custom GLSL shaders, camera physics, Draco mesh compression, and particle systems.",
    color: "#049ef4",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/threejs/threejs-original.svg",
    keyboardIcon: "3D",
    keyboardColor: "#0284c7",
    shortcut: "KeyE",
  },
  chibi3d: {
    id: "chibi3d",
    name: "Chibi3D Runtime",
    label: "Physical Keycaps",
    shortDescription: "Programmatic 3D keyboard generator with spring kinematics and wear tracking.",
    color: "#99e600",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/opengl/opengl-original.svg",
    keyboardIcon: "⌨️",
    keyboardColor: "#4d7c0f",
    shortcut: "KeyR",
  },
  tailwind: {
    id: "tailwind",
    name: "Tailwind CSS",
    label: "Design Tokens & CSS Vars",
    shortDescription: "Obsidian dark theme, responsive grid layouts, and glassmorphic micro-interactions.",
    color: "#38bdf8",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/tailwindcss/tailwindcss-plain.svg",
    keyboardIcon: "TW",
    keyboardColor: "#0369a1",
    shortcut: "KeyT",
  },
  gsap: {
    id: "gsap",
    name: "GSAP & Lenis",
    label: "Smooth Motion & Scroll",
    shortDescription: "High-framerate scroll trigger timelines and inertia-based smooth scrolling.",
    color: "#88ce02",
    icon: "https://greensock.com/favicon.ico",
    keyboardIcon: "GS",
    keyboardColor: "#3f6212",
    shortcut: "KeyY",
  },
  motion: {
    id: "motion",
    name: "Framer Motion",
    label: "Spring Kinematics",
    shortDescription: "Gesture-driven spring animations, layout transitions, and entrance effects.",
    color: "#ff0055",
    icon: "https://framerusercontent.com/images/default.ico",
    keyboardIcon: "FM",
    keyboardColor: "#9f1239",
    shortcut: "KeyU",
  },
  python: {
    id: "python",
    name: "Python ML Engine",
    label: "Threat Analytics",
    shortDescription: "DeBERTa message classifiers, TF-IDF sentiment scoring, and metadata telemetry.",
    color: "#3776ab",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/python/python-original.svg",
    keyboardIcon: "PY",
    keyboardColor: "#1e3a5f",
    shortcut: "KeyI",
  },
  sqlite: {
    id: "sqlite",
    name: "SQLite & Better-SQLite3",
    label: "Evidence Store",
    shortDescription: "High-performance zero-network embedded relational database for verified registries.",
    color: "#003b57",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/sqlite/sqlite-original.svg",
    keyboardIcon: "DB",
    keyboardColor: "#0f172a",
    shortcut: "KeyO",
  },
  resend: {
    id: "resend",
    name: "Resend Email API",
    label: "Verified Dispatch",
    shortDescription: "DKIM/SPF-signed transactional notifications, grievance alerts, and contact intake.",
    color: "#ffffff",
    icon: "https://resend.com/favicon.ico",
    keyboardIcon: "✉️",
    keyboardColor: "#27272a",
    shortcut: "KeyP",
  },

  // Row 2: Security & Forensic Capabilities
  findroid: {
    id: "findroid",
    name: "FinDroid BD-400",
    label: "Android Malware Benchmark",
    shortDescription: "311 normalized Android fintech malware samples analyzed for predatory harvesting.",
    color: "#10b981",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/android/android-original.svg",
    keyboardIcon: "FD",
    keyboardColor: "#065f46",
    shortcut: "KeyA",
  },
  killerloans: {
    id: "killerloans",
    name: "KillerLoanApps",
    label: "Storefront Risk Signals",
    shortDescription: "1,476 live storefront metadata signals for privacy policy and permission auditing.",
    color: "#f59e0b",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/google/google-original.svg",
    keyboardIcon: "KL",
    keyboardColor: "#92400e",
    shortcut: "KeyS",
  },
  mh100k: {
    id: "mh100k",
    name: "MH-100K Corpus",
    label: "Malware Hunter 100K",
    shortDescription: "101,975 normalized historical malware labels for broad signature cross-checks.",
    color: "#ef4444",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/linux/linux-original.svg",
    keyboardIcon: "MH",
    keyboardColor: "#991b1b",
    shortcut: "KeyD",
  },
  rbidla: {
    id: "rbidla",
    name: "RBI DLA Registry",
    label: "2,930 Verified Apps",
    shortDescription: "Authoritative Reserve Bank of India regulated Banks and NBFC documented DLAs.",
    color: "#a3e635",
    icon: "https://rbi.org.in/favicon.ico",
    keyboardIcon: "🏛️",
    keyboardColor: "#365314",
    shortcut: "KeyF",
  },
  nlp: {
    id: "nlp",
    name: "NLP Review Auditor",
    label: "Deceptive Sentiment",
    shortDescription: "Detects inorganic 5-star review bot clusters and unmasks recovery extortion complaints.",
    color: "#ec4899",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/jupyter/jupyter-original.svg",
    keyboardIcon: "AI",
    keyboardColor: "#831843",
    shortcut: "KeyG",
  },
  sms: {
    id: "sms",
    name: "SMS Threat Engine",
    label: "Harassment Classifier",
    shortDescription: "Parses UPI payment links, extortion threats, and unauthorized third-party contact demands.",
    color: "#8b5cf6",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/bash/bash-original.svg",
    keyboardIcon: "💬",
    keyboardColor: "#5b21b6",
    shortcut: "KeyH",
  },
  websockets: {
    id: "websockets",
    name: "Live Presence & WS",
    label: "Real-time Telemetry",
    shortDescription: "Multiplayer visitor cursors, incident collaboration, and live threat feed broadcast.",
    color: "#06b6d4",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/socketio/socketio-original.svg",
    keyboardIcon: "📡",
    keyboardColor: "#155e75",
    shortcut: "KeyJ",
  },
  umami: {
    id: "umami",
    name: "Umami Analytics",
    label: "Privacy Telemetry",
    shortDescription: "Cookieless, GDPR-compliant performance and feature utilization telemetry.",
    color: "#3b82f6",
    icon: "https://umami.is/favicon.ico",
    keyboardIcon: "📊",
    keyboardColor: "#1d4ed8",
    shortcut: "KeyK",
  },
  zod: {
    id: "zod",
    name: "Zod Schema Guard",
    label: "Boundary Defense",
    shortDescription: "Runtime validation for all form submissions, environment variables, and API responses.",
    color: "#3068b7",
    icon: "https://zod.dev/favicon.ico",
    keyboardIcon: "🛡️",
    keyboardColor: "#1e3a8a",
    shortcut: "KeyL",
  },

  // Row 3: UI Ecosystem & Core Defense
  aceternity: {
    id: "aceternity",
    name: "Aceternity UI",
    label: "Particle Canvas",
    shortDescription: "Interactive space dust, radiant glow gradients, and dynamic canvas overlay states.",
    color: "#a855f7",
    icon: "https://ui.aceternity.com/favicon.ico",
    keyboardIcon: "✨",
    keyboardColor: "#6b21a8",
    shortcut: "KeyZ",
  },
  shadcn: {
    id: "shadcn",
    name: "shadcn/ui",
    label: "Radix Primitives",
    shortDescription: "Accessible, keyboard-navigable components styled with Tailwind CSS variables.",
    color: "#ffffff",
    icon: "https://ui.shadcn.com/favicon.ico",
    keyboardIcon: "UI",
    keyboardColor: "#3f3f46",
    shortcut: "KeyX",
  },
  mdx: {
    id: "mdx",
    name: "next-mdx-remote",
    label: "Forensic Advisories",
    shortDescription: "Server-side parsed markdown posts for deep technical write-ups and safety guides.",
    color: "#f97316",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/markdown/markdown-original.svg",
    keyboardIcon: "MD",
    keyboardColor: "#9a3412",
    shortcut: "KeyC",
  },
  nextthemes: {
    id: "nextthemes",
    name: "next-themes",
    label: "Obsidian & Titanium",
    shortDescription: "Flicker-free theme switching with integrated disclaimer toasts and persistent state.",
    color: "#eab308",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/css3/css3-original.svg",
    keyboardIcon: "🌓",
    keyboardColor: "#854d0e",
    shortcut: "KeyV",
  },
  webaudio: {
    id: "webaudio",
    name: "Web Audio Synthesizer",
    label: "Synthesized Clicks",
    shortDescription: "Custom procedural audio oscillators producing realistic mechanical switch sounds.",
    color: "#14b8a6",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/html5/html5-original.svg",
    keyboardIcon: "🔊",
    keyboardColor: "#115e59",
    shortcut: "KeyB",
  },
  sentinel: {
    id: "sentinel",
    name: "DevTools Sentinel",
    label: "Tamper Detection",
    shortDescription: "Monitors console timing and inspection triggers for forensic anti-tamper security.",
    color: "#6366f1",
    icon: "https://raw.githubusercontent.com/devicons/devicon/master/icons/chrome/chrome-original.svg",
    keyboardIcon: "🕵️",
    keyboardColor: "#3730a3",
    shortcut: "KeyN",
  },
  helpline: {
    id: "helpline",
    name: "National 1930 Helpline",
    label: "Emergency Escalate",
    shortDescription: "Direct protocol integration with National Cyber Crime Reporting Portal.",
    color: "#dc2626",
    icon: "https://cybercrime.gov.in/favicon.ico",
    keyboardIcon: "🚨",
    keyboardColor: "#7f1d1d",
    shortcut: "KeyM",
  },
  vertex: {
    id: "vertex",
    name: "VERTEX Core",
    label: "Deals With Scams",
    shortDescription: "Autonomous fintech scam exposure, machine learning, and consumer financial defense.",
    color: "#99e600",
    icon: "/assets/vertex-symbol.png",
    keyboardIcon: "⚡",
    keyboardColor: "#4d7c0f",
    shortcut: "Space",
  },
};

/**
 * Professional Experience Timeline
 * Drop in your career or project milestones here.
 */
export const EXPERIENCE: ExperienceItem[] = [
  {
    periods: "2024 — PRESENT",
    title: "Lead Platform & Security Architect",
    company: "VERTEX Autonomous Borrower Defense",
    description:
      "Designed and developed the full-stack scam exposure platform, integrating RBI Digital Lending App registries, static APK decompiler heuristics, and high-performance 3D visualization.",
    skills: ["Next.js 16", "Three.js", "Chibi3D", "Python ML", "SQLite", "Framer Motion"],
  },
  {
    periods: "2024 — 2024",
    title: "AI Threat Intelligence Lead",
    company: "ScamScope Multi-Corpus Research",
    description:
      "Curated and normalized FinDroid BD-400 (311 samples), KillerLoanApps (1,476 storefront signals), and MH-100K (101,975 samples) into automated machine learning threat detection pipelines.",
    skills: ["Python", "DeBERTa", "Android Forensics", "Static Analysis", "Docker"],
  },
  {
    periods: "2023 — 2024",
    title: "Full-Stack Engineer & Data Modeler",
    company: "LoanGuard Risk Analytics",
    description:
      "Engineered automated lender verification microservices, community incident dispute workflows, and student emergency micro-finance protection modules.",
    skills: ["TypeScript", "Express.js", "SQLite", "Tailwind CSS", "Zod", "Resend"],
  },
  {
    periods: "2023 — 2023",
    title: "Cyber Forensics & Consumer Advocate",
    company: "Digital Lending Defense Initiative",
    description:
      "Collaborated with grievance officers and cybercrime response teams to formalize standardized action plans for victims of aggressive digital recovery harassment.",
    skills: ["Cyber Security", "Reverse Engineering", "Regulatory Compliance", "Technical Writing"],
  },
];

/**
 * Projects Showcase
 * Drop in your project details, images, and links here.
 */
export const PROJECTS: ProjectItem[] = [
  {
    id: "app-scanner",
    title: "Forensic Loan App Scanner",
    tagline: "Static APK & Storefront Telemetry",
    description:
      "Deep security evaluation screening for predatory permission clusters (contacts, SMS, media harvesting), rogue APK sideloading, and developer authenticity.",
    badge: "Core Feature",
    metrics: "4 Distinct Risk States • 100% Client Privacy",
    technologies: ["Androguard", "FinDroid", "Express", "Zod"],
    link: "/#scanner",
  },
  {
    id: "lender-directory",
    title: "RBI Regulated Lender & DLA Registry",
    tagline: "Official Regulatory Directory",
    description:
      "Searchable repository of 2,930 official Digital Lending Apps (DLAs) directly tied to regulated Banks and NBFCs, with grievance contacts and zero sponsored rankings.",
    badge: "Verified Registry",
    metrics: "2,930 Verified DLAs • 31+ Banking NBFCs",
    technologies: ["SQLite", "Next.js", "Full-Text Search", "Better-SQLite3"],
    link: "/#lenders",
  },
  {
    id: "trust-center",
    title: "Transparency & Evidence Center",
    tagline: "Explainable Algorithmic Audits",
    description:
      "Open registry displaying source freshness, corpus licenses (FinDroid, KillerLoanApps, MH-100K), and public dispute / correction arbitration.",
    badge: "Accountability",
    metrics: "103,762 Total Corpus Records • Open Licensing",
    technologies: ["TypeScript", "MDX", "Regulatory Transparency"],
    link: "/#trust",
  },
  {
    id: "safety-center",
    title: "Emergency Borrower Safety Center",
    tagline: "Instant Harassment Action Plan",
    description:
      "Interactive emergency triage providing immediate checklists, offline evidence vault storage, and one-tap escalation to the National Cybercrime 1930 helpline.",
    badge: "Emergency Protocol",
    metrics: "Offline Vault • One-Tap 1930 Escalation",
    technologies: ["IndexedDB", "Web Crypto", "Local Storage", "Tailwind"],
    link: "/#emergency",
  },
  {
    id: "student-assist",
    title: "Student Emergency Finance",
    tagline: "Responsible Micro-Financing",
    description:
      "Demo simulation allowing students to practice assessing true APR costs, fee structures, and Key Fact Statements before borrowing.",
    badge: "Education Finance",
    metrics: "Zero Real Debt • Indicative KFS Simulator",
    technologies: ["React 19", "Form Validation", "Zod", "Tailwind CSS"],
    link: "/#student",
  },
];

/**
 * Theme Disclaimers shown as toasts when toggling light/dark mode
 */
export const themeDisclaimers = {
  dark: {
    title: "Obsidian Forensic Theme Activated",
    description: "High-contrast dark mode calibrated for low-light code audits, 3D shader inspection, and eye strain reduction.",
  },
  light: {
    title: "Titanium Clarity Theme Activated",
    description: "Bright daylight view optimized for rapid document review, Key Fact Statement analysis, and presentations.",
  },
};
