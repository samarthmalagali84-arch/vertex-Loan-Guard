"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Building2, Search, Phone, Mail, ExternalLink, CheckCircle2, Loader2 } from "lucide-react";

interface LenderRow {
  id: number | string;
  name: string;
  type: string;
  rbi_status: string;
  registration_number?: string;
  grievance_email?: string;
  grievance_phone?: string;
  documented_dla_count?: number;
}

export default function LendersPage() {
  const [search, setSearch] = useState("");
  const [lenders, setLenders] = useState<LenderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLenders = useCallback(async (queryText: string) => {
    setLoading(true);
    try {
      const qParam = queryText.trim()
        ? `?q=${encodeURIComponent(queryText.trim())}&limit=30`
        : "?limit=30";
      const res = await fetch(`/api/lenders/search${qParam}`);
      if (res.ok) {
        const json = await res.json();
        setLenders(Array.isArray(json.data) ? json.data : []);
      }
    } catch {
      setLenders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialQ =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("q") || ""
        : "";
    if (initialQ) setSearch(initialQ);
    loadLenders(initialQ);
  }, [loadLenders]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadLenders(search);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="text-center space-y-3">
        <Badge variant="brand">
          <Building2 className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
          VERIFIED LENDERS DIRECTORY
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white">
          Regulated <span className="bb-purple-text">Lender Lookup</span>
        </h1>
        <p className="text-sm sm:text-base text-purple-100/75 max-w-2xl mx-auto">
          Search banks, NBFCs, and Digital Lending Apps to review grievance officer contact channels and listed registration records.
        </p>

        <form onSubmit={handleSearch} className="max-w-xl mx-auto flex gap-2 pt-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-purple-300 absolute left-3.5 top-3.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lender, app name, or registration ID..."
              className="pl-10"
            />
          </div>
          <Button type="submit" className="rounded-xl px-6">
            Search
          </Button>
        </form>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-purple-400" />
        </div>
      ) : lenders.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <p className="text-base font-semibold text-white">
            No matching lender records found for &ldquo;{search}&rdquo;.
          </p>
          <p className="text-xs text-purple-200/75">
            Try another spelling, or verify the entity directly on rbi.org.in before borrowing.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {lenders.map((lender) => (
            <Card key={`${lender.id}-${lender.name}`} className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-purple-500/20">
                <div>
                  <h2 className="text-base font-bold text-white leading-snug">{lender.name}</h2>
                  <p className="text-xs text-purple-200/75 mt-0.5">
                    {lender.type || "Regulated Entity"}
                  </p>
                </div>
                <Badge variant="brand" className="text-[10px] shrink-0">
                  <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-400" />
                  {lender.rbi_status?.replace(/_/g, " ") || "LISTED"}
                </Badge>
              </div>

              <div className="space-y-1.5 text-xs text-purple-100/80">
                {lender.registration_number && (
                  <p>
                    <strong className="text-purple-300">Registration / Package:</strong>{" "}
                    {lender.registration_number}
                  </p>
                )}
                {lender.grievance_email && (
                  <p className="flex items-center gap-1.5 break-all">
                    <Mail className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                    <span>{lender.grievance_email}</span>
                  </p>
                )}
                {lender.grievance_phone && (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                    <span>{lender.grievance_phone}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-purple-500/15 text-xs">
                <Link
                  href={`/scan?q=${encodeURIComponent(lender.name)}`}
                  className="text-purple-300 hover:text-amber-300 font-semibold"
                >
                  Run Full Risk Check →
                </Link>
                <a
                  href="https://rbi.org.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-purple-200/75 hover:text-white inline-flex items-center gap-1"
                >
                  <span>RBI</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
