import { GoogleGenAI } from '@google/genai';
import { AnalysisInputs, AnalystJSON, AppMode, Decision, Confidence, AnalysisRecord } from '../types';
import { ANALYST_SYSTEM_PROMPT, JSON_RESPONSE_SCHEMA } from '../constants';

const createLiveAnalysis = async (inputs: AnalysisInputs): Promise<Omit<AnalysisRecord, 'id' | 'createdAt'>> => {
  if (!process.env.API_KEY) {
    throw new Error('API Key is missing. Please ensure it is configured in your environment.');
  }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  let combinedText = `
    --- Founder Call Notes & Memos ---
    ${inputs.notes}

    --- Public Web Snippets ---
    ${inputs.publicSnippets}
  `;

  for (const file of inputs.files) {
    if(file.status === 'success' && file.content) {
        combinedText += `
            --- Document: ${file.file.name} ---
            ${file.content}
        `;
    }
  }

  const userPrompt = `
    **Context:**
    - Company Sector: ${inputs.config.sector}
    - Company Stage: ${inputs.config.stage}
    - Geography: ${inputs.config.geography}
    - Apply India-specific context: ${inputs.config.indiaContext}
    - Scoring Weights: ${JSON.stringify(inputs.config.weights)}

    **Source Materials:**
    ${combinedText}

    **Task:**
    Based on all the provided context and source materials, perform a comprehensive analysis and generate the required narrative deal note and a single, complete JSON object according to the system prompt's instructions. Wrap the final JSON object in a markdown code block (\`\`\`json ... \`\`\`). Ensure every field in the JSON is populated, using "Missing" with a reason if necessary. Calculate the final score based on the provided weights.
  `;
  
  const startTime = new Date();
  const response = await ai.models.generateContent({
    model: inputs.config.model,
    contents: userPrompt,
    config: {
        systemInstruction: ANALYST_SYSTEM_PROMPT,
        temperature: inputs.config.temperature,
        responseMimeType: 'application/json',
        responseSchema: JSON_RESPONSE_SCHEMA,
    }
  });
  
  const rawText = response.text.trim();
  let jsonString = rawText;
  const jsonMatch = rawText.match(/```json\n([\s\S]*?)\n```/);
  if (jsonMatch) {
    jsonString = jsonMatch[1];
  }


  let resultJson;
  try {
      resultJson = JSON.parse(jsonString);
  } catch (e) {
      console.error("Failed to parse JSON from model response:", e, "Raw text:", rawText);
      const objectMatch = rawText.match(/\{[\s\S]*\}/);
      if (objectMatch) {
          try {
              resultJson = JSON.parse(objectMatch[0]);
          } catch (e2) {
               throw new Error("Model returned malformed JSON, and a fallback parse also failed.");
          }
      } else {
        throw new Error("Model did not return a valid JSON object.");
      }
  }
  
  const fileSources = inputs.files.map(f => f.file.name);
  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const webSources = groundingChunks
    .map((chunk: any) => chunk.web?.uri)
    .filter((uri: string | undefined): uri is string => !!uri);
  const uniqueWebSources = [...new Set(webSources)];

  const allSources = [...fileSources, 'User Notes', 'Public Snippets', ...uniqueWebSources].filter(Boolean);

  // Post-processing and validation
  let finalConfidence = resultJson.recommendation.confidence as Confidence;
  if (resultJson.risks.some((r: any) => r.severity === "High")) {
      if (finalConfidence === "High") {
          finalConfidence = "Medium";
      }
  }

  const dealNote = resultJson.dealNote;
  const score = resultJson.score;
  // Delete the extra properties from the main JSON object before saving
  delete resultJson.dealNote;
  delete resultJson.score;

  const completeJson: AnalystJSON = {
      ...resultJson,
      recommendation: {
          ...resultJson.recommendation,
          confidence: finalConfidence,
      },
      audit: {
          sources: [...fileSources, 'User Notes', 'Public Snippets'].filter(Boolean),
          timestamps: {
              started: startTime.toISOString(),
              completed: new Date().toISOString(),
          },
          tool_calls: [`model:${inputs.config.model}`, `temperature:${inputs.config.temperature}`],
      }
  };

  return {
    companyName: completeJson.company.name || 'Unknown Company',
    sector: inputs.config.sector,
    stage: inputs.config.stage,
    geography: inputs.config.geography,
    score: score,
    decision: resultJson.recommendation.decision,
    confidence: finalConfidence,
    inputs: {
        files: inputs.files.map(f => ({ name: f.file.name, type: f.file.type, size: f.file.size})),
        notes: inputs.notes,
        publicSnippets: inputs.publicSnippets,
        config: inputs.config
    },
    dealNote: dealNote,
    json: completeJson,
    sources: allSources,
    mode: 'Live',
    modelUsed: inputs.config.model,
  };
};

export const llmClient = {
  analyze: async (inputs: AnalysisInputs): Promise<Omit<AnalysisRecord, 'id' | 'createdAt'>> => {
      return createLiveAnalysis(inputs);
  },
};