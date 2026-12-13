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

export interface ChatSessionItem {
  id: string;
  title: string;
  updatedAt: string;
  messages: AssistantMessage[];
}

export const ASSISTANT_UI_COPY = {
  badgeLabel: "BB-AI • LOAN SAFETY & CYBERCRIME ASSISTANT",
  chipLabel: "RBI Directories • KFS • 1930 Support",
  portalSubtitle: "Loan App & Offer Safety • Lender Verification • Harassment & Cybercrime Support",
  headerTitlePrefix: "BB-AI",
  headerTitleAccent: "Assistant",
  welcomeHeading: "Hello! I'm your BorrowBeacon AI assistant.",
  welcomeDescription:
    "Ask me anything about loan safety, suspicious apps, digital lending, financial scams and borrowing decisions.",
  loadingText: "Checking verified lender directories and safety guidance...",
  footerDisclaimer:
    "BB-AI helps exclusively with loan safety and financial cybercrime support—not general AI. Registry signals do not guarantee that a loan offer or app is safe.",
  inputPlaceholderSuffix:
    'Ask about a loan app, fee demand, recovery call, or reporting steps...',
};

export const ASSISTANT_STARTER_SUGGESTIONS: string[] = [
  "Is this loan app safe?",
  "Is KreditBee safe? Which lender backs it?",
  "Recovery agents are threatening to call my contacts",
  "They asked for an upfront fee before loan disbursal",
];

function cleanBrandText(text: string): string {
  return text.replace(/\bVERTEX\b/g, "BorrowBeacon");
}

export function normalizeSourceLabel(label: string): string {
  if (label === "VERTEX Scope Policy") return "BorrowBeacon Scope Policy";
  if (label === "VERTEX Database") return "BorrowBeacon Registry";
  if (label === "VERTEX Knowledge Documents") return "RBI & Safety Guides";
  if (label === "VERTEX AI Guidance") return "BB-AI Guidance";
  return cleanBrandText(label);
}

export function createInitialAssistantMessages(): AssistantMessage[] {
  return [
    {
      id: "init-1",
      role: "assistant",
      content: `${ASSISTANT_UI_COPY.welcomeHeading}\n\n${ASSISTANT_UI_COPY.welcomeDescription}\n\n• **App & Lender Checks:** See what directories were checked, backing NBFC/bank details where listed, and clear unknowns without false guarantees.\n• **Fees, Offers & Repayment:** Spot advance-fee traps, inspect Key Fact Statement (KFS) costs, and plan safer repayment steps.\n• **Harassment & Cyber-Fraud Action:** Urgent guidance for late-night calls, contact shaming, photo blackmail, and 1930 / RBI reporting.`,
      sourcesUsed: ["BorrowBeacon Scope Policy"],
      suggestions: ASSISTANT_STARTER_SUGGESTIONS,
      timestamp: "Just now",
    },
  ];
}

export async function sendAssistantChatMessage({
  query,
  selectedLanguage,
  history,
  friendlyTalk = false,
}: {
  query: string;
  selectedLanguage: SupportedLanguage;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  friendlyTalk?: boolean;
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
        mode: friendlyTalk ? "friendly_talk" : "chat",
        friendlyTalk: Boolean(friendlyTalk),
      }),
    });

    let data: Record<string, unknown> | null = null;
    try {
      data = (await response.json()) as Record<string, unknown>;
    } catch {
      data = null;
    }

    if (
      !response.ok ||
      !data ||
      data.success === false ||
      typeof data.reply !== "string" ||
      !data.reply.trim()
    ) {
      const errorCode =
        typeof data?.error === "string"
          ? data.error
          : `HTTP_${response.status || "UNAVAILABLE"}`;
      const serverMessage =
        typeof data?.message === "string" && data.message.trim()
          ? cleanBrandText(data.message.trim())
          : `The live AI assistant could not answer right now (status ${response.status || "unavailable"}).`;
      const reason =
        typeof data?.reason === "string" && data.reason.trim()
          ? cleanBrandText(data.reason.trim())
          : `Provider returned status ${response.status || "unreachable"}`;

      return {
        id: "err-" + Date.now(),
        role: "assistant",
        isError: true,
        errorCode,
        errorReason: reason,
        retryPrompt: query,
        content: serverMessage,
        sources: Array.isArray(data?.sources) ? (data.sources as SourceItem[]) : [],
        sourcesUsed: Array.isArray(data?.sourcesUsed)
          ? (data.sourcesUsed as string[]).map(normalizeSourceLabel)
          : [],
        toolExecution: (data?.toolExecution as ToolExecutionInfo | null) || null,
        suggestions: [],
        timestamp,
      };
    }

    return {
      id: "a-" + Date.now(),
      role: "assistant",
      content: cleanBrandText(data.reply),
      sources: Array.isArray(data.sources)
        ? (data.sources as SourceItem[]).map((s) => ({
            ...s,
            title: cleanBrandText(s.title),
            type: s.type ? normalizeSourceLabel(s.type) : s.type,
            snippet: s.snippet ? cleanBrandText(s.snippet) : s.snippet,
          }))
        : [],
      sourcesUsed: Array.isArray(data.sourcesUsed)
        ? (data.sourcesUsed as string[]).map(normalizeSourceLabel)
        : [],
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
      content: `Unable to reach the BorrowBeacon chat service right now (${errMsg}). No generated answer could be returned.`,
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
