# VERTEX — Knowledge Base & AI Assistant RAG Forensic Audit

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX AI Architecture & Security Review Team  
**Scope:** Forensic verification of `knowledge_base/` indexing, vector retrieval, embedding models, and chatbot integration.  
**Deliverable File:** [reports/knowledge_base_rag_audit.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/knowledge_base_rag_audit.md)  

---

## 1. Executive Verdict: RAG Status

> [!IMPORTANT]
> **VERDICT: RAG RETRIEVAL IS NOT IMPLEMENTED AT RUNTIME.**  
> Documents in `knowledge_base/` exist as unindexed static reference files. The live chatbot (`/api/chat` and `/api/chat/message`) does not query embeddings or vector databases.

Our source-level inspection of `backend/routes/chatRoutes.js`, `backend/server.js`, and `ml_engine/` reveals that:
- **Zero Vector Databases or Indexes:** There is no ChromaDB, Pinecone, FAISS, Weaviate, SQLite VSS, or Qdrant index in the repository.
- **Zero Embedding Generation:** There are no calls to OpenAI `text-embedding-3`, HuggingFace `sentence-transformers`, or Google embedding models.
- **Direct System Prompt Injection:** The AI Assistant operates by invoking external LLM APIs (Google Gemini `gemini-3.8-flash` or Groq `llama-3.3-70b-versatile`) with a hardcoded static system prompt (~15 lines of instructions in `chatRoutes.js`).
- **Domain Intelligence Fallback:** When LLM API keys are absent or fail, the assistant executes a deterministic regex keyword matcher (`formatChatReport` and local domain rules).

---

## 2. Inventory of Knowledge Base Documents

The following documents exist in `knowledge_base/` on disk:

| Document Path | Size | SHA-256 | Intended Domain | Current Runtime Role |
| :--- | :--- | :--- | :--- | :--- |
| `knowledge_base/lender_policies/rbi_digital_lending_directions_2022.md` | 0.86 KB | `13b3d584...` | RBI Sept 2022 Directions | **REFERENCE_ONLY** |
| `knowledge_base/consumer_protection/recovery_harassment_guidelines.md` | 0.46 KB | `3e6e469b...` | Fair Practices Code | **REFERENCE_ONLY** |
| `knowledge_base/rbi/rbi_sachet_alerts.json` | 2.37 KB | `03906cf6...` | Unregulated Entity Alerts | **REFERENCE_ONLY** |
| `knowledge_base/rbi/rbi_regulated_lenders.json` | 12.63 KB | `7ff7be2a...` | Regulated Lenders List | Seeded to SQLite at startup |
| `knowledge_base/cybercrime/indian_cyber_scam.csv` | 1.31 MB | `41402274...` | Cybercrime Call Dialogues | Used to train Model D |
| `knowledge_base/cybercrime/caller_threat_intelligence.csv` | 2.52 KB | `d0f86a45...` | Dialer Hashes | **REFERENCE_ONLY** |

---

## 3. Code Evidence: Chat Assistant Implementation Trace

Inspecting `backend/routes/chatRoutes.js` (lines 134–225):

```javascript
// Attempt Gemini AI if configured
const geminiKey = process.env.GEMINI_API_KEY;
if (geminiKey) {
    const { GoogleGenAI } = require('@google/genai');
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const systemPrompt = `You are VERTEX AI Assistant, a senior digital lending safety, cybersecurity...`;
    
    // Direct content generation without document retrieval context:
    const geminiPromise = ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `${systemPrompt}\n\nUser Question: ${userPrompt}`
    });
    ...
}
```

Notice:
1. `${systemPrompt}\n\nUser Question: ${userPrompt}` does **not** include retrieved document chunks (`context`).
2. There is no chunking, document parsing, or reranking step.
3. The chatbot replies with general LLM knowledge + system prompt guidelines.

---

## 4. Remediation Plan to Enable True RAG

To implement production-grade Retrieval-Augmented Generation for VERTEX:
1. **Document Chunking:** Parse `knowledge_base/lender_policies/` and official RBI Circulars into 500-token chunks with 50-token overlap.
2. **Local Embedding Store:** Integrate SQLite VSS or a lightweight LanceDB store locally (`data/knowledge_vectors.lance`).
3. **Retrieval Pipeline:** On user query, retrieve top-3 relevant regulatory clauses, append them as `Context: [...]`, and require the LLM to output formal citation links (`source_url`, `clause_number`).
