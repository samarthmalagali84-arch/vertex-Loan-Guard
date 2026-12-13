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
            <Network className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
            INTELLIGENCE CENTER • ENTITY GRAPH
          </Badge>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Loan App <span className="bb-purple-text">Relationship Graph</span>
          </h1>
          <p className="text-xs sm:text-sm text-purple-100/75 max-w-2xl">
            Explore evidence-backed connections between loan apps, Android packages, RBI-regulated lenders, domains, and your private case items—distinguishing direct matches from inferred infrastructure.
          </p>
        </div>

        <Button onClick={handleExportPdf} size="sm" className="bb-purple-cta text-white w-fit">
          <Download className="h-4 w-4 mr-1.5" /> Export Graph PDF
        </Button>
      </div>

      {/* Controls */}
      <div className="bb-glass rounded-2xl border border-purple-500/30 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-purple-300/65 absolute left-3 top-3" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lender, app, domain, phone, or package ID (e.g., KreditBee, Wonder)..."
            className="pl-9 bg-[#0d071b]/80 border-purple-500/30 text-white text-sm"
          />
        </div>
        <select
          value={attribution}
          onChange={(e) => setAttribution(e.target.value)}
          className="h-10 px-3 rounded-lg bg-[#0d071b]/90 border border-purple-500/30 text-white text-xs"
        >
          <option value="ALL">All Attribution Modes</option>
          <option value="DIRECTLY_VERIFIED">Directly Verified Only</option>
          <option value="INFERRED_INFRASTRUCTURE_ONLY">Inferred Infrastructure Only</option>
        </select>
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="h-10 px-3 rounded-lg bg-[#0d071b]/90 border border-purple-500/30 text-white text-xs"
        >
          <option value="ALL">{hasToken ? "Public + My Private Cases" : "Verified Public Intelligence"}</option>
          <option value="PUBLIC">Verified Public Intelligence Only</option>
          {hasToken && <option value="MY_CASES">My Private Evidence &amp; Cases Only</option>}
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bb-glass rounded-xl border border-purple-500/25 p-3">
          <p className="text-[11px] text-purple-200/70">Visible Entities</p>
          <p className="text-xl font-bold text-white">{stats.nodeCount}</p>
        </div>
        <div className="bb-glass rounded-xl border border-purple-500/25 p-3">
          <p className="text-[11px] text-purple-200/70">Verified Direct Links</p>
          <p className="text-xl font-bold text-emerald-300">{stats.verifiedEdges}</p>
        </div>
        <div className="bb-glass rounded-xl border border-purple-500/25 p-3">
          <p className="text-[11px] text-purple-200/70">Inferred Links</p>
          <p className="text-xl font-bold text-amber-300">{stats.inferredEdges}</p>
        </div>
        <div className="bb-glass rounded-xl border border-purple-500/25 p-3">
          <p className="text-[11px] text-purple-200/70">Private Account Links</p>
          <p className="text-xl font-bold text-purple-300">{stats.privateEdges}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Graph Canvas */}
        <div className="lg:col-span-8 bb-glass rounded-2xl border border-purple-500/30 p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-purple-200/80">
            <span>Click any node to inspect evidence provenance &amp; deep links.</span>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.7, z - 0.15))} className="h-7 px-2 border-purple-500/35 text-purple-100">
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))} className="h-7 px-2 border-purple-500/35 text-purple-100">
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="rounded-xl bg-[#080412]/90 border border-purple-500/25 overflow-hidden">
            {loading ? (
              <div className="h-[380px] flex items-center justify-center text-sm text-purple-200/75">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Mapping verified entities...
              </div>
            ) : nodes.length === 0 ? (
              <div className="h-[340px] flex items-center justify-center text-sm text-purple-200/70 p-6 text-center">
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
                        stroke={isVerified ? "rgba(168,85,247,0.55)" : "rgba(245,158,11,0.5)"}
                        strokeWidth={isVerified ? 1.8 : 1.3}
                        strokeDasharray={isVerified ? undefined : "5 4"}
                      />
                    );
                  })}

                  {nodes.map((n) => {
                    const pt = nodePositions.get(n.id);
                    if (!pt) return null;
                    const fill = NODE_COLORS[n.type] || "#c084fc";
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
                          stroke={selected ? "#ffffff" : "#1f1238"}
                          strokeWidth={selected ? 3 : 2}
                        />
                        <text
                          x={pt.x}
                          y={pt.y + 24}
                          textAnchor="middle"
                          fill="#f3e8ff"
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

          <div className="flex flex-wrap gap-3 text-[11px] text-purple-100/75">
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
        <div className="lg:col-span-4 bb-glass rounded-2xl border border-purple-500/30 p-4 space-y-4 h-fit">
          {selectedNode ? (
            <>
              <div className="space-y-1">
                <Badge className="text-[10px] bg-purple-600/30 text-purple-100 border-purple-400/40">
                  {selectedNode.type} {selectedNode.isPrivate ? "• PRIVATE ACCOUNT DATA" : "• PUBLIC RECORD"}
                </Badge>
                <h2 className="text-base font-bold text-white break-words">{selectedNode.label}</h2>
                <p className="text-[11px] font-mono text-purple-200/70 break-all">{selectedNode.key}</p>
              </div>

              {nodeDetail?.quickLinks && nodeDetail.quickLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {nodeDetail.quickLinks.map((ql) => (
                    <Link key={ql.href} href={ql.href}>
                      <Button size="sm" variant="outline" className="text-xs border-purple-400/40 text-purple-100 bg-[#140d28]">
                        {ql.label} <ExternalLink className="h-3 w-3 ml-1" />
                      </Button>
                    </Link>
                  ))}
                </div>
              )}

              <div className="space-y-2 max-h-[340px] overflow-y-auto">
                <p className="text-xs font-semibold text-purple-200">Connected Evidence Edges</p>
                {(nodeDetail?.edges || []).map((ed) => (
                  <div key={ed.id} className="p-2.5 rounded-xl bg-[#0d071b]/80 border border-purple-500/20 space-y-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-amber-200">{ed.relationship.replace(/_/g, " ")}</span>
                      <span className="text-[10px] text-purple-200/70">
                        {ed.attributionMode === "DIRECTLY_VERIFIED" ? "Verified" : "Inferred"}
                      </span>
                    </div>
                    <p className="text-purple-100/85 break-words">
                      {ed.sourceLabel} → {ed.targetLabel}
                    </p>
                    <p className="text-[10px] text-purple-200/60 break-all">
                      Ref: {ed.evidenceRef} ({(ed.confidence * 100).toFixed(0)}%)
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-purple-200/75">Select any entity node on the graph to inspect its connections and provenance.</p>
          )}

          <div className="p-2.5 rounded-xl bg-[#0d071b]/70 border border-purple-500/20 text-[11px] text-purple-200/70 flex gap-2">
            <Info className="h-4 w-4 shrink-0 text-purple-300" />
            <span>Inferred shared-domain links are correlations requiring confirmation, not automatic proof of wrongdoing.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
