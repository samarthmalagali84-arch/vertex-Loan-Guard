"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ReferBorrowBeacon } from "@/components/account/refer-borrowbeacon";
import {
  getAuthToken,
  getAuthHeaders,
  clearAuthSession,
  updateStoredUser,
  type AuthUser,
} from "@/lib/auth-client";
import {
  User,
  ShieldCheck,
  History,
  LogOut,
  Edit3,
  KeyRound,
  Wallet,
  Phone,
  Mail,
  Briefcase,
  Loader2,
  AlertCircle,
  CheckCircle2,
  LogIn,
  UserPlus,
  Trash2,
} from "lucide-react";

export default function AccountPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [summary, setSummary] = useState<any>(null);
  const [studentApps, setStudentApps] = useState<any[]>([]);
  const [personalApps, setPersonalApps] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Edit profile state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    mobileNumber: "",
    age: "",
    occupation: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  // Change password state
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);

  const [loggingOut, setLoggingOut] = useState(false);
  const [deletingData, setDeletingData] = useState(false);

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token = getAuthToken();

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const headers = getAuthHeaders();
      const [meRes, summaryRes, appsRes] = await Promise.all([
        fetch("/api/auth/me", { headers }),
        fetch("/api/account/summary", { headers }),
        fetch("/api/loans/my-applications", { headers }),
      ]);

      if (meRes.status === 401) {
        clearAuthSession();
        setUser(null);
        setLoading(false);
        return;
      }

      if (!meRes.ok) {
        throw new Error(`Unable to load profile (HTTP ${meRes.status})`);
      }

      const meData = await meRes.json();
      const verifiedUser: AuthUser = meData.user;
      setUser(verifiedUser);
      updateStoredUser(verifiedUser);

      setProfileForm({
        firstName: verifiedUser.firstName || "",
        middleName: verifiedUser.middleName || "",
        lastName: verifiedUser.lastName || "",
        mobileNumber: verifiedUser.mobileNumber || "",
        age: verifiedUser.age ? String(verifiedUser.age) : "",
        occupation: verifiedUser.occupation || "",
      });

      if (summaryRes.ok) {
        setSummary(await summaryRes.json());
      }
      if (appsRes.ok) {
        const appsJson = await appsRes.json();
        setStudentApps(appsJson.studentApplications || []);
        setPersonalApps(appsJson.personalApplications || []);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load your account information.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);
    setError(null);

    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to update profile.");
      }
      setUser(data.user);
      updateStoredUser(data.user);
      setProfileFeedback("Profile updated successfully.");
      setEditingProfile(false);
    } catch (err: any) {
      setError(err.message || "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    setError(null);

    if (passwordForm.newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Password update failed.");
      }
      setPasswordFeedback("Password changed successfully.");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setChangingPassword(false);
    } catch (err: any) {
      setError(err.message || "Could not update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: getAuthHeaders(),
      });
    } catch {
      // Clear local session regardless
    } finally {
      clearAuthSession();
      setUser(null);
      setSummary(null);
      setStudentApps([]);
      setPersonalApps([]);
      setLoggingOut(false);
      router.push("/login");
    }
  };

  const handlePurgeActivity = async () => {
    if (!confirm("Delete all your saved security scans and loan enquiries? Your login profile stays intact.")) {
      return;
    }
    setDeletingData(true);
    try {
      const res = await fetch("/api/account/data", {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        await loadAccount();
      }
    } finally {
      setDeletingData(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-purple-400" />
        <p className="text-xs text-purple-200/75">Loading your BorrowBeacon account...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-14 space-y-4 sm:space-y-8">
        <div className="bb-glass rounded-2xl sm:rounded-3xl p-4 sm:p-10 text-center space-y-3 sm:space-y-5 border border-purple-400/35">
          <div className="h-10 w-10 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl bg-purple-600/20 border border-purple-400/40 flex items-center justify-center text-amber-300 mx-auto">
            <User className="h-5 w-5 sm:h-7 sm:w-7" />
          </div>
          <h1 className="text-[24px] sm:text-4xl font-extrabold text-white leading-tight">
            Sign in to <span className="bb-purple-text">My Account</span>
          </h1>
          <p className="text-[13px] sm:text-sm text-purple-100/75 max-w-lg mx-auto leading-relaxed">
            Access your private profile, saved loan enquiries, scan history, and referral tools. Unauthenticated sessions never show another user&apos;s records.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1 sm:pt-2">
            <Button asChild size="lg" className="w-full sm:w-auto min-h-[44px] rounded-xl">
              <Link href="/login" className="gap-2">
                <LogIn className="h-4 w-4" />
                <span>Log In</span>
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto min-h-[44px] rounded-xl">
              <Link href="/signup" className="gap-2">
                <UserPlus className="h-4 w-4" />
                <span>Create Account</span>
              </Link>
            </Button>
          </div>
        </div>

        <ReferBorrowBeacon />
      </div>
    );
  }

  const scansHistory: any[] = summary?.recentActivity?.scans || [];
  const messageHistory: any[] = summary?.recentActivity?.messages || [];
  const apkHistory: any[] = summary?.recentActivity?.apks || [];
  const callHistory: any[] = summary?.recentActivity?.calls || [];
  const reportHistory: any[] = summary?.recentActivity?.reports || [];
  const legacyLoanApps: any[] = summary?.recentActivity?.applications || [];

  const combinedLoanEnquiries = [
    ...studentApps.map((s) => ({
      id: s.applicationId,
      type: "Student Loan",
      title: s.courseName || "Education Enquiry",
      subtitle: `${s.college || "College"} • ${s.actualLender || s.partnerName || "Regulated Lender"}`,
      amount: s.requestedAmount,
      status: s.status,
      date: s.createdAt,
    })),
    ...personalApps.map((p) => ({
      id: p.applicationId,
      type: "Personal Loan",
      title: p.purpose?.replace(/_/g, " ") || "Personal Enquiry",
      subtitle: `Tenure: ${p.tenureMonths} months • ${p.actualLender || p.partnerName || "Regulated Lender"}`,
      amount: p.requestedAmount,
      status: p.status,
      date: p.createdAt,
    })),
  ];

  // Include legacy loan_applications records only if not already represented by applicationId
  const seenAppIds = new Set(combinedLoanEnquiries.map((i) => i.id));
  for (const leg of legacyLoanApps) {
    if (!seenAppIds.has(leg.application_id)) {
      combinedLoanEnquiries.push({
        id: leg.application_id,
        type: leg.loan_type === "STUDENT" ? "Student Loan" : "Personal Loan",
        title: leg.applicant_name || "Loan Enquiry",
        subtitle: leg.actual_lender || leg.partner_name || "Listed Lender",
        amount: leg.requested_amount,
        status: leg.status,
        date: leg.created_at,
      });
    }
  }

  const initials = `${(user.firstName || "B")[0]}${(user.lastName || "B")[0]}`.toUpperCase();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-5 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <Badge variant="brand" className="mb-1.5 sm:mb-2 text-[11px] sm:text-xs">
            AUTHENTICATED BORROWBEACON ACCOUNT
          </Badge>
          <h1 className="text-[24px] sm:text-4xl font-extrabold text-white leading-tight">
            My <span className="bb-purple-text">Account</span>
          </h1>
          <p className="text-[12.5px] sm:text-sm text-purple-100/75 mt-1">
            Manage your profile, saved loan activity, scan history, and referral links.
          </p>
        </div>

        <Button
          type="button"
          variant="destructive"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full md:w-auto min-h-[44px] md:min-h-0 rounded-xl gap-2"
        >
          <LogOut className="h-4 w-4" />
          <span>{loggingOut ? "Logging out..." : "Logout"}</span>
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {profileFeedback && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-sm flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{profileFeedback}</span>
        </div>
      )}

      {passwordFeedback && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-sm flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{passwordFeedback}</span>
        </div>
      )}

      {/* PROFILE SECTION */}
      <Card className="p-3.5 sm:p-7 space-y-4 sm:space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 pb-3.5 sm:pb-5 border-b border-purple-500/20">
          <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
            <div className="h-11 w-11 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl bg-gradient-to-br from-purple-600/45 to-amber-500/35 border border-amber-300/45 flex items-center justify-center text-sm sm:text-xl font-extrabold text-white shadow-[0_0_24px_-6px_rgba(245,158,11,0.45)] shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-purple-300 block">
                Profile Information
              </span>
              <h2 className="text-[17px] sm:text-2xl font-bold text-white break-words">{user.fullName}</h2>
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-4 text-xs text-purple-200/80 mt-1.5">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Mail className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                  <span className="break-all">{user.email}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                  <span>{user.mobileNumber || "Mobile not added"}</span>
                </span>
                {user.occupation && (
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                    <span>{user.occupation}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingProfile((p) => !p);
                setChangingPassword(false);
              }}
              className="rounded-xl gap-1.5 min-h-[40px] sm:min-h-0 text-xs"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setChangingPassword((p) => !p);
                setEditingProfile(false);
              }}
              className="rounded-xl gap-1.5 min-h-[40px] sm:min-h-0 text-xs"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Change Password</span>
            </Button>
          </div>
        </div>

        {/* Edit Profile Panel */}
        {editingProfile && (
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-[#0b0618]/80 border border-purple-500/25 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">First Name *</label>
              <Input
                required
                value={profileForm.firstName}
                onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">Middle Name</label>
              <Input
                value={profileForm.middleName}
                onChange={(e) => setProfileForm({ ...profileForm, middleName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">Last Name *</label>
              <Input
                required
                value={profileForm.lastName}
                onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">Registered Mobile Number</label>
              <Input
                value={profileForm.mobileNumber}
                onChange={(e) => setProfileForm({ ...profileForm, mobileNumber: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">Age</label>
              <Input
                type="number"
                value={profileForm.age}
                onChange={(e) => setProfileForm({ ...profileForm, age: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">Occupation</label>
              <Input
                value={profileForm.occupation}
                onChange={(e) => setProfileForm({ ...profileForm, occupation: e.target.value })}
              />
            </div>
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingProfile(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={savingProfile}>
                {savingProfile ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          </form>
        )}

        {/* Change Password Panel */}
        {changingPassword && (
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-[#0b0618]/80 border border-purple-500/25 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">Current Password *</label>
              <Input
                type="password"
                required
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">New Password (min 8) *</label>
              <Input
                type="password"
                required
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-purple-200">Confirm New Password *</label>
              <Input
                type="password"
                required
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                }
              />
            </div>
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setChangingPassword(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={savingPassword}>
                {savingPassword ? "Updating..." : "Update Password"}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* MY LOAN ACTIVITY */}
      <div className="space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <h2 className="text-[19px] sm:text-2xl font-extrabold text-white">
            My Loan Activity
          </h2>
          {summary?.stats?.totalActivities > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePurgeActivity}
              disabled={deletingData}
              className="rounded-xl text-xs gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{deletingData ? "Clearing..." : "Clear Stored Activity"}</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-6">
          {/* Loan Enquiries & Applications */}
          <Card className="p-3.5 sm:p-6">
            <CardHeader className="p-0 pb-3 border-b border-purple-500/20 flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-2 text-white">
                <Wallet className="h-4 w-4 text-purple-300 shrink-0" />
                <span>Loan Enquiries &amp; Saved Applications</span>
              </CardTitle>
              <Link href="/borrow-loans" className="text-xs text-purple-300 hover:underline shrink-0">
                Explore Loans →
              </Link>
            </CardHeader>

            <CardContent className="p-0 pt-4">
              {combinedLoanEnquiries.length > 0 ? (
                <div className="space-y-3">
                  {combinedLoanEnquiries.map((app) => (
                    <div
                      key={app.id}
                      className="p-3.5 rounded-xl bg-[#0a0616]/80 border border-purple-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-white block break-words">
                          {app.type}: {app.title}
                        </span>
                        <span className="text-purple-200/75 block mt-0.5 break-words">{app.subtitle}</span>
                        <span className="text-[11px] text-purple-300/70 break-all">
                          Ref: {app.id} • {new Date(app.date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex sm:block items-center justify-between sm:text-right shrink-0 gap-2 pt-1 sm:pt-0 border-t border-purple-500/10 sm:border-0">
                        <span className="font-bold text-white block">
                          ₹{Number(app.amount || 0).toLocaleString("en-IN")}
                        </span>
                        <Badge variant="brand" className="text-[10px] sm:mt-1">
                          {app.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 sm:py-10 text-center text-[13px] sm:text-sm text-purple-200/75">
                  No loan activity yet.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Previous App Scans & ScannerX+ History */}
          <Card className="p-3.5 sm:p-6">
            <CardHeader className="p-0 pb-3 border-b border-purple-500/20 flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm sm:text-base font-bold flex items-center gap-2 text-white">
                <History className="h-4 w-4 text-purple-300 shrink-0" />
                <span>Previous App Scans &amp; Security Checks</span>
              </CardTitle>
              <Link href="/scan" className="text-xs text-purple-300 hover:underline shrink-0">
                Scan App →
              </Link>
            </CardHeader>

            <CardContent className="p-0 pt-4">
              {scansHistory.length + messageHistory.length + apkHistory.length + callHistory.length + reportHistory.length >
              0 ? (
                <div className="space-y-2.5 text-xs">
                  {scansHistory.map((s: any) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-white block">{s.app_name}</span>
                        <span className="text-purple-200/70">
                          App Scan • {new Date(s.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <Badge variant={s.risk_score >= 60 ? "destructive" : "brand"} className="text-[10px]">
                        Score {s.risk_score}/100
                      </Badge>
                    </div>
                  ))}
                  {messageHistory.map((m: any) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-white block">
                          {m.channel} Message Check
                        </span>
                        <span className="text-purple-200/70">
                          {m.classification} • {new Date(m.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <Badge variant={m.risk_score >= 50 ? "destructive" : "brand"} className="text-[10px]">
                        Score {m.risk_score}/100
                      </Badge>
                    </div>
                  ))}
                  {apkHistory.map((a: any) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-white block">APK: {a.app_name}</span>
                        <span className="text-purple-200/70">
                          {new Date(a.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <Badge variant={a.risk_score >= 60 ? "destructive" : "brand"} className="text-[10px]">
                        Score {a.risk_score}/100
                      </Badge>
                    </div>
                  ))}
                  {callHistory.map((c: any) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-white block">
                          Caller: {c.phone_number}
                        </span>
                        <span className="text-purple-200/70">
                          {c.call_category} • {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <Badge variant={c.risk_level === "HIGH_RISK" ? "destructive" : "secondary"} className="text-[10px]">
                        {c.risk_level}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-sm text-purple-200/75">
                  No loan activity yet.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* REFER BORROWBEACON */}
      <ReferBorrowBeacon />
    </div>
  );
}
