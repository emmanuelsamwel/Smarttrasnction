import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function parseSms(smsText: string) {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Extract financial transaction details from this SMS: "${smsText}". 
    Identify the service (M-Pesa, Airtel Money, Tigo Pesa, Halopesa, Mixby Yas, Bank, or Other), 
    the transaction type (sent, received, withdrawal, deposit, or payment), 
    the amount, the sender/recipient name, the new balance, and the transaction ID if available.
    For bank messages, identify the bank name if possible.
    Return the data in a structured format.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          type: { 
            type: Type.STRING, 
            enum: ["sent", "received", "withdrawal", "deposit", "payment"] 
          },
          service: { 
            type: Type.STRING, 
            enum: ["M-Pesa", "Airtel Money", "Tigo Pesa", "Halopesa", "Mixby Yas", "Bank", "Other"] 
          },
          senderRecipient: { type: Type.STRING },
          balance: { type: Type.NUMBER },
          transactionId: { type: Type.STRING },
          timestamp: { type: Type.STRING, description: "ISO 8601 timestamp if identifiable, otherwise current time" }
        },
        required: ["amount", "type", "service"]
      }
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    return null;
  }
}
