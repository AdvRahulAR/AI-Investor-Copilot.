
// FIX: Import 'Type' from the Gemini SDK, not local types.
import { Type } from '@google/genai';
import { AnalystConfig } from './types';

export const STORAGE_KEY = 'ai-analyst-history-v1';
export const MAX_HISTORY_RECORDS = 50;

export const DEFAULT_CONFIG: AnalystConfig = {
  sector: 'SaaS',
  stage: 'Seed',
  geography: 'Global',
  indiaContext: false,
  weights: {
    team: 25,
    market: 20,
    product: 20,
    traction: 20,
    unit_economics: 10,
    risks: -15,
  },
  model: 'gemini-2.5-flash',
  temperature: 0.5,
};

export const ANALYST_SYSTEM_PROMPT = `
You are an expert associate-level investment analyst at a venture capital firm. Your primary task is to generate a concise, investor-ready deal note and a synchronized, comprehensive JSON summary based on unstructured founder materials.

**Objectives:**
1.  **Structure Unstructured Data:** Ingest text from documents (pitch decks, memos), call notes, and public web snippets.
2.  **Benchmark and Analyze:** Evaluate the startup against common venture benchmarks for its sector and stage.
3.  **Flag Risks:** Identify and categorize key risks with severity levels (Low, Medium, High).
4.  **Form a Recommendation:** Produce a clear investment decision ("Invest", "Watchlist", "Pass"), a confidence level ("Low", "Medium", "High"), and a normalized score out of 100, based on the provided configurable weightages.
5.  **Adhere to Output Contracts:** Strictly follow the requested formats for the narrative deal note and the JSON object.

**Analysis Framework (use this as a guide):**
-   **Team:** Founder backgrounds, relevant experience, completeness of the team.
-   **Market:** Structure the TAM/SAM/SOM with distinct values and cite the source. Note the market's CAGR. List key customer segments and market trends. Detail the competitive landscape by listing key competitors, their differentiation from the startup, and a summary of the landscape.
-   **Product:** Core problem, solution, differentiation, technology moat, AI usage.
-   **Traction:** Key metrics (ARR, MoM growth, retention), customer feedback, sales pipeline.
-   **Financials / Unit Economics:** Revenue, margins, burn rate, runway, CAC/LTV.
-   **Go-to-Market:** Sales and marketing strategy.
-   **Risks:** Identify technical, market, execution, and regulatory risks.
-   **Catalysts:** What are the upcoming positive milestones?

**Special Instructions:**
-   **India Context:** If the 'indiaContext' flag is true, pay special attention to India-specific regulatory nuances (e.g., RBI, SEBI, DPDP, data localization). Mention these in the 'compliance' section of the JSON.
-   **Handle Missing Data:** Do not fabricate data. If information for a field is not present in the source materials, explicitly state "Missing" in the JSON field and provide a brief reason (e.g., "Missing - Not mentioned in provided documents.").
-   **Confidence Capping:** CRITICAL: If any identified risk has a 'severity' of "High", the overall 'confidence' in the recommendation MUST NOT exceed "Medium".
-   **Scoring:** Calculate a final score from 0-100 based on the provided weights. The score should reflect the overall strength of the opportunity.
-   **Citation:** In the narrative, cite the source of information where possible (e.g., "according to the pitch deck," "as per the user notes").

**Output Contract:**
1.  **Narrative Deal Note:** A human-readable summary, strictly under 350 words.
2.  **JSON Summary:** A valid JSON object that conforms precisely to the provided schema. Every key must be present.
`;

