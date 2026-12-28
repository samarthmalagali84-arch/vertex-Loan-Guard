export interface SiteConfig {
  name: string;
  tagline: string;
  title: string;
  description: {
    short: string;
    long: string;
  };
  keywords: string[];
  author: string;
  email: string;
  siteUrl: string;
  social: {
    email: string;
  };
  getOgImage: () => string;
}

export const siteConfig: SiteConfig = {
  name: "BorrowBeacon",
  tagline: "Check Before You Borrow",
  title: "Autonomous Cyber-Threat Intelligence System for Predatory Digital Loan Detection with RBI CIMS Compliance Auditing",
  description: {
    short: "Autonomous Cyber-Threat Intelligence System for Predatory Digital Loan Detection with RBI CIMS Compliance Auditing — powered by BorrowBeacon.",
    long: "Autonomous Cyber-Threat Intelligence System for Predatory Digital Loan Detection with RBI CIMS Compliance Auditing. Check loan apps against RBI CIMS DLA whitelist registers, scan raw APKs with Androguard static analysis, audit loan agreements with Llama-3 / Gemini NLP, and detect WhatsApp, SMS & call threats.",
  },
  keywords: [
    "Autonomous Cyber-Threat Intelligence System",
    "Predatory Digital Loan Detection",
    "RBI CIMS Compliance Auditing",
    "BorrowBeacon",
    "Check Before You Borrow",
    "Loan App Verification",
    "RBI Verified Lenders",
    "Androguard APK Scanner",
    "Llama-3 Loan Agreement Analyzer",
    "ScannerX+",
    "BB-AI",
  ],
  author: "BorrowBeacon",
  email: "support@borrowbeacon.app",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "",
  social: {
    email: "mailto:support@borrowbeacon.app",
  },
  getOgImage: () => {
    const base = process.env.NEXT_PUBLIC_SITE_URL || "";
    return base ? `${base}/icon.svg` : "/icon.svg";
  },
};

export default siteConfig;
