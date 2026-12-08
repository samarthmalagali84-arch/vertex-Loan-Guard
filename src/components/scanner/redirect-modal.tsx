"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { ExternalLink, X, Lock, AlertTriangle } from "lucide-react";

interface RedirectModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUrl: string;
  domain: string;
}

export function RedirectModal({ isOpen, onClose, targetUrl, domain }: RedirectModalProps) {
  const [confirmed, setConfirmed] = useState(false);

  if (!isOpen) return null;

  const isHttps = targetUrl.startsWith("https://");
  const isSuspicious = !isHttps || /bit\.ly|tinyurl|t\.co|mediafire|\.apk$/i.test(targetUrl);

  const handleProceed = () => {
    if (isSuspicious) return;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-3xl bb-glass border border-purple-400/40 p-6 shadow-2xl text-white space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-purple-500/20">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-600/20 border border-purple-400/35 text-purple-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Official External Link Check</h3>
              <p className="text-xs text-purple-200/70">Verify the destination address before leaving BorrowBeacon</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close redirect modal"
            className="p-1.5 rounded-lg text-purple-200/70 hover:text-white hover:bg-purple-500/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-xl bg-[#0a0616]/85 border border-purple-500/25 space-y-1.5">
            <span className="uppercase text-[10px] font-semibold tracking-wider text-purple-300">
              Destination Domain
            </span>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white break-all">{domain}</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isHttps
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                    : "bg-rose-500/15 text-rose-300 border border-rose-500/35"
                }`}
              >
                {isHttps ? "HTTPS" : "NOT HTTPS"}
              </span>
            </div>
            <p className="text-[11px] text-purple-200/75 pt-1 break-all">
              URL: {targetUrl}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-200 space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
              <span>Borrower Safety Checklist:</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-100/90 leading-relaxed">
              <li>BorrowBeacon never transmits your personal details or account credentials to external lenders automatically.</li>
              <li>Confirm the browser address bar matches the verified domain before logging in.</li>
              <li>Never share bank passwords, UPI PINs, or OTPs outside official regulated portals.</li>
            </ul>
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-purple-400 bg-[#0a0616] text-purple-500 focus:ring-purple-400"
            />
            <span className="text-xs text-purple-100/90 leading-snug">
              I confirm I am opening this external link independently and will verify the Key Fact Statement before borrowing.
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-purple-500/20">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-xl px-4">
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={!confirmed || isSuspicious}
            onClick={handleProceed}
            className="gap-2 rounded-xl px-5"
          >
            <span>Open Official Site</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
