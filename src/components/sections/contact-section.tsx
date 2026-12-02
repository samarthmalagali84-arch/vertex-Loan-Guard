"use client";

import React, { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { siteConfig } from "@/data/config";
import { Mail, Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  subject: z.string().min(3, "Subject must be at least 3 characters"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

type ContactFormInputs = z.infer<typeof contactSchema>;

export function ContactSection() {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const [formData, setFormData] = useState<ContactFormInputs>({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  const [errors, setErrors] = useState<Partial<Record<keyof ContactFormInputs, string>>>({});

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (errors[e.target.name as keyof ContactFormInputs]) {
      setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = contactSchema.safeParse(formData);

    if (!result.success) {
      const fieldErrors: Partial<Record<keyof ContactFormInputs, string>> = {};
      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof ContactFormInputs;
        fieldErrors[field] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setStatus("loading");
    setErrorMessage("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to send message");
      }

      setStatus("success");
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch (err: unknown) {
      setStatus("error");
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    }
  };

  return (
    <section id="contact" className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex flex-col items-center text-center mb-16">
        <Badge variant="brand" className="mb-3 px-3 py-1 font-mono text-xs">
          <Mail className="h-3 w-3 mr-1" />
          Grievance & Outreach
        </Badge>

        <h2
          className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Contact VERTEX Security & Defense
        </h2>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed font-sans">
          Report rogue lending harassment, submit APK forensic telemetry, or initiate a verified lender inquiry.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Info Column */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6 border-border/80 bg-card/60 backdrop-blur-md">
            <h3 className="font-heading text-xl font-bold text-foreground mb-4">
              Direct Contact Channels
            </h3>

            <div className="space-y-4 text-sm">
              <div>
                <p className="text-xs uppercase font-mono text-muted-foreground">Primary Intelligence Desk</p>
                <a
                  href={`mailto:${siteConfig.email}`}
                  className="font-semibold text-brand hover:underline"
                >
                  {siteConfig.email}
                </a>
              </div>

              <div>
                <p className="text-xs uppercase font-mono text-muted-foreground">National Cybercrime Helpline</p>
                <p className="font-mono text-foreground font-bold">1930 (Toll-Free, 24x7 India)</p>
              </div>

              <div>
                <p className="text-xs uppercase font-mono text-muted-foreground">National Cybercrime Portal</p>
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:text-foreground underline underline-offset-4"
                >
                  cybercrime.gov.in
                </a>
              </div>
            </div>

            <div className="mt-6 p-4 rounded-xl border border-brand/30 bg-brand/5 text-xs text-brand/90 leading-relaxed">
              <span className="font-semibold block mb-1">Confidentiality Guarantee:</span>
              All submissions are encrypted in transit. We do not sell borrower identities or share contact lists with predatory recovery agents.
            </div>
          </Card>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7">
          <Card className="p-6 sm:p-8 border-border/80 bg-card/60 backdrop-blur-md">
            {status === "success" ? (
              <div className="py-12 flex flex-col items-center text-center space-y-4">
                <div className="h-14 w-14 rounded-full bg-brand/20 border border-brand/50 flex items-center justify-center text-brand">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h4 className="font-heading text-2xl font-bold text-foreground">
                  Message Dispatched Successfully
                </h4>
                <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
                  Thank you for reaching out. The VERTEX response team will review your report or query promptly.
                </p>
                <Button
                  variant="outline"
                  onClick={() => setStatus("idle")}
                  className="mt-4 rounded-xl"
                >
                  Send Another Inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {status === "error" && (
                  <div className="p-3.5 rounded-xl border border-destructive/50 bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Full Name *
                    </label>
                    <Input
                      name="name"
                      placeholder="Jane Doe"
                      value={formData.name}
                      onChange={handleChange}
                      disabled={status === "loading"}
                      className={errors.name ? "border-destructive" : ""}
                    />
                    {errors.name && (
                      <p className="text-[11px] text-destructive">{errors.name}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Email Address *
                    </label>
                    <Input
                      name="email"
                      type="email"
                      placeholder="jane@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      disabled={status === "loading"}
                      className={errors.email ? "border-destructive" : ""}
                    />
                    {errors.email && (
                      <p className="text-[11px] text-destructive">{errors.email}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Subject / Loan App Name *
                  </label>
                  <Input
                    name="subject"
                    placeholder="e.g. Rogue App Threat Telemetry / Grievance"
                    value={formData.subject}
                    onChange={handleChange}
                    disabled={status === "loading"}
                    className={errors.subject ? "border-destructive" : ""}
                  />
                  {errors.subject && (
                    <p className="text-[11px] text-destructive">{errors.subject}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Message / Incident Narrative *
                  </label>
                  <Textarea
                    name="message"
                    rows={4}
                    placeholder="Provide details regarding the suspicious digital lending application or your inquiry..."
                    value={formData.message}
                    onChange={handleChange}
                    disabled={status === "loading"}
                    className={errors.message ? "border-destructive" : ""}
                  />
                  {errors.message && (
                    <p className="text-[11px] text-destructive">{errors.message}</p>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="brand"
                  size="lg"
                  disabled={status === "loading"}
                  className="w-full gap-2 rounded-xl font-semibold shadow-md shadow-brand/20 mt-2"
                >
                  {status === "loading" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Transmitting Telemetry...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Submit Inquiry</span>
                    </>
                  )}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </section>
  );
}
