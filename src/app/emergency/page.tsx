"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  Siren,
  PhoneCall,
  ExternalLink,
  ShieldAlert,
  CheckSquare,
  Download,
  Bot,
  Loader2,
  Lock,
  Plus,
} from "lucide-react";

interface Portal {
  id: string;
  label: string;
  contact: string;
  url: string | null;
  whenToUse: string;
}

interface TriageData {
  incidentType: string;
  physicalDanger: boolean;
  immediatePhysicalBanner: { alertLevel: string; headline: string; guidance: string } | null;
  playbook: {
    title: string;
    urgency: string;
    summary: string;
    checklist: Array<{ id: string; text: string }>;
    whatNotToDo: string[];
  };
  availableTypes: Array<{ id: string; title: string; urgency: string }>;
  verifiedPortals: Portal[];
}

interface IncidentCase {
  id: string;
  incidentType: string;
  physicalDanger: boolean;
  title: string;
  narrative?: string | null;
  suspectedEntity?: string | null;
  suspectedPhone?: string | null;
  status: string;
  checklist: Array<{ id: string; text: string; done: boolean }>;
  attachedEvidenceIds: string[];
  createdAt: string;
}

export default function EmergencyAssistantPage() {
  const [hasToken, setHasToken] = useState(false);
  const [selectedType, setSelectedType] = useState("RECOVERY_HARASSMENT");
  const [physicalDanger, setPhysicalDanger] = useState(false);
  const [guidance, setGuidance] = useState<TriageData | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<string[]>([]);

  const [incidents, setIncidents] = useState<IncidentCase[]>([]);
  const [vaultItems, setVaultItems] = useState<Array<{ id: string; title: string; evidenceType: string }>>([]);
  const [selectedVaultIds, setSelectedVaultIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [suspectedEntity, setSuspectedEntity] = useState("");
  const [suspectedPhone, setSuspectedPhone] = useState("");
  const [suspectedUrl, setSuspectedUrl] = useState("");
  const [amountLost, setAmountLost] = useState("");
  const [narrative, setNarrative] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadGuidance = useCallback(async () => {
    const res = await fetch(
      `/api/emergency/guidance?type=${encodeURIComponent(selectedType)}&physicalDanger=${physicalDanger ? "1" : "0"}`
    );
    if (res.ok) setGuidance(await res.json());
  }, [selectedType, physicalDanger]);

  const loadAuthenticatedState = useCallback(async () => {
    const token = getAuthToken();
    setHasToken(Boolean(token));
    if (!token) return;
    const [incRes, evRes] = await Promise.all([
      fetch("/api/emergency/incidents", { headers: getAuthHeaders() }),
      fetch("/api/evidence?limit=30", { headers: getAuthHeaders() }),
    ]);
    if (incRes.ok) setIncidents((await incRes.json()).incidents || []);
    if (evRes.ok) setVaultItems((await evRes.json()).items || []);
  }, []);

  useEffect(() => {
    loadGuidance();
  }, [loadGuidance]);

  useEffect(() => {
    loadAuthenticatedState();
  }, [loadAuthenticatedState]);

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAttachVault = (id: string) => {
    setSelectedVaultIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/emergency/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          incidentType: selectedType,
          physicalDanger,
          title: title.trim() || guidance?.playbook.title,
          narrative: narrative.trim(),
          suspectedEntity: suspectedEntity.trim(),
          suspectedPhone: suspectedPhone.trim(),
          suspectedUrl: suspectedUrl.trim(),
          amountLost: Number(amountLost) || 0,
          completedChecklistIds: checkedSteps,
          attachedEvidenceIds: selectedVaultIds,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not create emergency case.");
      setFeedback(`Emergency dossier ${d.incident?.id} saved cleanly. Download PDF or ask BB-AI with context below.`);
      setTitle("");
      setNarrative("");
      loadAuthenticatedState();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : "Error saving case.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadDossier = async (id: string) => {
    const res = await fetch(`/api/emergency/incidents/${id}/pdf`, { headers: getAuthHeaders() });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BorrowBeacon-Emergency-Dossier-${id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const bbAiContextHref = `/bb-ai?prompt=${encodeURIComponent(
    `Help me with a digital lending emergency (${selectedType}). ${suspectedEntity ? `Entity: ${suspectedEntity}. ` : ""}${
      narrative ? `Situation: ${narrative.slice(0, 400)}` : "Give exact practical steps and verified reporting portals."
    }`
  )}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="space-y-2">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <Siren className="h-3.5 w-3.5 mr-1.5 text-rose-600" />
          MY SECURITY • VICTIM SUPPORT CENTER
        </Badge>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Emergency <span className="bb-blue-text">Lending Victim Assistant</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-700 max-w-3xl">
          Immediate safety triage, verified Indian cybercrime &amp; RBI reporting instructions, step-by-step evidence checklists, and downloadable case dossiers.
        </p>
      </div>

      {/* Physical Danger Triage Switch */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-rose-600" /> Are you facing an immediate physical threat or aggressive doorstep visit?
            </h2>
            <p className="text-xs text-rose-900">
              In physical danger in India, dial <strong>112</strong> immediately and move to a safe location.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-300 text-xs font-semibold text-slate-900 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={physicalDanger}
              onChange={(e) => setPhysicalDanger(e.target.checked)}
              className="accent-rose-500"
            />
            Immediate Physical Threat Present
          </label>
        </div>

        {guidance?.immediatePhysicalBanner && (
          <div className="p-4 rounded-xl bg-rose-600 border border-rose-700 text-white space-y-1">
            <p className="font-extrabold text-sm">{guidance.immediatePhysicalBanner.headline}</p>
            <p className="text-xs leading-relaxed">{guidance.immediatePhysicalBanner.guidance}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Triage Playbook + Verified Portals */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bb-glass rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">Select Incident Scenario</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(guidance?.availableTypes || []).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedType(t.id)}
                    className={`p-3 rounded-xl border text-left transition text-xs font-semibold ${
                      selectedType === t.id
                        ? "bb-blue-cta text-white border-slate-200"
                        : "bg-slate-100 border-slate-200 text-slate-700 hover:border-slate-200"
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </div>

            {guidance && (
              <div className="space-y-4 pt-2 border-t border-slate-200">
                <div className="space-y-1.5">
                  <Badge className="text-[10px] bg-rose-50 text-rose-800 border-rose-200">
                    URGENCY: {guidance.playbook.urgency}
                  </Badge>
                  <h3 className="text-lg font-bold text-slate-900">{guidance.playbook.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{guidance.playbook.summary}</p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5" /> Action Checklist
                  </p>
                  {guidance.playbook.checklist.map((step) => (
                    <label
                      key={step.id}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checkedSteps.includes(step.id)}
                        onChange={() => toggleStep(step.id)}
                        className="mt-0.5 accent-sky-600"
                      />
                      <span>{step.text}</span>
                    </label>
                  ))}
                </div>

                <div className="space-y-1.5 p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5" /> What NOT To Do
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-xs text-amber-900">
                    {guidance.playbook.whatNotToDo.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </div>

                <Link href={bbAiContextHref}>
                  <Button variant="outline" className="w-full border-slate-200 bg-slate-100 text-slate-700">
                    <Bot className="h-4 w-4 mr-2 text-sky-700" /> Open BB-AI With This Emergency Context
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Verified Portals */}
          <div className="bb-glass rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Verified Official Indian Reporting Channels</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(guidance?.verifiedPortals || []).map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="text-xs font-bold text-slate-900">{p.label}</p>
                  <p className="text-xs font-semibold text-sky-600">{p.contact}</p>
                  <p className="text-[11px] text-slate-700">{p.whenToUse}</p>
                  {p.url && (
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] text-sky-700 hover:text-sky-700 pt-1">
                      Open Official Portal <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Persistent Case Builder & Saved Dossiers */}
        <div className="lg:col-span-5 space-y-4">
          {!hasToken ? (
            <div className="bb-glass rounded-2xl border border-slate-200 p-6 text-center space-y-3">
              <Lock className="h-8 w-8 text-sky-600 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">Sign In to Create Case Dossiers</h3>
              <p className="text-xs text-slate-700">
                Signed-in users can attach Evidence Vault items and export structured PDF dossiers for 1930 or RBI CMS submissions.
              </p>
              <Link href="/login"><Button size="sm" className="bb-blue-cta text-white">Sign In</Button></Link>
            </div>
          ) : (
            <>
              <form onSubmit={handleSaveCase} className="bb-glass rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="h-4 w-4 text-sky-700" /> Save Emergency Case Dossier
                </h2>
                {feedback && <p className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">{feedback}</p>}
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Case title (optional — defaults to scenario)"
                  className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    value={suspectedEntity}
                    onChange={(e) => setSuspectedEntity(e.target.value)}
                    placeholder="App / Lender name"
                    className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                  />
                  <Input
                    value={suspectedPhone}
                    onChange={(e) => setSuspectedPhone(e.target.value)}
                    placeholder="Harassing phone number"
                    className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    value={suspectedUrl}
                    onChange={(e) => setSuspectedUrl(e.target.value)}
                    placeholder="Suspicious URL (if any)"
                    className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                  />
                  <Input
                    type="number"
                    value={amountLost}
                    onChange={(e) => setAmountLost(e.target.value)}
                    placeholder="Amount paid/lost (Rs)"
                    className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                  />
                </div>
                <Textarea
                  value={narrative}
                  onChange={(e) => setNarrative(e.target.value)}
                  rows={3}
                  placeholder="Brief chronological summary of threats, timestamps, and demands..."
                  className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                />

                {vaultItems.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-600">Attach Evidence Vault Items ({selectedVaultIds.length} selected)</p>
                    <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded-xl bg-slate-50 border border-slate-200">
                      {vaultItems.map((v) => (
                        <label key={v.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedVaultIds.includes(v.id)}
                            onChange={() => toggleAttachVault(v.id)}
                            className="accent-sky-600"
                          />
                          <span className="truncate">{v.title} ({v.evidenceType})</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <Button type="submit" disabled={saving} className="w-full bb-blue-cta text-white font-semibold">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Siren className="h-4 w-4 mr-2" />}
                  Save Case &amp; Link Evidence
                </Button>
              </form>

              {incidents.length > 0 && (
                <div className="bb-glass rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900">Your Emergency Cases ({incidents.length})</h3>
                  {incidents.map((inc) => (
                    <div key={inc.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-slate-600">{inc.id}</span>
                        <Button size="sm" variant="outline" onClick={() => handleDownloadDossier(inc.id)} className="h-7 text-[11px] border-slate-200 text-slate-700">
                          <Download className="h-3 w-3 mr-1" /> Dossier PDF
                        </Button>
                      </div>
                      <p className="text-xs font-bold text-slate-900">{inc.title}</p>
                      <p className="text-[11px] text-slate-600">
                        {inc.attachedEvidenceIds.length} evidence attached • {new Date(inc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
