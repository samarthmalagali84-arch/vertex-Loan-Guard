import { NextResponse } from "next/server";
import { z } from "zod";
import { Resend } from "resend";
import { siteConfig } from "@/data/config";

const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  subject: z.string().min(3, "Subject must be at least 3 characters"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = contactSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { name, email, subject, message } = parsed.data;
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
      // In development / local environment where RESEND_API_KEY is not yet populated,
      // simulate success and log to console
      console.log("[BorrowBeacon Contact Intake]", { name, email, subject, message });
      return NextResponse.json({
        success: true,
        message: "Message recorded locally (RESEND_API_KEY not configured).",
      });
    }

    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: `BorrowBeacon <onboarding@resend.dev>`,
      to: [siteConfig.email],
      replyTo: email,
      subject: `[BorrowBeacon Intake] ${subject} from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: data?.id });
  } catch (error: unknown) {
    console.error("Contact API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
