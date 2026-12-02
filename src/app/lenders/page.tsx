"use client";

import React, { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ShieldCheck, Search, Building2, Phone, Mail, ExternalLink, CheckCircle } from "lucide-react";

interface Lender {
  name: string;
  nbfc: string;
  dla: string;
  category: string;
  grievanceEmail?: string;
  phone?: string;
}

const DEFAULT_LENDERS: Lender[] = [
  {
    name: "KreditBee",
    nbfc: "Krazybee Services Private Limited",
    dla: "KreditBee: Quick Personal Loan App",
    category: "Personal & Salaried Micro-Loans",
    grievanceEmail: "grievance@kreditbee.in",
    phone: "080-44292200",
  },
  {
    name: "Cashe",
    nbfc: "Bhanix Finance and Investment Limited",
    dla: "CASHe: Personal Loan App",
    category: "Instant Personal Credit",
    grievanceEmail: "grievance@cashe.co.in",
    phone: "022-46079999",
  },
  {
    name: "MoneyView",
    nbfc: "Whizdm Finance Private Limited",
    dla: "Moneyview: Personal Loan App",
    category: "Term Loans & Credit Line",
    grievanceEmail: "grievance@moneyview.in",
    phone: "080-69390476",
  },
  {
    name: "Navi",
    nbfc: "Navi Finserv Limited",
    dla: "Navi: Loans & Health Insurance",
    category: "Cash & Home Loans",
    grievanceEmail: "grievance@navi.com",
    phone: "080-45113400",
  },
  {
    name: "EarlySalary (Fibe)",
    nbfc: "Earlysalary Services Private Limited",
    dla: "Fibe: Instant Personal Loan",
    category: "Salary Advance & EMI",
    grievanceEmail: "grievance@fibe.in",
    phone: "020-67639797",
  },
  {
    name: "Tata Capital",
    nbfc: "Tata Capital Limited",
    dla: "Tata Capital: Loan App",
    category: "Systemically Important NBFC",
    grievanceEmail: "customercare@tatacapital.com",
    phone: "1860-267-6060",
  },
];

export default function LendersPage() {
  const [search, setSearch] = useState("");
  const [lenders, setLenders] = useState<Lender[]>(DEFAULT_LENDERS);

  useEffect(() => {
    // Optionally query backend /api/lenders or /api/partners
    const fetchLenders = async () => {
      try {
        const res = await fetch("/api/lenders");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setLenders(data);
          }
        }
      } catch {
        // Keep default curated list
      }
    };
    fetchLenders();
  }, []);

  const filtered = lenders.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.nbfc.toLowerCase().includes(search.toLowerCase()) ||
      l.dla.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="flex flex-col items-center text-center mb-12">
        <Badge variant="brand" className="mb-3 px-3 py-1 font-mono text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1" />
          RBI Digital Lending Registry (DLA)
        </Badge>

        <h1
          className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Verified Regulated Lenders
        </h1>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed font-sans">
          Search genuine Digital Lending Apps (DLAs) operating under Reserve Bank of India regulated NBFC and Banking charters.
        </p>

        {/* Search Bar */}
        <div className="mt-8 w-full max-w-xl relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by Brand Name, Regulated NBFC, or App Name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-11 h-12 rounded-2xl bg-card/60 backdrop-blur-md"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((lender, idx) => (
          <Card
            key={idx}
            className="hover:border-brand/50 transition-all duration-300 flex flex-col justify-between"
          >
            <CardHeader className="space-y-2 pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="glow" className="text-[10px] font-mono">
                  <CheckCircle className="h-3 w-3 mr-1 text-brand" />
                  RBI Verified
                </Badge>
                <span className="text-xs font-mono text-muted-foreground">
                  {lender.category}
                </span>
              </div>
              <CardTitle className="text-xl font-heading text-foreground">
                {lender.name}
              </CardTitle>
              <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Building2 className="h-3.5 w-3.5 text-brand shrink-0 mt-0.5" />
                <span className="leading-snug">{lender.nbfc}</span>
              </div>
            </CardHeader>

            <CardContent className="space-y-3 pt-2 text-xs">
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border/40 space-y-1">
                <p className="font-semibold text-foreground">Registered App Title:</p>
                <p className="text-muted-foreground font-mono">{lender.dla}</p>
              </div>

              {lender.grievanceEmail && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 text-brand" />
                  <a
                    href={`mailto:${lender.grievanceEmail}`}
                    className="hover:text-foreground hover:underline"
                  >
                    {lender.grievanceEmail}
                  </a>
                </div>
              )}

              {lender.phone && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 text-brand" />
                  <span>{lender.phone}</span>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="py-16 text-center text-muted-foreground">
          <p className="text-base font-semibold">No verified lender matching &ldquo;{search}&rdquo;</p>
          <p className="text-xs mt-1">If an app is not on this official registry, exercise extreme caution before sharing permissions.</p>
        </div>
      )}
    </div>
  );
}
