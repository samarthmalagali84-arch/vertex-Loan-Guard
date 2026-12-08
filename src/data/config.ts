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
  title: "BorrowBeacon — Check Before You Borrow | Digital Lending Safety",
  description: {
    short: "Scan loan apps, detect fraud, verify lenders and borrow safely with BorrowBeacon.",
    long: "BorrowBeacon helps borrowers check loan apps against RBI Digital Lending directories, detect suspicious WhatsApp, SMS, APK, and call scams, and explore transparent student and personal borrowing guidance.",
  },
  keywords: [
    "BorrowBeacon",
    "Check Before You Borrow",
    "Loan App Verification",
    "RBI Verified Lenders",
    "Digital Lending Safety",
    "Loan Scam Detection",
    "ScannerX+",
    "BB-AI",
    "Student Loan Guidance",
    "Personal Loan Guidance",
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
