"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  BookOpen,
  Award,
  CheckCircle2,
  XCircle,
  Download,
  Loader2,
  Lock,
  ArrowRight,
} from "lucide-react";

interface QuizQuestion {
  id: string;
  scenario: string;
  question: string;
  options: string[];
  topicTag: string;
}

interface TrainingModule {
  slug: string;
  order: number;
  title: string;
  difficulty: string;
  estimatedMinutes: number;
  topicsCovered: string[];
  officialSource: string;
  summary: string;
  lessonSections: Array<{ heading: string; body: string }>;
  questionCount: number;
  quiz: QuizQuestion[];
}

interface ProgressState {
  passedCount: number;
  totalModules: number;
  eligibleForCertificate: boolean;
  overallAccuracyPct: number;
  weakTopics: string[];
  recommendedModules: Array<{ slug: string; title: string; reason: string }>;
  moduleStatuses: Array<{
    slug: string;
    title: string;
    difficulty: string;
    attempted: boolean;
    passed: boolean;
    bestAccuracyPct: number;
  }>;
}

interface QuizFeedback {
  score: number;
  totalQuestions: number;
  accuracyPct: number;
  passed: boolean;
  feedback: Array<{
    questionId: string;
    correct: boolean;
    correctIndex: number;
    explanation: string;
    topicTag: string;
  }>;
}

