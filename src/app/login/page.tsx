"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { setAuthSession } from "@/lib/auth-client";
import { LogIn, ShieldCheck, AlertTriangle, Loader2, Lock, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotMsg(null);

    if (!email.trim() || !password) {
      setError("Enter both your email address and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Login failed.");
      }

      if (data.token && data.user) {
        setAuthSession(data.token, data.user);
      }

      router.push("/account");
    } catch (err: any) {
      setError(err.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError("Enter your registered email address first.");
      return;
    }
    setError(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setForgotMsg(data.message || "Password reset guidance submitted.");
    } catch {
      setForgotMsg("Password reset request submitted.");
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-6 sm:py-16 space-y-4 sm:space-y-8">
      <div className="text-center space-y-1.5 sm:space-y-2">
        <Badge variant="brand">
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-amber-300 shrink-0" />
          BORROWBEACON ACCOUNT LOGIN
        </Badge>
        <h1 className="text-[24px] sm:text-4xl font-extrabold text-white leading-tight">
          Welcome Back to <span className="bb-purple-text">BorrowBeacon</span>
        </h1>
        <p className="text-[12.5px] sm:text-sm text-purple-100/75">
          Sign in to view your scan history, loan enquiries, and account settings.
        </p>
      </div>

      <Card className="p-4 sm:p-7">
        <CardHeader className="p-0 pb-3 sm:pb-4 border-b border-purple-500/20">
          <CardTitle className="text-[16px] sm:text-lg font-bold flex items-center gap-2 text-white">
            <LogIn className="h-4 w-4 sm:h-5 sm:w-5 text-purple-300 shrink-0" />
            <span>Sign In</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0 pt-3.5 sm:pt-5">
          <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {forgotMsg && (
              <div className="p-3.5 rounded-xl bg-purple-600/20 border border-purple-400/40 text-purple-100 text-xs">
                {forgotMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-purple-300" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs text-purple-300 hover:text-amber-300"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-purple-300" />
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-purple-200/80 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-purple-400 bg-[#0d081a]"
              />
              <span>Remember me on this device</span>
            </label>

            <Button type="submit" disabled={loading} size="lg" className="w-full rounded-xl gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              <span>{loading ? "Signing In..." : "Sign In"}</span>
            </Button>

            <p className="text-center text-xs text-purple-200/75 pt-2">
              New to BorrowBeacon?{" "}
              <Link href="/signup" className="text-purple-300 font-semibold hover:underline">
                Create an account
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
