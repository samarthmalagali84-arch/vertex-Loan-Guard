"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ShieldCheck, Scale, Lock, AlertCircle, FileCheck, ExternalLink, HelpCircle } from "lucide-react";

export default function TrustCenterPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="flex flex-col items-center text-center mb-12">
        <Badge variant="brand" className="mb-3 px-3 py-1 text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1" />
          Consumer Protection & Verification Standards
        </Badge>

        <h1
          className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          VERTEX Trust Center
        </h1>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
          Transparent consumer safeguards, ethical lending standards, and verified regulatory intelligence protecting borrowers across India.
        </p>

        {/* Safeguard Notice */}
        <div className="mt-6 max-w-3xl p-4 rounded-2xl border border-brand/30 bg-brand/5 text-xs text-brand/90 leading-relaxed text-left flex items-start gap-3">
          <Scale className="h-5 w-5 text-brand shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5">Consumer Advisory Protocol:</span>
            VERTEX performs independent security assessments and registry cross-referencing. Regulated lender status is determined exclusively by official Reserve Bank of India (RBI) notifications. We never label an entity without verifiable evidence.
          </div>
        </div>
      </div>

      {/* Core Principles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <Card className="border-border/60 bg-card/60 backdrop-blur-md">
          <CardHeader className="pb-3">
            <div className="h-10 w-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand mb-2">
              <FileCheck className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg font-bold">Lender Verification</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground leading-relaxed space-y-2">
            <p>
              Every financial application is evaluated against certified <strong>RBI Digital Lending Apps (DLA)</strong> registries and verified Non-Banking Financial Company (NBFC) directories.
            </p>
            <p>
              We distinguish the digital frontend app from the actual regulated balance sheet lender funding the loan.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 backdrop-blur-md">
          <CardHeader className="pb-3">
            <div className="h-10 w-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand mb-2">
              <Lock className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg font-bold">Privacy & Device Security</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground leading-relaxed space-y-2">
            <p>
              Under RBI Digital Lending Directions (Sept 2022), regulated loan apps are <strong>strictly prohibited</strong> from requesting access to mobile contacts, call logs, or personal media galleries.
            </p>
            <p>
              Our automated audits flag predatory apps that attempt to exfiltrate private address books for unlawful debt shaming.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 backdrop-blur-md">
          <CardHeader className="pb-3">
            <div className="h-10 w-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand mb-2">
              <Scale className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg font-bold">Anti-Harassment Standards</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground leading-relaxed space-y-2">
            <p>
              The RBI Fair Practices Code protects borrowers from aggressive debt collectors. Calls before 8:00 AM or after 7:00 PM, abusive language, and threats to contact relatives are illegal.
            </p>
            <p>
              We provide direct legal reporting dossiers and links to official law enforcement bodies.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Borrower Rights Section */}
      <div className="mb-12">
        <h2
          className="text-2xl font-bold mb-6 text-foreground text-center"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Essential Borrower Rights in Digital Lending
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl border border-border/60 bg-muted/20 space-y-3">
            <h3 className="text-sm font-bold text-brand flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> 1. Standardized Key Fact Statement (KFS)
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Before you sign or accept any loan agreement, the lender must provide a standardized KFS clearly stating the <strong>Annual Percentage Rate (APR)</strong>, total repayment amount, and all applicable fees. No hidden processing deductions are permitted.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-border/60 bg-muted/20 space-y-3">
            <h3 className="text-sm font-bold text-brand flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> 2. Mandatory Cooling-Off / Look-Up Period
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Borrowers are entitled to an explicit look-up period (minimum 3 days for loans of 7 or more days) to exit the loan without penalty by returning the principal and proportionate APR.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-border/60 bg-muted/20 space-y-3">
            <h3 className="text-sm font-bold text-brand flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> 3. Direct Account-to-Account Disbursement
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              All loan disbursements and repayments must occur strictly between the borrower’s bank account and the regulated entity’s account, without passing through any third-party pool accounts or personal UPI wallets.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-border/60 bg-muted/20 space-y-3">
            <h3 className="text-sm font-bold text-brand flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> 4. Dedicated Grievance Redressal
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Every digital lending application must visibly display the name, contact number, and email of a designated <strong>Grievance Redressal Officer (GRO)</strong>. If complaints are unresolved within 30 days, borrowers can escalate directly to the RBI Ombudsman.
            </p>
          </div>
        </div>
      </div>

      {/* Official Grievance Portals */}
      <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur-xl p-6 sm:p-8">
        <h2
          className="text-xl font-bold mb-4 text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Official Government & Regulatory Escalation Channels
        </h2>
        <p className="text-xs text-muted-foreground mb-6">
          If you have been targeted by an unauthorized loan application or faced extortion from recovery agents, use these official portals:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <a
            href="https://sachet.rbi.org.in"
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-xl border border-border/60 hover:border-brand/40 bg-background/50 hover:bg-brand/5 transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-sm text-foreground group-hover:text-brand">RBI Sachet Portal</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand" />
              </div>
              <p className="text-xs text-muted-foreground">
                Official Reserve Bank of India portal for reporting illegal deposit-taking and unregistered lending apps.
              </p>
            </div>
            <span className="text-[11px] text-brand font-medium mt-4">sachet.rbi.org.in →</span>
          </a>

          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-xl border border-border/60 hover:border-brand/40 bg-background/50 hover:bg-brand/5 transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-sm text-foreground group-hover:text-brand">National Cyber Crime Portal</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand" />
              </div>
              <p className="text-xs text-muted-foreground">
                Ministry of Home Affairs portal for cyber fraud, photo extortion, and debt-shaming complaints. Helpline: <strong>1930</strong>.
              </p>
            </div>
            <span className="text-[11px] text-brand font-medium mt-4">cybercrime.gov.in (Dial 1930) →</span>
          </a>

          <a
            href="https://cms.rbi.org.in"
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-xl border border-border/60 hover:border-brand/40 bg-background/50 hover:bg-brand/5 transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-sm text-foreground group-hover:text-brand">RBI Ombudsman (CMS)</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand" />
              </div>
              <p className="text-xs text-muted-foreground">
                File official complaints against RBI-regulated banks and NBFCs for unfair practices or non-compliance.
              </p>
            </div>
            <span className="text-[11px] text-brand font-medium mt-4">cms.rbi.org.in →</span>
          </a>
        </div>
      </div>
    </div>
  );
}
