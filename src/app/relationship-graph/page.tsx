"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  Network,
  Search,
  Download,
  ZoomIn,
  ZoomOut,
  Loader2,
  ExternalLink,
  Info,
} from "lucide-react";

interface GraphNode {
  id: string;
  type: string;
  key: string;
  label: string;
  isPrivate: boolean;
  degree: number;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
  attributionMode: "DIRECTLY_VERIFIED" | "INFERRED_INFRASTRUCTURE_ONLY";
  confidence: number;
  evidenceRef: string;
  observedAt: string;
  isPrivate: boolean;
}

interface NodeDetail {
  found: boolean;
  type: string;
  key: string;
  edges: Array<{
    id: string;
    sourceType: string;
    sourceLabel: string;
    relationship: string;
    targetType: string;
    targetLabel: string;
    attributionMode: string;
    confidence: number;
    evidenceRef: string;
    observedAt: string;
  }>;
  quickLinks: Array<{ label: string; href: string }>;
}

const NODE_COLORS: Record<string, string> = {
  APP: "#a855f7",
  LENDER: "#10b981",
  PACKAGE: "#38bdf8",
  DOMAIN: "#f59e0b",
  PHONE: "#f43f5e",
  EVIDENCE: "#e879f9",
  INCIDENT: "#fb7185",
  AGREEMENT: "#818cf8",
  PRIVACY_AUDIT: "#2dd4bf",
};