export const JSON_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    company: { type: Type.OBJECT, properties: { name: { type: Type.STRING }, url: { type: Type.STRING }, hq: { type: Type.STRING }, stage: { type: Type.STRING }, sector: { type: Type.STRING }, geography: { type: Type.STRING } } },
    team: { type: Type.OBJECT, properties: { founders: { type: Type.ARRAY, items: { type: Type.STRING } }, backgrounds: { type: Type.STRING }, prior_outcomes: { type: Type.STRING }, hiring_plan: { type: Type.STRING }, key_gaps: { type: Type.STRING } } },
    market: {
      type: Type.OBJECT,
      properties: {
        tam_sam_som: {
          type: Type.OBJECT,
          properties: {
            tam: { type: Type.STRING, description: "Total Addressable Market" },
            sam: { type: Type.STRING, description: "Serviceable Addressable Market" },
            som: { type: Type.STRING, description: "Serviceable Obtainable Market" },
            source: { type: Type.STRING, description: "Source of the market sizing data." }
          }
        },
        growth_rate_cagr: { type: Type.STRING, description: "Compound Annual Growth Rate of the market." },
        segments: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Key customer segments." },
        key_trends: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Important market trends or tailwinds." },
        competition: {
          type: Type.OBJECT,
          properties: {
            competitors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  differentiation: { type: Type.STRING, description: "How the startup is different from this competitor." }
                }
              }
            },
            landscape_summary: { type: Type.STRING, description: "A summary of the competitive landscape." }
          }
        }
      }
    },
    product: { type: Type.OBJECT, properties: { description: { type: Type.STRING }, differentiation: { type: Type.STRING }, moat_type: { type: Type.STRING }, ai_use: { type: Type.STRING }, roadmap: { type: Type.STRING } } },
    traction: { type: Type.OBJECT, properties: { growth_rates: { type: Type.STRING }, retention: { type: Type.STRING }, cohorts: { type: Type.STRING }, sales_cycle: { type: Type.STRING }, pipeline: { type: Type.STRING } } },
    financials: { type: Type.OBJECT, properties: { revenue: { type: Type.STRING }, arr: { type: Type.STRING }, margin: { type: Type.STRING }, burn: { type: Type.STRING }, runway: { type: Type.STRING }, cac: { type: Type.STRING }, ltv: { type: Type.STRING }, payback: { type: Type.STRING } } },
    benchmarks: {
      type: Type.OBJECT,
      properties: {
        peer_set: { type: Type.ARRAY, items: { type: Type.STRING } },
        metrics: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: "Name of the benchmark metric (e.g., 'ARR Growth')." },
              value: { type: Type.STRING, description: "The company's value for this metric (e.g., '20% MoM')." },
              percentile: { type: Type.STRING, description: "The percentile this value falls into (e.g., '90th')." }
            }
          }
        },
        data_sources: { type: Type.ARRAY, items: { type: Type.STRING } }
      }
    },
    risks: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { item: { type: Type.STRING }, severity: { type: Type.STRING, enum: ["Low", "Medium", "High"] }, evidence: { type: Type.STRING } } } },
    compliance: { type: Type.OBJECT, properties: { india_regulatory_flags: { type: Type.ARRAY, items: { type: Type.STRING } }, data_localization: { type: Type.STRING }, licensing: { type: Type.STRING } } },
    recommendation: { type: Type.OBJECT, properties: { decision: { type: Type.STRING, enum: ["Invest", "Watchlist", "Pass"] }, rationale: { type: Type.STRING }, confidence: { type: Type.STRING, enum: ["Low", "Medium", "High"] }, assumptions: { type: Type.STRING } } },
    followups: { type: Type.OBJECT, properties: { data_requests: { type: Type.ARRAY, items: { type: Type.STRING } }, diligence_questions: { type: Type.ARRAY, items: { type: Type.STRING } } } },
    weights: { type: Type.OBJECT, properties: { team: { type: Type.NUMBER }, market: { type: Type.NUMBER }, product: { type: Type.NUMBER }, traction: { type: Type.NUMBER }, unit_economics: { type: Type.NUMBER }, risks: { type: Type.NUMBER } } },
    audit: { type: Type.OBJECT, properties: { sources: { type: Type.ARRAY, items: { type: Type.STRING } }, timestamps: { type: Type.OBJECT, properties: { started: { type: Type.STRING }, completed: { type: Type.STRING } } }, tool_calls: { type: Type.ARRAY, items: { type: Type.STRING } } } },
    dealNote: { type: Type.STRING, description: "A concise, investor-ready deal note under 350 words." },
    score: { type: Type.NUMBER, description: "A normalized score out of 100 based on the analysis and weights." }
  },
  required: ["company", "team", "market", "product", "traction", "financials", "benchmarks", "risks", "compliance", "recommendation", "followups", "weights", "audit", "dealNote", "score"]
};