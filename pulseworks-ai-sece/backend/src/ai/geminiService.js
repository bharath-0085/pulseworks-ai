import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

let client;

export const generateGeminiText = async (contents) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not configured.");
    }

    if (!client) {
        client = new GoogleGenAI({ apiKey });
    }

    const response = await client.models.generateContent({
        model: GEMINI_MODEL,
        contents,
    });

    if (typeof response.text !== "string" || !response.text.trim()) {
        throw new Error("Gemini returned an empty response.");
    }

    return response.text.trim();
};

export const analyzeContent = (content) => generateGeminiText(content);