export default function AwarenessTrainingPage() {
  const [hasToken, setHasToken] = useState(false);
  const [curriculum, setCurriculum] = useState<TrainingModule[]>([]);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [certificate, setCertificate] = useState<{ certificateCode: string; holderName: string; overallAccuracyPct: number; issuedAt: string } | null>(null);
  const [activeSlug, setActiveSlug] = useState<string>("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<QuizFeedback | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [certMsg, setCertMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCurriculum = useCallback(async () => {
    const token = getAuthToken();
    setHasToken(Boolean(token));
    setLoading(true);
    try {
      const res = await fetch("/api/awareness/curriculum", {
        headers: token ? getAuthHeaders() : {},
      });
      const d = await res.json();
      setCurriculum(d.curriculum || []);
      setProgress(d.progress || null);
      setCertificate(d.certificate || null);
      if (!activeSlug && (d.curriculum || []).length > 0) {
        setActiveSlug(d.curriculum[0].slug);
      }
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    loadCurriculum();
  }, [loadCurriculum]);

  const activeMod = curriculum.find((m) => m.slug === activeSlug) || curriculum[0];

  const handleSelectModule = (slug: string) => {
    setActiveSlug(slug);
    setAnswers({});
    setQuizResult(null);
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMod) return;
    setSubmitting(true);
    setCertMsg(null);
    try {
      const res = await fetch("/api/awareness/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ moduleSlug: activeMod.slug, answers }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Quiz submission failed.");
      setQuizResult(d);
      setProgress(d.progress || null);
    } catch (err: unknown) {
      setCertMsg(err instanceof Error ? err.message : "Could not grade quiz.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueCertificate = async () => {
    setCertMsg(null);
    const res = await fetch("/api/awareness/certificate/issue", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({}),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setCertMsg(d.error || "Requirements not yet met.");
      return;
    }
    setCertificate(d.certificate);
    setCertMsg(`Completion certificate ${d.certificate?.certificateCode} issued cleanly!`);
  };

  const handleDownloadCertificate = async () => {
    const res = await fetch("/api/awareness/certificate/pdf", { headers: getAuthHeaders() });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BorrowBeacon-Safety-Certificate.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge variant="brand" className="px-3 py-1 text-xs">
            <BookOpen className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
            LEARN • RBI &amp; CERT-IN ALIGNED
          </Badge>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Scam Awareness <span className="bb-purple-text">Training &amp; Simulations</span>
          </h1>
          <p className="text-xs sm:text-sm text-purple-100/75 max-w-2xl">
            Interactive scenario modules covering KFS &amp; APR literacy, phishing SMS traps, APK spyware permissions, recovery limits, and verified India cyber reporting channels.
          </p>
        </div>

        {progress && (
          <div className="bb-glass rounded-xl border border-purple-500/30 px-4 py-2.5 flex items-center gap-3">
            <Award className="h-6 w-6 text-amber-300 shrink-0" />
            <div>
              <p className="text-xs font-bold text-white">
                {progress.passedCount}/{progress.totalModules} Modules Passed
              </p>
              <p className="text-[11px] text-purple-200/75">
                Avg Accuracy: {progress.overallAccuracyPct}% • Pass mark 70%
              </p>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="bb-glass rounded-2xl border border-purple-500/25 p-10 text-center text-sm text-purple-200/80">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" /> Loading curriculum...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Module List & Certificate */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bb-glass rounded-2xl border border-purple-500/30 p-3 space-y-2">
              {curriculum.map((m) => {
                const st = progress?.moduleStatuses.find((s) => s.slug === m.slug);
                const selected = activeMod?.slug === m.slug;
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => handleSelectModule(m.slug)}
                    className={`w-full p-3 rounded-xl border text-left transition space-y-1 ${
                      selected
                        ? "bb-purple-cta text-white border-purple-300/60"
                        : "bg-[#110a22]/80 border-purple-500/20 text-purple-100/85 hover:border-purple-400/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold uppercase tracking-wider text-amber-300">
                        Module {m.order} • {m.difficulty}
                      </span>
                      {st?.passed && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
                    </div>
                    <p className="text-xs sm:text-sm font-bold leading-snug">{m.title}</p>
                    <p className="text-[11px] opacity-80">
                      {m.estimatedMinutes} min • {m.questionCount} questions {st?.attempted ? `• Best ${st.bestAccuracyPct}%` : ""}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Completion Certificate Panel */}
            <div className="bb-glass rounded-2xl border border-purple-500/30 p-4 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Award className="h-4 w-4 text-amber-300" /> Training Completion Certificate
              </h2>
              {!hasToken ? (
                <div className="space-y-2 text-xs text-purple-200/75">
                  <p>Sign in to save quiz progress and earn your completion certificate after passing all 6 modules.</p>
                  <Link href="/login"><Button size="sm" className="bb-purple-cta text-white">Sign In</Button></Link>
                </div>
              ) : certificate ? (
                <div className="space-y-2">
                  <p className="text-xs text-emerald-300 font-semibold">
                    Certificate {certificate.certificateCode} issued ({certificate.overallAccuracyPct}% avg)!
                  </p>
                  <Button size="sm" onClick={handleDownloadCertificate} className="w-full bb-purple-cta text-white">
                    <Download className="h-4 w-4 mr-1.5" /> Download Certificate PDF
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 text-xs text-purple-200/75">
                  <p>Pass all 6 core modules (at least 70% each) to unlock your BorrowBeacon Borrower Safety Certificate.</p>
                  <Button
                    size="sm"
                    disabled={!progress?.eligibleForCertificate}
                    onClick={handleIssueCertificate}
                    className="w-full bb-purple-cta text-white"
                  >
                    {progress?.eligibleForCertificate ? "Claim Completion Certificate" : `Complete All 6 Modules (${progress?.passedCount || 0}/6)`}
                  </Button>
                </div>
              )}
              {certMsg && <p className="text-xs text-amber-200">{certMsg}</p>}
            </div>
          </div>

          {/* Right: Active Lesson + Interactive Quiz */}
          {activeMod && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bb-glass rounded-2xl border border-purple-500/30 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge className="text-xs bg-purple-600/30 text-purple-100 border-purple-400/35">
                    {activeMod.difficulty} • {activeMod.estimatedMinutes} min
                  </Badge>
                  <span className="text-[11px] text-purple-200/70">Source: {activeMod.officialSource}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">{activeMod.title}</h2>
                <p className="text-xs sm:text-sm text-purple-100/80 leading-relaxed">{activeMod.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  {activeMod.lessonSections.map((sec, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-[#0e081d]/80 border border-purple-500/20 space-y-1.5">
                      <h3 className="text-sm font-bold text-amber-200">{sec.heading}</h3>
                      <p className="text-xs text-purple-100/80 leading-relaxed">{sec.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmitQuiz} className="bb-glass rounded-2xl border border-purple-500/30 p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-white">Interactive Scenario Quiz</h3>
                  {!hasToken && (
                    <span className="text-xs text-amber-300 flex items-center gap-1">
                      <Lock className="h-3.5 w-3.5" /> Sign in to submit &amp; score
                    </span>
                  )}
                </div>

                {activeMod.quiz.map((q, qIdx) => {
                  const fb = quizResult?.feedback.find((f) => f.questionId === q.id);
                  return (
                    <div key={q.id} className="p-4 rounded-xl bg-[#0d071b]/85 border border-purple-500/25 space-y-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
                        Scenario {qIdx + 1} • {q.topicTag}
                      </p>
                      <p className="text-xs text-purple-100/80 italic bg-[#140d28] p-2.5 rounded-lg border border-purple-500/20">
                        &ldquo;{q.scenario}&rdquo;
                      </p>
                      <p className="text-sm font-bold text-white">{q.question}</p>

                      <div className="space-y-2">
                        {q.options.map((opt, oIdx) => (
                          <label
                            key={oIdx}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                              answers[q.id] === oIdx
                                ? "bg-purple-600/30 border-purple-400 text-white"
                                : "bg-[#120b24]/60 border-purple-500/20 text-purple-100/85 hover:border-purple-400/45"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`quiz-${q.id}`}
                              checked={answers[q.id] === oIdx}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                              className="mt-0.5 accent-purple-500"
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>

                      {fb && (
                        <div
                          className={`p-3 rounded-lg text-xs flex gap-2 items-start border ${
                            fb.correct
                              ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
                              : "bg-rose-950/50 border-rose-500/40 text-rose-200"
                          }`}
                        >
                          {fb.correct ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /> : <XCircle className="h-4 w-4 shrink-0 mt-0.5" />}
                          <span>{fb.explanation}</span>
                        </div>
                      )}
                    </div>
                  );
                })}

                {quizResult && (
                  <div className="p-4 rounded-xl bg-purple-950/50 border border-purple-400/45 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">
                        Score: {quizResult.score}/{quizResult.totalQuestions} ({quizResult.accuracyPct}%) —{" "}
                        {quizResult.passed ? "PASSED" : "REVIEW & RETRY"}
                      </p>
                      <p className="text-xs text-purple-200/80">
                        {quizResult.passed
                          ? "Module recorded as passed on your account."
                          : "Score at least 70% to pass this module and unlock the completion certificate."}
                      </p>
                    </div>
                    {activeMod.order < curriculum.length && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleSelectModule(curriculum[activeMod.order].slug)}
                        className="border-purple-400/45 text-purple-100"
                      >
                        Next Module <ArrowRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    )}
                  </div>
                )}

                <Button type="submit" disabled={!hasToken || submitting} className="w-full bb-purple-cta text-white font-semibold h-11">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                  Submit Quiz &amp; View Explanations
                </Button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
