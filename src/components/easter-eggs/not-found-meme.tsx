"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export function NotFoundMeme() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="relative mb-6 flex h-24 w-24 items-center justify-center rounded-3xl border border-brand/40 bg-brand/10 shadow-[0_0_30px_rgba(74,222,128,0.2)]">
        <ShieldAlert className="h-12 w-12 text-brand" />
      </div>

      <span className="font-mono text-sm uppercase tracking-widest text-brand">
        404 — Threat Telemetry Loss
      </span>

      <h1 className="mt-2 font-heading text-4xl sm:text-5xl font-black tracking-tight text-foreground">
        Endpoint Not Found
      </h1>

      <p className="mt-4 max-w-md text-sm text-muted-foreground leading-relaxed">
        The requested pathway or threat index does not exist in the ScamScope registry. It may have been decommissioned or blocked.
      </p>

      <div className="mt-8 flex gap-4">
        <Link href="/">
          <Button variant="brand" className="gap-2 rounded-xl">
            <ArrowLeft className="h-4 w-4" />
            Back to Headquarters
          </Button>
        </Link>
      </div>
    </div>
  );
}
