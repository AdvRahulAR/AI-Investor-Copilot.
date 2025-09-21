# Product Analysis: AI Investor Copilot

## 1. Product Overview

The AI Investor Copilot is a browser-based, privacy-first intelligent assistant designed to supercharge the deal flow analysis process for venture capital investors. It transforms unstructured founder materials (pitch decks, memos, notes) into a standardized, comprehensive, and actionable investment memo. Its standout feature is a live, voice-interactive session that allows analysts to verbally query the generated analysis for deeper, conversational diligence.

## 2. The Core Problem

Venture capital analysts and associates are inundated with a high volume of inbound deals, each presented with unique, unstructured data. The process of manually:
- **Reading and Synthesizing:** Consuming dozens of pages of pitch decks, memos, and email chains.
- **Structuring Data:** Manually extracting key metrics and qualitative information into a standardized format or firm CRM.
- **Benchmarking:** Comparing a startup's data against industry and stage-specific benchmarks.
- **Initial Report Generation:** Writing a preliminary deal note or summary for internal review.

...is incredibly time-consuming, repetitive, and prone to human bias. This manual grind limits the number of deals an analyst can thoroughly review and detracts from higher-value tasks like strategic thinking, networking, and deep diligence.

## 3. The Solution: Key Features

The AI Investor Copilot tackles this problem through a seamless, end-to-end workflow:

#### **a. Multi-Format Data Ingestion & Parsing**
- **File Uploads:** Natively parses common founder documents including `.pdf`, `.docx`, `.pptx`, and `.txt`.
- **Text Inputs:** Dedicated text areas for pasting call notes, email transcripts, and public web snippets.

#### **b. AI-Powered Analysis Engine**
- **Core Technology:** Leverages the Google Gemini 2.5 Flash model for fast and high-quality analysis.
- **Structured Output:** Employs a sophisticated system prompt and a rigid JSON schema to ensure the AI returns consistent, well-structured data covering every key aspect of a startup (Team, Market, Product, Traction, Financials, Risks, etc.).

#### **c. Customizable Evaluation Framework**
- **Dynamic Weighting:** Allows analysts to adjust the scoring weight of different evaluation criteria (e.g., placing more emphasis on 'Team' for a pre-seed company).
- **Context-Aware Analysis:** Configuration options for Sector, Stage, Geography, and India-specific nuances tailor the AI's focus.

#### **d. Insightful & Actionable Outputs**
- **Narrative Deal Note:** Generates a concise, investor-ready summary (~350 words) perfect for internal circulation.
- **At-a-Glance Scorecard:** A visual summary providing a normalized score (0-100), a clear investment recommendation (`Invest`, `Watchlist`, `Pass`), and a confidence level.
- **Data Visualization:** A radar chart visually represents the user-defined weights, making the scoring logic transparent.
- **Automated Risk Assessment:** Identifies and categorizes key risks with severity levels (`Low`, `Medium`, `High`).

#### **e. "Go Live" - Interactive Voice Diligence**
- **Conversational Q&A:** The most innovative feature. After an analysis is generated, the user can start a live, voice-based session.
- **Context-Aware AI:** The session is pre-loaded with the context of the deal note, allowing the analyst to ask deep, follow-up questions like "Can you elaborate on the competitive risks?" or "Brainstorm some potential go-to-market strategies based on the product description."
- **Real-time Audio & Visuals:** Features low-latency, two-way audio streaming with an immersive Three.js visualization that reacts to the user's and the AI's voices.

#### **f. Privacy & Portability**
- **Local-First Architecture:** All data parsing, storage, and analysis history is handled exclusively in the user's browser via `localStorage`. No sensitive founder data is ever sent to a third-party server.
- **Export/Import:** Full history can be exported as a single JSON file for backup and imported into another browser, ensuring data portability.
- **Professional PDF Reports:** Generates a polished, multi-page PDF summary of the analysis, suitable for sharing.

## 4. Technology Stack

- **Frontend:** React 19, TypeScript, TailwindCSS
- **AI/LLM:** Google Gemini API (`@google/genai`)
  - **Analysis:** `gemini-2.5-flash`
  - **Live Session:** `gemini-2.5-flash-preview-native-audio-dialog`
- **Client-Side File Parsing:** `pdf.js`, `mammoth.js`, `@i-cell/read-pptx-file`
- **3D Graphics (Live):** Three.js
- **Data Storage:** Browser `localStorage`
- **Environment:** Modern browser with support for Web Audio API, running via CDN-based dependencies and an `importmap`.

## 5. Target Audience

- **Primary:** Associates and Analysts at Venture Capital firms.
- **Secondary:** Principals, Partners, Angel Investors, and members of investment syndicates.

## 6. Unique Selling Propositions (USPs)

1.  **Privacy by Design:** The local-first approach is a critical trust factor for investors handling highly confidential startup data.
2.  **From Static Report to Live Dialogue:** The "Go Live" feature fundamentally changes how analysts can interact with data, moving from passive reading to active, conversational diligence.
3.  **Customizable & Transparent Scoring:** The weighted analysis framework allows the tool to adapt to any fund's specific investment thesis, rather than imposing a black-box scoring model.
4.  **End-to-End Workflow:** The only tool needed to go from a raw pitch deck to a full investment memo and an interactive Q&A session.

## 7. Potential Future Roadmap

- **CRM Integration:** Two-way sync with popular VC CRMs like Affinity, Salesforce, and Attio to pull company data and push back generated notes.
- **Automated Data Enrichment:** Integrate with APIs like Crunchbase, PitchBook, or Clearbit to automatically pull firmographic data, funding history, and team information.
- **Advanced Benchmarking:** Anonymously aggregate key metrics (e.g., ARR growth, burn multiples) to provide users with percentile-based benchmarks for the companies they analyze.
- **Team Collaboration:** Introduce a cloud-based version for teams to share analysis history, create firm-wide templates, and collaborate on deal notes.
- **Financial Model Analysis:** Add functionality to ingest and analyze financial models from Excel/Google Sheets, flagging inconsistencies or key assumptions.
