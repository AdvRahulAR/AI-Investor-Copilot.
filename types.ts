
export type Decision = "Invest" | "Watchlist" | "Pass";
export type Confidence = "Low" | "Medium" | "High";
export type RiskSeverity = "Low" | "Medium" | "High";
export type AppMode = "Mock" | "Live";

export interface AnalystConfig {
  sector: string;
  stage: string;
  geography: string;
  indiaContext: boolean;
  weights: {
    team: number;
    market: number;
    product: number;
    traction: number;
    unit_economics: number;
    risks: number;
  };
  model: string;
  temperature: number;
}

export interface AnalystJSON {
  company: { name: string; url: string; hq: string; stage: string; sector: string; geography: string };
  team: { founders: string[]; backgrounds: string; prior_outcomes: string; hiring_plan: string; key_gaps: string };
  market: {
    tam_sam_som: { tam: string; sam: string; som: string; source: string; };
    growth_rate_cagr: string;
    segments: string[];
    key_trends: string[];
    competition: {
      competitors: { name: string; differentiation: string; }[];
      landscape_summary: string;
    };
  };
  product: { description: string; differentiation: string; moat_type: string; ai_use: string; roadmap: string };
  traction: { growth_rates: string; retention: string; cohorts: string; sales_cycle: string; pipeline: string };
  financials: { revenue: string; arr: string; margin: string; burn: string; runway: string; cac: string; ltv: string; payback: string };
  benchmarks: { peer_set: string[]; metrics: { name: string; value: string; percentile: string }[]; data_sources: string[] };
  risks: { item: string; severity: RiskSeverity; evidence: string }[];
  compliance: { india_regulatory_flags: string[]; data_localization: string; licensing: string };
  recommendation: { decision: Decision; rationale: string; confidence: Confidence; assumptions: string };
  followups: { data_requests: string[]; diligence_questions: string[] };
  weights: AnalystConfig["weights"];
  audit: { sources: string[]; timestamps: { started: string; completed: string }; tool_calls: string[] };
}

export interface UploadedFile {
    file: File;
    status: 'pending' | 'parsing' | 'success' | 'error';
    content?: string;
}

export interface AnalysisInputs {
    files: UploadedFile[];
    notes: string;
    publicSnippets: string;
    config: AnalystConfig;
}

export interface AnalysisRecord {
  id: string;
  createdAt: string;
  companyName: string;
  sector: string;
  stage: string;
  geography: string;
  score: number;
  decision: Decision;
  confidence: Confidence;
  inputs: {
    files: { name: string; type: string; size: number }[];
    notes: string;
    publicSnippets: string;
    config: AnalystConfig;
  };
  dealNote: string;
  json: AnalystJSON;
  sources: string[];
  mode: AppMode;
  modelUsed: string;
}