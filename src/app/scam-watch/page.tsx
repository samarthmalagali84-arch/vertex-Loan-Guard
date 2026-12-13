"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  Radar,
  Search,
  Bell,
  Eye,
  Trash2,
  ShieldAlert,
  Info,
  Loader2,
  Plus,
} from "lucide-react";

interface FeedItem {
  id: string;
  source_name: string;
  source_url?: string | null;
  source_reliability: string;
  confidence_level: string;
  category: string;
  title: string;
  summary: string;
  entity_identifier?: string | null;
  published_at: string;
  last_verified_at: string;
}

interface LookupResult {
  query: string;
  status: string;
  caveat: string;
  findings: Array<{
    sourceReliability: string;
    sourceName: string;
    confidence: string;
    verdict: string;
    summary: string;
  }>;
}

interface SubscriptionRow {
  category: string;
  enabled: boolean;
  channelPreference: string;
}

interface WatchlistRow {
  id: string;
  entity_type: string;
  entity_value: string;
  latest_status: string;
  last_checked_at: string;
}

export default function ScamWatchPage() {
  const [hasToken, setHasToken] = useState(false);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [reportTrends, setReportTrends] = useState<Array<{ category: string; count: number }>>([]);
  const [optionalNote, setOptionalNote] = useState("");
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState("ALL");
  const [reliability, setReliability] = useState("ALL");
  const [search, setSearch] = useState("");

  const [lookupInput, setLookupInput] = useState("");
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistRow[]>([]);
  const [watchType, setWatchType] = useState("DOMAIN");
  const [watchValue, setWatchValue] = useState("");
  const [watchMsg, setWatchMsg] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (category !== "ALL") qs.set("category", category);
      if (reliability !== "ALL") qs.set("reliability", reliability);
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/scam-watch/feed?${qs.toString()}`);
      const d = await res.json();
      setFeed(d.items || []);
      setReportTrends(d.reportTrends || []);
      setOptionalNote(d.optionalExternalFeeds?.note || "");
    } finally {
      setLoading(false);
    }
  }, [category, reliability, search]);

  const loadUserControls = useCallback(async () => {
    const token = getAuthToken();
    setHasToken(Boolean(token));
    if (!token) return;
    const [subRes, watchRes] = await Promise.all([
      fetch("/api/scam-watch/subscriptions", { headers: getAuthHeaders() }),
      fetch("/api/scam-watch/watchlist", { headers: getAuthHeaders() }),
    ]);
    if (subRes.ok) setSubscriptions((await subRes.json()).subscriptions || []);
    if (watchRes.ok) setWatchlist((await watchRes.json()).items || []);
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    loadUserControls();
  }, [loadUserControls]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    setLookingUp(true);
    try {
      const res = await fetch(`/api/scam-watch/lookup?q=${encodeURIComponent(lookupInput.trim())}`);
      setLookupResult(await res.json());
    } finally {
      setLookingUp(false);
    }
  };

  const toggleSub = async (cat: string, nextVal: boolean) => {
    const res = await fetch("/api/scam-watch/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ category: cat, enabled: nextVal }),
    });
    if (res.ok) setSubscriptions((await res.json()).subscriptions || []);
  };

  const handleAddWatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setWatchMsg(null);
    const res = await fetch("/api/scam-watch/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ entityType: watchType, entityValue: watchValue }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setWatchMsg(d.error || "Could not add watchlist entry.");
      return;
    }
    setWatchValue("");
    setWatchMsg(`Added ${d.item?.entity_value} — Initial Check: ${d.item?.latest_status}`);
    loadUserControls();
  };

  const handleDeleteWatch = async (id: string) => {
    await fetch(`/api/scam-watch/watchlist/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    loadUserControls();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="space-y-2">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <Radar className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
          INTELLIGENCE CENTER • SCAM WATCH
        </Badge>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
          Scam Watch — <span className="bb-purple-text">Threat Intelligence Radar</span>
        </h1>
        <p className="text-xs sm:text-sm text-purple-100/75 max-w-3xl">
          Verified RBI Sachet caution notices, PhishTank phishing domains, Findroid &amp; MH-100K APK indicators, and corroborated community alerts—always labeled with exact source reliability.
        </p>
      </div>

      {/* Entity Lookup Card */}
      <form onSubmit={handleLookup} className="bb-glass rounded-2xl border border-purple-500/35 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="Check lender name, Android package ID (com.xxx), suspicious URL, or caller number..."
            className="flex-1 bg-[#0d071b]/85 border-purple-500/35 text-white text-sm h-11"
          />
          <Button type="submit" disabled={lookingUp} className="bb-purple-cta text-white h-11 px-6">
            {lookingUp ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
            Verify Across Indexes
          </Button>
        </div>

        {lookupResult && (
          <div className="rounded-xl bg-[#0c0618]/85 border border-purple-500/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Lookup Result: {lookupResult.query}</span>
              <Badge className="text-xs bg-purple-600/30 text-purple-100 border-purple-400/35">
                {lookupResult.status}
              </Badge>
            </div>
            {lookupResult.findings.map((f, i) => (
              <div key={i} className="p-3 rounded-lg bg-[#140d28]/70 border border-purple-500/20 space-y-1">
                <div className="flex flex-wrap gap-2 items-center">
                  <Badge className="text-[10px] bg-amber-950/60 text-amber-200 border-amber-500/35">
                    {f.sourceReliability}
                  </Badge>
                  <span className="text-[11px] font-semibold text-purple-200">{f.sourceName}</span>
                </div>
                <p className="text-xs text-purple-100/85">{f.summary}</p>
              </div>
            ))}
            <p className="text-[11px] text-purple-200/75 flex gap-1.5 items-start">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-purple-300" />
              <span>{lookupResult.caveat}</span>
            </p>
          </div>
        )}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Intelligence Feed */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bb-glass rounded-2xl border border-purple-500/25 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter feed alerts..."
              className="bg-[#0d071b]/80 border-purple-500/30 text-white text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#0d071b]/90 border border-purple-500/30 text-white text-xs"
            >
              <option value="ALL">All Categories</option>
              <option value="FAKE_LOAN_APPS">Fake Loan Apps</option>
              <option value="PHISHING_LINKS">Phishing Links</option>
              <option value="RECOVERY_HARASSMENT">Recovery Harassment</option>
              <option value="MALICIOUS_APK">Malicious APK</option>
              <option value="REGULATORY_ADVISORIES">Regulatory Advisories</option>
            </select>
            <select
              value={reliability}
              onChange={(e) => setReliability(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#0d071b]/90 border border-purple-500/30 text-white text-xs"
            >
              <option value="ALL">All Attribution Types</option>
              <option value="OFFICIALLY_CONFIRMED">Officially Confirmed</option>
              <option value="THIRD_PARTY_THREAT_INTEL">Third-Party Threat Intel</option>
              <option value="COMMUNITY_REPORTED">Community Reported</option>
            </select>
          </div>

          {loading ? (
            <div className="bb-glass rounded-2xl border border-purple-500/25 p-10 text-center text-sm text-purple-200/80">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" /> Syncing Scam Watch sources...
            </div>
          ) : (
            <div className="space-y-3">
              {feed.map((item) => (
                <div key={item.id} className="bb-glass rounded-2xl border border-purple-500/25 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <Badge
                        className={`text-[10px] ${
                          item.source_reliability === "OFFICIALLY_CONFIRMED"
                            ? "bg-emerald-950/70 text-emerald-300 border-emerald-500/40"
                            : item.source_reliability === "COMMUNITY_REPORTED"
                            ? "bg-amber-950/70 text-amber-200 border-amber-500/40"
                            : "bg-purple-900/60 text-purple-200 border-purple-400/40"
                        }`}
                      >
                        {item.source_reliability.replace(/_/g, " ")}
                      </Badge>
                      <Badge className="text-[10px] bg-[#140d28] text-purple-200 border-purple-500/30">
                        {item.category.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-[11px] text-purple-300/75">Confidence: {item.confidence_level}</span>
                    </div>
                    <span className="text-[11px] text-purple-200/60">{item.published_at}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-purple-100/80 leading-relaxed">{item.summary}</p>
                  <p className="text-[11px] text-purple-200/60">
                    Source: {item.source_name} • Verified: {item.last_verified_at?.slice(0, 10)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Watchlist, Subscriptions & Trends */}
        <div className="lg:col-span-4 space-y-4">
          {reportTrends.length > 0 && (
            <div className="bb-glass rounded-2xl border border-purple-500/30 p-4 space-y-2.5">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-300" /> Community Report Trends
              </h2>
              {reportTrends.map((t) => (
                <div key={t.category} className="flex justify-between text-xs text-purple-100/85 py-1 border-b border-purple-500/15 last:border-0">
                  <span>{t.category}</span>
                  <span className="font-bold text-purple-200">{t.count} reports</span>
                </div>
              ))}
            </div>
          )}

          <div className="bb-glass rounded-2xl border border-purple-500/30 p-4 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Eye className="h-4 w-4 text-purple-300" /> Personal Watchlist &amp; Alerts
            </h2>
            {!hasToken ? (
              <div className="space-y-2 text-xs text-purple-200/75">
                <p>Sign in to monitor specific domains, phones, or packages on your personal watchlist.</p>
                <Link href="/login"><Button size="sm" className="bb-purple-cta text-white">Sign In</Button></Link>
              </div>
            ) : (
              <>
                <form onSubmit={handleAddWatch} className="space-y-2">
                  <div className="flex gap-2">
                    <select
                      value={watchType}
                      onChange={(e) => setWatchType(e.target.value)}
                      className="h-9 px-2 rounded-lg bg-[#0d071b] border border-purple-500/30 text-white text-xs"
                    >
                      <option value="DOMAIN">Domain</option>
                      <option value="PHONE">Phone</option>
                      <option value="PACKAGE">Package</option>
                      <option value="APP">App</option>
                    </select>
                    <Input
                      value={watchValue}
                      onChange={(e) => setWatchValue(e.target.value)}
                      placeholder="Value to watch..."
                      className="h-9 bg-[#0d071b]/80 border-purple-500/30 text-white text-xs"
                    />
                  </div>
                  <Button type="submit" size="sm" className="w-full bb-purple-cta text-white text-xs">
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add to Watchlist
                  </Button>
                </form>
                {watchMsg && <p className="text-[11px] text-emerald-300">{watchMsg}</p>}
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {watchlist.map((w) => (
                    <div key={w.id} className="flex items-center justify-between p-2 rounded-lg bg-[#0d071b]/75 border border-purple-500/20 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{w.entity_value}</p>
                        <p className="text-[10px] text-purple-200/70">{w.entity_type} • {w.latest_status}</p>
                      </div>
                      <button type="button" onClick={() => handleDeleteWatch(w.id)} className="text-rose-300 p-1">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-purple-500/20 space-y-2">
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Bell className="h-3.5 w-3.5 text-amber-300" /> Category Subscriptions
                  </p>
                  {subscriptions.map((s) => (
                    <label key={s.category} className="flex items-center justify-between text-xs text-purple-100/85 cursor-pointer">
                      <span>{s.category.replace(/_/g, " ")}</span>
                      <input
                        type="checkbox"
                        checked={s.enabled}
                        onChange={(e) => toggleSub(s.category, e.target.checked)}
                        className="accent-purple-500"
                      />
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>

          {optionalNote && (
            <div className="p-3 rounded-xl bg-[#0e081d]/70 border border-purple-500/20 text-[11px] text-purple-200/70">
              {optionalNote}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