export default function RelationshipGraphPage() {
  const [hasToken, setHasToken] = useState(false);
  const [query, setQuery] = useState("");
  const [attribution, setAttribution] = useState("ALL");
  const [scope, setScope] = useState("ALL");
  const [zoom, setZoom] = useState(1);

  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [stats, setStats] = useState({ nodeCount: 0, edgeCount: 0, verifiedEdges: 0, inferredEdges: 0, privateEdges: 0 });
  const [loading, setLoading] = useState(true);

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [nodeDetail, setNodeDetail] = useState<NodeDetail | null>(null);

  const loadGraph = useCallback(async () => {
    const token = getAuthToken();
    setHasToken(Boolean(token));
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (query.trim()) qs.set("q", query.trim());
      if (attribution !== "ALL") qs.set("attribution", attribution);
      if (scope !== "ALL") qs.set("scope", scope);
      const res = await fetch(`/api/graph/explore?${qs.toString()}`, {
        headers: token ? getAuthHeaders() : {},
      });
      const d = await res.json();
      setNodes(d.nodes || []);
      setEdges(d.edges || []);
      setStats(d.stats || { nodeCount: 0, edgeCount: 0, verifiedEdges: 0, inferredEdges: 0, privateEdges: 0 });
      if ((d.nodes || []).length > 0 && !selectedNode) {
        setSelectedNode(d.nodes[0]);
      }
    } finally {
      setLoading(false);
    }
  }, [query, attribution, scope]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  useEffect(() => {
    if (!selectedNode) return;
    const token = getAuthToken();
    fetch(`/api/graph/node?type=${encodeURIComponent(selectedNode.type)}&key=${encodeURIComponent(selectedNode.key)}`, {
      headers: token ? getAuthHeaders() : {},
    })
      .then((r) => r.json())
      .then((d) => setNodeDetail(d))
      .catch(() => {});
  }, [selectedNode]);

  // Deterministic circular cluster layout sized cleanly inside SVG viewBox 820x520
  const nodePositions = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const cx = 410;
    const cy = 260;
    const sorted = [...nodes].sort((a, b) => b.degree - a.degree);
    sorted.forEach((n, idx) => {
      if (idx === 0 && sorted.length > 3) {
        pos.set(n.id, { x: cx, y: cy });
        return;
      }
      const ring = idx <= 10 ? 145 : 225;
      const countInRing = idx <= 10 ? Math.min(10, sorted.length - 1) : Math.max(1, sorted.length - 11);
      const idxInRing = idx <= 10 ? idx - 1 : idx - 11;
      const angle = (idxInRing / countInRing) * Math.PI * 2 - Math.PI / 2;
      pos.set(n.id, {
        x: cx + Math.cos(angle) * (ring + (idx % 2 === 0 ? 12 : -12)),
        y: cy + Math.sin(angle) * (ring * 0.85),
      });
    });
    return pos;
  }, [nodes]);

  const handleExportPdf = async () => {
    const token = getAuthToken();
    const res = await fetch(`/api/graph/export/pdf?q=${encodeURIComponent(query)}`, {
      headers: token ? getAuthHeaders() : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "BorrowBeacon-Relationship-Graph.pdf";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge variant="brand" className="px-3 py-1 text-xs">
            <Network className="h-3.5 w-3.5 mr-1.5 text-sky-600" />
            INTELLIGENCE CENTER • ENTITY GRAPH
          </Badge>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Loan App <span className="bb-blue-text">Relationship Graph</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 max-w-2xl">
            Explore evidence-backed connections between loan apps, Android packages, RBI-regulated lenders, domains, and your private case items—distinguishing direct matches from inferred infrastructure.
          </p>
        </div>

        <Button onClick={handleExportPdf} size="sm" className="bb-blue-cta text-white w-fit">
          <Download className="h-4 w-4 mr-1.5" /> Export Graph PDF
        </Button>
      </div>

      {/* Controls */}
      <div className="bb-glass rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-sky-700 absolute left-3 top-3" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lender, app, domain, phone, or package ID (e.g., KreditBee, Wonder)..."
            className="pl-9 bg-slate-50 border-slate-200 text-slate-900 text-sm"
          />
        </div>
        <select
          value={attribution}
          onChange={(e) => setAttribution(e.target.value)}
          className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs"
        >
          <option value="ALL">All Attribution Modes</option>
          <option value="DIRECTLY_VERIFIED">Directly Verified Only</option>
          <option value="INFERRED_INFRASTRUCTURE_ONLY">Inferred Infrastructure Only</option>
        </select>
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs"
        >
          <option value="ALL">{hasToken ? "Public + My Private Cases" : "Verified Public Intelligence"}</option>
          <option value="PUBLIC">Verified Public Intelligence Only</option>
          {hasToken && <option value="MY_CASES">My Private Evidence &amp; Cases Only</option>}
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bb-glass rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] text-slate-600">Visible Entities</p>
          <p className="text-xl font-bold text-slate-900">{stats.nodeCount}</p>
        </div>
        <div className="bb-glass rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] text-slate-600">Verified Direct Links</p>
          <p className="text-xl font-bold text-emerald-700">{stats.verifiedEdges}</p>
        </div>
        <div className="bb-glass rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] text-slate-600">Inferred Links</p>
          <p className="text-xl font-bold text-sky-600">{stats.inferredEdges}</p>
        </div>
        <div className="bb-glass rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] text-slate-600">Private Account Links</p>
          <p className="text-xl font-bold text-sky-700">{stats.privateEdges}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Graph Canvas */}
        <div className="lg:col-span-8 bb-glass rounded-2xl border border-slate-200 p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>Click any node to inspect evidence provenance &amp; deep links.</span>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.7, z - 0.15))} className="h-7 px-2 border-slate-200 text-slate-700">
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))} className="h-7 px-2 border-slate-200 text-slate-700">
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="rounded-xl bg-[#0b1120] border border-slate-800 overflow-hidden">
            {loading ? (
              <div className="h-[380px] flex items-center justify-center text-sm text-slate-600">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Mapping verified entities...
              </div>
            ) : nodes.length === 0 ? (
              <div className="h-[340px] flex items-center justify-center text-sm text-slate-600 p-6 text-center">
                No matching relationships found for this filter. Try clearing the search query.
              </div>
            ) : (
              <svg viewBox="0 0 820 520" className="w-full h-[340px] sm:h-[460px]">
                <g transform={`translate(${410 * (1 - zoom)}, ${260 * (1 - zoom)}) scale(${zoom})`}>
                  {edges.map((e) => {
                    const p1 = nodePositions.get(e.source);
                    const p2 = nodePositions.get(e.target);
                    if (!p1 || !p2) return null;
                    const isVerified = e.attributionMode === "DIRECTLY_VERIFIED";
                    return (
                      <line
                        key={e.id}
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={isVerified ? "rgba(56,189,248,0.65)" : "rgba(245,158,11,0.5)"}
                        strokeWidth={isVerified ? 1.8 : 1.3}
                        strokeDasharray={isVerified ? undefined : "5 4"}
                      />
                    );
                  })}

                  {nodes.map((n) => {
                    const pt = nodePositions.get(n.id);
                    if (!pt) return null;
                    const fill = NODE_COLORS[n.type] || "#38bdf8";
                    const selected = selectedNode?.id === n.id;
                    return (
                      <g
                        key={n.id}
                        onClick={() => setSelectedNode(n)}
                        style={{ cursor: "pointer" }}
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={selected ? 17 : Math.min(15, 9 + n.degree * 1.4)}
                          fill={fill}
                          fillOpacity={0.9}
                          stroke={selected ? "#ffffff" : "#0f172a"}
                          strokeWidth={selected ? 3 : 2}
                        />
                        <text
                          x={pt.x}
                          y={pt.y + 24}
                          textAnchor="middle"
                          fill="#e0f2fe"
                          fontSize="10"
                          fontWeight={selected ? "700" : "500"}
                        >
                          {n.label.length > 20 ? `${n.label.slice(0, 18)}…` : n.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] text-slate-700">
            {Object.entries(NODE_COLORS).slice(0, 6).map(([type, color]) => (
              <span key={type} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                {type}
              </span>
            ))}
            <span>• Solid line = Directly Verified • Dashed = Inferred Infrastructure</span>
          </div>
        </div>

        {/* Entity Detail Panel */}
        <div className="lg:col-span-4 bb-glass rounded-2xl border border-slate-200 p-4 space-y-4 h-fit">
          {selectedNode ? (
            <>
              <div className="space-y-1">
                <Badge className="text-[10px] bg-sky-50 text-slate-700 border-slate-200">
                  {selectedNode.type} {selectedNode.isPrivate ? "• PRIVATE ACCOUNT DATA" : "• PUBLIC RECORD"}
                </Badge>
                <h2 className="text-base font-bold text-slate-900 break-words">{selectedNode.label}</h2>
                <p className="text-[11px] font-mono text-slate-600 break-all">{selectedNode.key}</p>
              </div>

              {nodeDetail?.quickLinks && nodeDetail.quickLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {nodeDetail.quickLinks.map((ql) => (
                    <Link key={ql.href} href={ql.href}>
                      <Button size="sm" variant="outline" className="text-xs border-slate-200 text-slate-700 bg-slate-100">
                        {ql.label} <ExternalLink className="h-3 w-3 ml-1" />
                      </Button>
                    </Link>
                  ))}
                </div>
              )}

              <div className="space-y-2 max-h-[340px] overflow-y-auto">
                <p className="text-xs font-semibold text-slate-600">Connected Evidence Edges</p>
                {(nodeDetail?.edges || []).map((ed) => (
                  <div key={ed.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-amber-800">{ed.relationship.replace(/_/g, " ")}</span>
                      <span className="text-[10px] text-slate-600">
                        {ed.attributionMode === "DIRECTLY_VERIFIED" ? "Verified" : "Inferred"}
                      </span>
                    </div>
                    <p className="text-slate-700 break-words">
                      {ed.sourceLabel} → {ed.targetLabel}
                    </p>
                    <p className="text-[10px] text-slate-600 break-all">
                      Ref: {ed.evidenceRef} ({(ed.confidence * 100).toFixed(0)}%)
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-600">Select any entity node on the graph to inspect its connections and provenance.</p>
          )}

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex gap-2">
            <Info className="h-4 w-4 shrink-0 text-sky-700" />
            <span>Inferred shared-domain links are correlations requiring confirmation, not automatic proof of wrongdoing.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
