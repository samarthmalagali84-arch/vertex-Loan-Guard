"use client";

import React, { useState, useEffect } from "react";
import { Share2, Copy, Check, MessageSquare } from "lucide-react";

const REFERRAL_MESSAGE =
  "Before taking a loan, check if the app is safe! Discover BorrowBeacon – Check Before You Borrow.";

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.54 15.2L2 22l4.94-1.39A10 10 0 1 0 12 2Zm5.82 14.12c-.24.67-1.39 1.29-1.93 1.37-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.2-4.96-4.4-.15-.2-1.18-1.57-1.18-3 0-1.43.75-2.14 1.02-2.43.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.32.02.52-.1.2-.15.32-.29.5-.15.18-.31.4-.44.54-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.3.15.47.13.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.07.12.07.7-.17 1.37Z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.24l-4.88-6.4L6.48 22H3.38l7.24-8.28L2.8 2h6.4l4.42 5.84L18.9 2Zm-1.1 18h1.73L8.29 3.9H6.44L17.8 20Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current fill-none" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.5-1.46h1.6V4.96c-.28-.04-1.23-.12-2.34-.12-2.31 0-3.89 1.41-3.89 4V11H7.7v3h2.67v8h3.13Z" />
    </svg>
  );
}

export function ReferBorrowBeacon() {
  const [shareUrl, setShareUrl] = useState("");
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const envUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
    if (envUrl) {
      setShareUrl(envUrl);
    } else if (typeof window !== "undefined") {
      setShareUrl(window.location.origin);
    }
  }, []);

  const fullText = shareUrl ? `${REFERRAL_MESSAGE} ${shareUrl}` : REFERRAL_MESSAGE;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
  const smsHref = `sms:?&body=${encodeURIComponent(fullText)}`;
  const xHref = shareUrl
    ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(REFERRAL_MESSAGE)}&url=${encodeURIComponent(shareUrl)}`
    : `https://twitter.com/intent/tweet?text=${encodeURIComponent(REFERRAL_MESSAGE)}`;
  const facebookHref = shareUrl
    ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(REFERRAL_MESSAGE)}`
    : `https://www.facebook.com/sharer/sharer.php?quote=${encodeURIComponent(REFERRAL_MESSAGE)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedLink(true);
      setStatusNote("Referral message and link copied.");
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setStatusNote("Copy the message below manually to share.");
    }
  };

  const handleInstagramShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "BorrowBeacon – Check Before You Borrow",
          text: REFERRAL_MESSAGE,
          url: shareUrl || undefined,
        });
        setStatusNote("Share sheet opened.");
        return;
      } catch {
        // Fall through smoothly to clipboard copy when user cancels or browser denies share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(fullText);
      setStatusNote("Referral text & link copied—paste into Instagram Story or DM.");
    } catch {
      setStatusNote("Copy the referral link above to share on Instagram.");
    }
  };

  return (
    <div className="bb-glass rounded-2xl p-3.5 sm:p-7 space-y-3.5 sm:space-y-5 border border-purple-400/35">
      <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-300">
            <Share2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Community Protection</span>
          </div>
          <h2 className="text-[18px] sm:text-2xl font-extrabold text-white">
            Refer BorrowBeacon
          </h2>
          <p className="text-[12.5px] sm:text-sm text-purple-100/75">
            Help your friends stay safe before they borrow.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-0 rounded-xl text-[13px] sm:text-xs font-semibold bg-[#120b24] border border-purple-500/35 text-purple-100 hover:border-purple-400 hover:text-white transition-colors"
        >
          {copiedLink ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-purple-300" />
              <span>Copy Link &amp; Message</span>
            </>
          )}
        </button>
      </div>

      {/* Preview box */}
      <div className="p-3 sm:p-4 rounded-xl bg-[#0a0616]/85 border border-purple-500/20 text-xs space-y-1">
        <p className="text-purple-100/90 leading-relaxed">&ldquo;{REFERRAL_MESSAGE}&rdquo;</p>
        {shareUrl && (
          <p className="text-purple-300 font-semibold break-all">{shareUrl}</p>
        )}
      </div>

      {/* 5 Platform Share Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 px-3 py-3 min-h-[44px] rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/25 text-xs font-semibold transition-all"
        >
          <WhatsAppIcon />
          <span>WhatsApp</span>
        </a>

        <a
          href={smsHref}
          className="flex items-center justify-center gap-2 px-3 py-3 min-h-[44px] rounded-xl bg-purple-600/20 border border-purple-400/35 text-purple-100 hover:bg-purple-600/35 text-xs font-semibold transition-all"
        >
          <MessageSquare className="h-4 w-4" />
          <span>SMS</span>
        </a>

        <a
          href={xHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 px-3 py-3 min-h-[44px] rounded-xl bg-white/10 border border-white/25 text-white hover:bg-white/20 text-xs font-semibold transition-all"
        >
          <XIcon />
          <span>X / Twitter</span>
        </a>

        <button
          type="button"
          onClick={handleInstagramShare}
          className="flex items-center justify-center gap-2 px-3 py-3 min-h-[44px] rounded-xl bg-pink-500/15 border border-pink-400/35 text-pink-200 hover:bg-pink-500/25 text-xs font-semibold transition-all"
        >
          <InstagramIcon />
          <span>Instagram</span>
        </button>

        <a
          href={facebookHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 px-3 py-3 min-h-[44px] rounded-xl bg-blue-500/15 border border-blue-400/35 text-blue-200 hover:bg-blue-500/25 text-xs font-semibold transition-all col-span-2 sm:col-span-1"
        >
          <FacebookIcon />
          <span>Facebook</span>
        </a>
      </div>

      {statusNote && (
        <p className="text-xs text-purple-200 flex items-center gap-1.5">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>{statusNote}</span>
        </p>
      )}
    </div>
  );
}
