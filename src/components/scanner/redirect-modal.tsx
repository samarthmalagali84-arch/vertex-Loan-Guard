"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ExternalLink, X, Lock, CheckCircle2, AlertTriangle } from "lucide-react";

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
  const isSuspicious = !isHttps || /bit\.ly|tinyurl|t\.co|mediafire|apk/i.test(targetUrl);

  const handleProceed = () => {
    if (isSuspicious) return;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in-0 duration-200">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl text-card-foreground space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-border/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand/10 text-brand">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-bold">External Official Lender Portal</h3>
              <p className="text-xs text-muted-foreground">Pre-navigation security & authenticity check</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Destination Domain Verification Box */}
          <div className="p-4 rounded-xl bg-muted/40 border border-border/50 space-y-1.5">
            <span className="font-mono uppercase text-[10px] text-muted-foreground">Verified Destination Domain</span>
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-foreground break-all">{domain}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono text-[10px] font-bold">
                HTTPS SECURE
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground pt-1 truncate">
              Full URL: <span className="font-mono text-foreground/80">{targetUrl}</span>
            </p>
          </div>

          {/* Security Advisory Notice */}
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Borrower Safeguard Protocol:</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-200/90 leading-relaxed">
              <li>VERTEX does not transmit your personal data, credentials, or loan application to external sites.</li>
              <li>Always verify that the address bar displays the official registered corporate domain.</li>
              <li>Never enter bank passwords, UPI PINs, or OTPs into unverified web forms.</li>
            </ul>
          </div>

          {/* Explicit User Confirmation Checkbox */}
          <div className="flex items-start gap-2.5 pt-1">
            <input
              type="checkbox"
              id="confirmRedirect"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-input text-brand focus:ring-brand"
            />
            <label htmlFor="confirmRedirect" className="text-xs text-foreground cursor-pointer leading-snug">
              I understand that I am navigating to an external regulated lender domain and will independently review the Key Fact Statement.
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-border/40">
          <Button variant="outline" size="sm" onClick={onClose} className="rounded-xl px-4">
            Cancel
          </Button>
          <Button
            variant="brand"
            size="sm"
            disabled={!confirmed || isSuspicious}
            onClick={handleProceed}
            className="gap-2 rounded-xl px-6 font-semibold shadow-md shadow-brand/20"
          >
            <span>Proceed to {domain}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
