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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-sky-200 p-6 shadow-2xl text-slate-900 space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Official External Link Check</h3>
              <p className="text-xs text-slate-500">Verify the destination address before leaving BorrowBeacon</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close redirect modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span className="uppercase text-[10px] font-bold tracking-wider text-sky-700">
              Destination Domain
            </span>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900 break-all">{domain}</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isHttps
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {isHttps ? "HTTPS" : "NOT HTTPS"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 pt-1 break-all">
              URL: {targetUrl}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>Borrower Safety Checklist:</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-800 leading-relaxed">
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
              className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span className="text-xs text-slate-700 leading-snug">
              I confirm I am opening this external link independently and will verify the Key Fact Statement before borrowing.
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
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
