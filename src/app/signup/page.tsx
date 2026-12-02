"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  UserPlus,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Check,
  X,
  Lock,
  Mail,
  User,
  Phone,
  Briefcase,
  Calendar
} from "lucide-react";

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
    consent: false
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Password strength calculations
  const p = formData.password;
  const hasLength = p.length >= 8;
  const hasNumber = /[0-9]/.test(p);
  const hasLetter = /[a-zA-Z]/.test(p);
  const hasSpecial = /[^a-zA-Z0-9]/.test(p);
  const strengthScore = [hasLength, hasNumber, hasLetter, hasSpecial].filter(Boolean).length;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError("Please enter your first and last name.");
      return;
    }

    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError("Please provide a valid email address.");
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
      setError("You must agree to the Terms of Service and Privacy Policy to register.");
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
          consent: formData.consent
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || data.error || "Failed to create account.");
      }

      if (data.token) {
        localStorage.setItem("vertex_auth_token", data.token);
        localStorage.setItem("vertex_user", JSON.stringify(data.user));
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/my-applications");
      }, 1200);

    } catch (err: any) {
      setError(err.message || "An error occurred during registration.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1" />
          SECURE ENCRYPTED REGISTRATION
        </Badge>
        <h1
          className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Create Your <span className="text-brand">VERTEX</span> Account
        </h1>
        <p className="text-sm text-muted-foreground">
          Track your loan enquiries, save verified security scans, and manage harassment dossiers securely.
        </p>
      </div>

      <Card className="border border-border/70 bg-card/80 backdrop-blur-xl shadow-2xl rounded-2xl">
        <CardHeader className="border-b border-border/40 pb-4">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-brand" />
            Borrower Profile Information
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-4 rounded-xl bg-brand/10 border border-brand/30 text-brand text-sm flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Account created successfully! Redirecting to My Applications...</span>
              </div>
            )}

            {/* Name Fields: First, Middle, Last */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  First Name *
                </label>
                <input
                  type="text"
                  name="firstName"
                  required
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="e.g. Rahul"
                  className="w-full rounded-xl bg-background/60 border border-border/70 px-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Middle Name <span className="text-[10px] text-muted-foreground/70">(Optional)</span>
                </label>
                <input
                  type="text"
                  name="middleName"
                  value={formData.middleName}
                  onChange={handleChange}
                  placeholder="e.g. Kumar"
                  className="w-full rounded-xl bg-background/60 border border-border/70 px-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Last Name *
                </label>
                <input
                  type="text"
                  name="lastName"
                  required
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="e.g. Sharma"
                  className="w-full rounded-xl bg-background/60 border border-border/70 px-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>
            </div>

            {/* Contact: Email & Mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="name@example.com"
                    className="w-full rounded-xl bg-background/60 border border-border/70 pl-10 pr-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Mobile Number <span className="text-[10px] text-muted-foreground/70">(Optional)</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="tel"
                    name="mobileNumber"
                    value={formData.mobileNumber}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl bg-background/60 border border-border/70 pl-10 pr-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
              </div>
            </div>

            {/* Profile: Age & Occupation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Age
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="number"
                    name="age"
                    min="18"
                    max="100"
                    value={formData.age}
                    onChange={handleChange}
                    placeholder="e.g. 24"
                    className="w-full rounded-xl bg-background/60 border border-border/70 pl-10 pr-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Occupation / Status
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    name="occupation"
                    value={formData.occupation}
                    onChange={handleChange}
                    placeholder="e.g. Student / Salaried Professional"
                    className="w-full rounded-xl bg-background/60 border border-border/70 pl-10 pr-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
              </div>
            </div>

            {/* Password Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="password"
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-background/60 border border-border/70 pl-10 pr-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="password"
                    name="confirmPassword"
                    required
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-background/60 border border-border/70 pl-10 pr-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
              </div>
            </div>

            {/* Password Strength Indicator */}
            {formData.password && (
              <div className="p-3.5 rounded-xl bg-background/40 border border-border/40 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-mono">Password Strength:</span>
                  <span className={`font-semibold ${
                    strengthScore <= 2 ? "text-red-400" : strengthScore === 3 ? "text-amber-400" : "text-brand"
                  }`}>
                    {strengthScore <= 2 ? "Weak" : strengthScore === 3 ? "Medium" : "Strong"}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-muted/40 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      strengthScore <= 2 ? "bg-red-500 w-1/4" : strengthScore === 3 ? "bg-amber-400 w-3/4" : "bg-brand w-full"
                    }`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1 text-[11px] pt-1">
                  <span className={hasLength ? "text-brand flex items-center gap-1" : "text-muted-foreground flex items-center gap-1"}>
                    {hasLength ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} 8+ characters
                  </span>
                  <span className={hasNumber ? "text-brand flex items-center gap-1" : "text-muted-foreground flex items-center gap-1"}>
                    {hasNumber ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} Includes number
                  </span>
                  <span className={hasLetter ? "text-brand flex items-center gap-1" : "text-muted-foreground flex items-center gap-1"}>
                    {hasLetter ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} Includes letters
                  </span>
                  <span className={hasSpecial ? "text-brand flex items-center gap-1" : "text-muted-foreground flex items-center gap-1"}>
                    {hasSpecial ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} Special character
                  </span>
                </div>
              </div>
            )}

            {/* Terms and Privacy Consent */}
            <div className="flex items-start gap-2.5 pt-2">
              <input
                type="checkbox"
                id="consent"
                name="consent"
                checked={formData.consent}
                onChange={handleChange}
                className="mt-1 h-4 w-4 rounded border-border/80 text-brand focus:ring-brand/40"
              />
              <label htmlFor="consent" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                I agree to the VERTEX Terms of Service and Privacy Policy. I understand that VERTEX stores encrypted data locally on secure servers and never shares sensitive financial records with unauthorized third parties.
              </label>
            </div>

            <Button
              type="submit"
              disabled={loading || success}
              variant="brand"
              className="w-full rounded-xl py-3 font-semibold text-sm shadow-md shadow-brand/20 gap-2"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              <span>{loading ? "Creating Account..." : "Register Account"}</span>
            </Button>

            <div className="text-center pt-2 text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="text-brand font-semibold hover:underline">
                Log in here
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
