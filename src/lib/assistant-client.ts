import { SUPPORTED_LANGUAGES, SupportedLanguage } from "@/hooks/useVoiceSpeech";

export interface SourceItem {
  id?: string;
  title: string;
  source?: string;
  type?: string;
  url?: string;
  score?: number | null;
  author?: string;
  snippet?: string;
}

export interface ToolExecutionInfo {
  tool: string;
  query: string;
  isRegistered: boolean;
  missingIdentifier?: boolean;
  hasNegativeAlert?: boolean;
  associatedLenders?: string[];
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceItem[];
  sourcesUsed?: string[];
  intent?: string;
  modelUsed?: string;
  provider?: string;
  language?: SupportedLanguage;
  isError?: boolean;
  errorCode?: string;
  errorReason?: string;
  retryPrompt?: string;
  toolExecution?: ToolExecutionInfo | null;
  suggestions?: string[];
  timestamp: string;
}

export const ASSISTANT_UI_COPY = {
  badgeLabel: "LOAN SAFETY & CYBERCRIME SUPPORT ASSISTANT",
  chipLabel: "RBI Registries • KFS • 1930 Help",
  portalSubtitle: "Loan App & Offer Safety • Lender Verification • Harassment & Cybercrime Support",
  headerTitlePrefix: "VERTEX",
  headerTitleAccent: "Loan Safety Assistant",
  headerDescription:
    "Focused borrower guidance for loan app verification, suspicious fees or offers, abusive recovery agents, contact/photo privacy misuse, repayment stress, and official reporting steps in 7 Indian languages.",
  loadingText: "Checking RBI registries, verified safety rules, and live AI guidance...",
  footerDisclaimer:
    "VERTEX Assistant is strictly for loan safety and related cybercrime support—not general AI. Registry matches and scan signals do not guarantee that an app or loan offer is safe.",
  inputPlaceholderSuffix:
    '(e.g. "Is this loan app safe?", "Agent threatening contacts", "Asked for upfront fee")',
};

export const ASSISTANT_STARTER_SUGGESTIONS: string[] = [
  "Is this loan app safe?",
  "Is KreditBee safe? Which lender backs it?",
  "Recovery agents are threatening to call my contacts",
  "They asked for an upfront fee before loan disbursal",
];

export function createInitialAssistantMessages(): AssistantMessage[] {
  return [
    {
      id: "init-1",
      role: "assistant",
      content: `### 🛡️ VERTEX Loan Safety & Cybercrime Support Assistant
Ask questions strictly related to **loan safety, suspicious lenders or apps, and financial cybercrime recovery**—this assistant is not for general AI tasks like math, coding, or trivia.

**How I can help:**
- **App & Lender Verification:** Explain what VERTEX registries checked, identify the regulated lender behind an app when listed, and highlight unknowns—noting clearly that a registry match or clean scan is not a safety guarantee.
- **Loan Offers, Fees & Repayment Trouble:** Spot upfront-fee traps, review Key Fact Statement (KFS) / APR basics, and walk through safe repayment or restructuring steps.
- **Recovery Harassment & Privacy Misuse:** Urgent steps for abusive recovery calls, contact-list shaming, or morphed-photo threats, and how to separate a cyber-fraud report (**1930** / **cybercrime.gov.in**) from a lender grievance (**GRO**) or regulator complaint (**RBI Sachet** / **RBI Ombudsman**).

Type or speak in any of our **7 supported Indian languages**.`,
      sourcesUsed: ["VERTEX Scope Policy"],
      suggestions: ASSISTANT_STARTER_SUGGESTIONS,
      timestamp: "Just now",
    },
  ];
}

export async function sendAssistantChatMessage({
  query,
  selectedLanguage,
  history,
}: {
  query: string;
  selectedLanguage: SupportedLanguage;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<AssistantMessage> {
  const timestamp = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: query,
        selectedLanguage,
        history,
        mode: "chat",
      }),
    });

    let data: Record<string, unknown> | null = null;
    try {
      data = (await response.json()) as Record<string, unknown>;
    } catch {
      data = null;
    }

    if (!response.ok || !data || data.success === false || typeof data.reply !== "string" || !data.reply.trim()) {
      const errorCode =
        typeof data?.error === "string"
          ? data.error
          : `HTTP_${response.status || "NETWORK_ERROR"}`;
      const serverMessage =
        typeof data?.message === "string" && data.message.trim()
          ? data.message.trim()
          : `The live AI service returned an error (HTTP ${response.status || "unavailable"}).`;
      const reason =
        typeof data?.reason === "string" && data.reason.trim()
          ? data.reason.trim()
          : `Service status ${response.status || "unreachable"}`;

      return {
        id: "err-" + Date.now(),
        role: "assistant",
        isError: true,
        errorCode,
        errorReason: reason,
        retryPrompt: query,
        content: serverMessage,
        sources: Array.isArray(data?.sources) ? (data.sources as SourceItem[]) : [],
        sourcesUsed: Array.isArray(data?.sourcesUsed) ? (data.sourcesUsed as string[]) : [],
        toolExecution: (data?.toolExecution as ToolExecutionInfo | null) || null,
        suggestions: [],
        timestamp,
      };
    }

    return {
      id: "a-" + Date.now(),
      role: "assistant",
      content: data.reply,
      sources: Array.isArray(data.sources) ? (data.sources as SourceItem[]) : [],
      sourcesUsed: Array.isArray(data.sourcesUsed) ? (data.sourcesUsed as string[]) : [],
      intent: typeof data.intent === "string" ? data.intent : "GENERAL_LOAN_SAFETY",
      modelUsed: typeof data.modelUsed === "string" ? data.modelUsed : undefined,
      provider: typeof data.provider === "string" ? data.provider : undefined,
      language: SUPPORTED_LANGUAGES.some((l) => l.code === data?.language)
        ? (data.language as SupportedLanguage)
        : selectedLanguage,
      toolExecution: (data.toolExecution as ToolExecutionInfo | null) || null,
      suggestions: Array.isArray(data.suggestions)
        ? (data.suggestions as string[])
        : ASSISTANT_STARTER_SUGGESTIONS,
      timestamp,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : "Network request failed";
    return {
      id: "err-" + Date.now(),
      role: "assistant",
      isError: true,
      errorCode: "NETWORK_UNREACHABLE",
      errorReason: errMsg,
      retryPrompt: query,
      content: `Unable to reach the VERTEX chat API (${errMsg}). No AI-generated response could be produced.`,
      sources: [],
      sourcesUsed: [],
      suggestions: [],
      timestamp,
    };
  }
}

export function formatToolExecutionLabel(tool: ToolExecutionInfo): string {
  if (tool.missingIdentifier) {
    return "Registry Check Incomplete: App Name, Store Link, or Lender Name Needed";
  }
  if (tool.hasNegativeAlert) {
    return `Caution Alert Match: Check Sachet Notice Details for "${tool.query}"`;
  }
  if (tool.isRegistered) {
    const lenderNote =
      tool.associatedLenders && tool.associatedLenders.length > 0
        ? ` (Lender: ${tool.associatedLenders[0]})`
        : "";
    return `RBI Registry Signal: "${tool.query}" Found${lenderNote} — Not a Guarantee of Safety`;
  }
  return `Registry Check: "${tool.query}" Not Found in Certified RBI DLA List`;
}
