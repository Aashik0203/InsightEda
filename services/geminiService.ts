import { GoogleGenAI, Type } from "@google/genai";
import { EDAResult, AIAnalysis } from "../types";

// Note: In a production app, never expose API keys on the client. 
// This should be proxied through a backend.
// For this demo, we assume the environment variable is injected.
const API_KEY = process.env.API_KEY || ''; 

export const generateAIInsights = async (edaResult: EDAResult): Promise<AIAnalysis> => {
  if (!API_KEY) {
    throw new Error("Missing Gemini API Key in process.env");
  }

  const ai = new GoogleGenAI({ apiKey: API_KEY });

  // Prepare a condensed summary to avoid token limits
  const summaryForAI = {
    rowCount: edaResult.rowCount,
    columns: edaResult.columns.map(c => ({
      name: c.name,
      type: c.type,
      missingPct: c.missingPercentage.toFixed(2),
      uniqueCount: c.unique,
      mean: c.mean?.toFixed(2),
      outliers: c.outliers
    })),
    highCorrelations: edaResult.correlations.filter(c => Math.abs(c.value) > 0.7)
  };

  const prompt = `
    You are a Senior Data Scientist. Analyze the following dataset summary statistics (in JSON format) and provide a professional Executive Summary.
    
    Data Summary:
    ${JSON.stringify(summaryForAI)}

    Please provide:
    1. A brief "Executive Summary" paragraph describing the dataset structure and main characteristics.
    2. A list of "Key Recommendations" for data cleaning or further analysis (e.g., handling missing values, potential biases, outlier investigation).
    3. A "Data Quality" assessment statement.

    Return the response as a JSON object with keys: "summary", "recommendations" (array of strings), and "dataQuality".
  `;

  try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    summary: { type: Type.STRING },
                    recommendations: { 
                        type: Type.ARRAY,
                        items: { type: Type.STRING }
                    },
                    dataQuality: { type: Type.STRING }
                }
            }
        }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    
    return JSON.parse(text) as AIAnalysis;

  } catch (error) {
    console.error("Gemini API Error:", error);
    // Fallback if API fails
    return {
      summary: "Could not generate AI insights at this time. Please check your API key or try again.",
      recommendations: ["Manually review the missing value statistics.", "Check correlation matrix for multicollinearity."],
      dataQuality: "Assessment unavailable."
    };
  }
};
