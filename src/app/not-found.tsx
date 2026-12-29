import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-10 sm:py-24 text-center space-y-4 sm:space-y-6">
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl sm:rounded-3xl p-5 sm:p-10 space-y-4 sm:space-y-5">
        <div className="h-11 w-11 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 mx-auto">
          <ShieldAlert className="h-6 w-6 sm:h-7 sm:w-7" />
        </div>
        <h1 className="text-[24px] sm:text-3xl font-extrabold text-slate-900">Page Not Found</h1>
        <p className="text-[13px] sm:text-sm text-slate-600">
          The page you tried to open does not exist. Return home or start checking a loan app right away.
        </p>
        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <Button asChild className="w-full sm:w-auto rounded-xl">
            <Link href="/" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              <span>Return Home</span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto rounded-xl">
            <Link href="/scan">Scan Loan App</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
