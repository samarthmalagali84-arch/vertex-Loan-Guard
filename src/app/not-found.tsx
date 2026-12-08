import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-6">
      <div className="bb-glass rounded-3xl p-8 sm:p-10 space-y-5">
        <div className="h-14 w-14 rounded-2xl bg-purple-600/20 border border-purple-400/40 flex items-center justify-center text-amber-300 mx-auto">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-3xl font-extrabold text-white">Page Not Found</h1>
        <p className="text-sm text-purple-100/75">
          The page you tried to open does not exist. Return home or start checking a loan app right away.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild className="rounded-xl">
            <Link href="/" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              <span>Return Home</span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/scan">Scan Loan App</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
