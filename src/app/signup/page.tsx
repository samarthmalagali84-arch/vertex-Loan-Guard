"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { setAuthSession } from "@/lib/auth-client";
import { UserPlus, ShieldCheck, AlertTriangle, Loader2 } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    mobileNumber: "",
    age: "",
    occupation: "",
    password: "",
    confirmPassword: "",
    consent: false,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError("Enter both first name and last name.");
      return;
    }
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError("Provide a valid email address.");
      return;
    }
    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!formData.consent) {
      setError("Agree to the Terms and Privacy Notice to register.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: formData.firstName,
          middleName: formData.middleName || undefined,
          lastName: formData.lastName,
          email: formData.email,
          mobileNumber: formData.mobileNumber || undefined,
          age: formData.age ? Number(formData.age) : undefined,
          occupation: formData.occupation || undefined,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
          consent: formData.consent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Failed to create account.");
      }

      if (data.token && data.user) {
        setAuthSession(data.token, data.user);
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/account");
      }, 900);
    } catch (err: any) {
      setError(err.message || "Could not create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-5 sm:py-12 space-y-4 sm:space-y-8">
      <div className="text-center space-y-2.5 sm:space-y-3">
        <div className="inline-flex items-center justify-center px-4 py-2 rounded-2xl bg-[#0b1120] border border-slate-800 shadow-sm mx-auto">
          <Logo size={34} />
        </div>
        <h1 className="text-[24px] sm:text-4xl font-extrabold text-slate-900 leading-tight">
          Register for <span className="bb-blue-text">BorrowBeacon</span>
        </h1>
        <p className="text-[12.5px] sm:text-sm text-slate-600">
          Save your loan app safety scans, loan enquiries, and fraud dossiers privately.
        </p>
      </div>

      <Card className="p-4 sm:p-7">
        <CardHeader className="p-0 pb-3 sm:pb-4 border-b border-slate-200">
          <CardTitle className="text-[16px] sm:text-lg font-bold flex items-center gap-2 text-slate-900">
            <UserPlus className="h-4 w-4 sm:h-5 sm:w-5 text-sky-600 shrink-0" />
            <span>Account Details</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0 pt-3.5 sm:pt-5">
          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4 text-xs">
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Account created. Opening My Account...</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">First Name *</label>
                <Input name="firstName" required value={formData.firstName} onChange={handleChange} placeholder="Rahul" />
              </div>
              <div className="col-span-2 sm:col-span-1 order-3 sm:order-2 space-y-1">
                <label className="font-semibold text-slate-700">Middle Name</label>
                <Input name="middleName" value={formData.middleName} onChange={handleChange} placeholder="Optional" />
              </div>
              <div className="order-2 sm:order-3 space-y-1">
                <label className="font-semibold text-slate-700">Last Name *</label>
                <Input name="lastName" required value={formData.lastName} onChange={handleChange} placeholder="Sharma" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Email Address *</label>
                <Input type="email" name="email" required value={formData.email} onChange={handleChange} placeholder="name@example.com" />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Mobile Number</label>
                <Input name="mobileNumber" value={formData.mobileNumber} onChange={handleChange} placeholder="+91 98765 43210" />
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-2 gap-2.5 sm:gap-3">
              <div className="col-span-1 space-y-1">
                <label className="font-semibold text-slate-700">Age</label>
                <Input type="number" name="age" min={13} max={120} value={formData.age} onChange={handleChange} placeholder="25" />
              </div>
              <div className="col-span-2 sm:col-span-1 space-y-1">
                <label className="font-semibold text-slate-700">Occupation</label>
                <Input name="occupation" value={formData.occupation} onChange={handleChange} placeholder="Student / Salaried / Business" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Password (min 8 chars) *</label>
                <Input type="password" name="password" required value={formData.password} onChange={handleChange} />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Confirm Password *</label>
                <Input type="password" name="confirmPassword" required value={formData.confirmPassword} onChange={handleChange} />
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                name="consent"
                checked={formData.consent}
                onChange={handleChange}
                className="mt-0.5 rounded border-slate-300 text-sky-600"
              />
              <span className="text-[11px] text-slate-600 leading-relaxed">
                I agree to create a BorrowBeacon account to track my personal scan history and loan enquiries. BorrowBeacon never shares personal data with external lenders without explicit action.
              </span>
            </label>

            <Button type="submit" disabled={loading} size="lg" className="w-full rounded-xl gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              <span>{loading ? "Creating Account..." : "Create Account"}</span>
            </Button>

            <p className="text-center text-xs text-slate-600 pt-2">
              Already have an account?{" "}
              <Link href="/login" className="text-sky-700 font-semibold hover:underline">
                Sign in here
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
