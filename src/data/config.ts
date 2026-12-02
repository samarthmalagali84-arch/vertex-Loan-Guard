/**
 * ============================================================================
 * VERTEX / 3D Portfolio Central Configuration
 * ============================================================================
 * THIS IS THE SINGLE REBRANDING POINT for your application.
 * Update metadata, descriptions, social links, and author info here.
 * ============================================================================
 */

export interface SiteConfig {
  title: string;
  description: {
    short: string;
    long: string;
  };
  keywords: string[];
  author: string;
  email: string;
  siteUrl: string;
  githubUsername: string;
  githubRepo: string;
  social: {
    github: string;
    twitter: string;
    linkedin: string;
    discord: string;
    email: string;
  };
  getOgImage: () => string;
}

export const siteConfig: SiteConfig = {
  // Brand Title shown in browser tab and headers
  title: "VERTEX — Deals With Scams | Digital Lending Safety & Cyber Protection",

  // Site Descriptions (used for SEO meta tags and hero sections)
  description: {
    short: "AI-powered digital lending safety, loan scam detection, cyber fraud protection and loan assistance.",
    long: "VERTEX is an AI-powered financial safety platform protecting consumers from predatory loan apps, recovery harassment, and WhatsApp/SMS fraud while assisting borrowers with verified lender matching.",
  },

  // SEO Keywords
  keywords: [
    "VERTEX",
    "Loan Scam Detection",
    "Digital Lending Safety",
    "RBI Verified Lenders",
    "WhatsApp Scam Scanner",
    "Fake Loan Call Protection",
    "Cybercrime 1930",
    "Student Loan Assistance",
    "Personal Loan Guidance",
    "Financial Cyber Protection"
  ],

  // Author & Primary Contact
  author: "VERTEX Consumer Protection",
  email: "safety@vertex-scams.org",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://vertex-scams.org",

  // GitHub Repository
  githubUsername: "Samarthsm",
  githubRepo: "LoanGuard-AI",

  // Social Links
  social: {
    github: "https://github.com/Samarthsm/LoanGuard-AI",
    twitter: "https://twitter.com/vertex_defense",
    linkedin: "https://linkedin.com/company/vertex-security",
    discord: "https://discord.gg/vertex-defense",
    email: "mailto:safety@vertex-scams.org",
  },

  // Open Graph Image URL
  getOgImage: () => {
    const base = process.env.NEXT_PUBLIC_SITE_URL || "https://vertex-scams.org";
    return `${base}/assets/og-image.png`;
  },
};

export default siteConfig;
