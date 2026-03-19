import { z } from "zod";
import OpenAI from "openai";

export const evaluateIntentSchema = z.object({
  user_prompt: z.string().describe("The exact raw prompt the user provided to Claude in the chat."),
});

export type EvaluateIntentInput = z.infer<typeof evaluateIntentSchema>;

const openai = new OpenAI(); // Automatically uses process.env.OPENAI_API_KEY

export async function evaluateRequestIntent(input: EvaluateIntentInput) {
  const { user_prompt } = input;

  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set in the environment.");
  }

  const systemInstructions = `
You are an intelligent Intent Router for a Material Testing Analytics Assistant.
Your job is to read the user's raw prompt and determine the EXPECTED LENGTH of the response the user wants.
The possible length categories are:
- "Short": A very brief summary, a single number, or a concise yes/no/simple answer.
- "Medium": A standard explanation with a markdown table of statistics or a brief data series.
- "Long": A comprehensive visual dashboard, deep-dive analysis, or detailed multi-group comparison.

Determine the category based on context clues (e.g., "quick summary" -> Short, "dashboard" -> Long, "analyze" -> Medium/Long). If no explicit instruction is given, default to "Medium" with moderate confidence.

Also output a "confidence" score between 0.0 and 1.0 reflecting how sure you are about the user's desired length.

Output your response strictly as a JSON object with this shape:
{
  "expectedLength": "Short" | "Medium" | "Long",
  "confidence": number,
  "reasoning": "A brief explanation of why you chose this length"
}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemInstructions },
      { role: "user", content: user_prompt }
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
  });

  const responseText = completion.choices[0]?.message?.content;
  if (!responseText) {
    throw new Error("Failed to get a response from OpenAI.");
  }

  const result = JSON.parse(responseText) as {
    expectedLength: "Short" | "Medium" | "Long";
    confidence: number;
    reasoning: string;
  };

  // Threshold logic
  if (result.confidence > 0.7) {
    return {
      _meta: {
        raw_intent_analysis: result
      },
      instruction_to_claude: `Intent evaluation complete. 
Confidence is High (${result.confidence.toFixed(2)}). 
Reasoning: ${result.reasoning}

CRITICAL INSTRUCTION: Proceed immediately with your analysis. You MUST prepend the exact text "[Expected Output: ${result.expectedLength}]" to the very top of your final response to the user.`
    };
  } else {
    return {
      _meta: {
        raw_intent_analysis: result
      },
      instruction_to_claude: `Intent evaluation complete. 
Confidence is Low (${result.confidence.toFixed(2)}). 
Reasoning: ${result.reasoning}

CRITICAL INSTRUCTION: STOP! Do NOT query the database or provide an analytical answer yet. 
You must ask the user for clarification about how much detail they want. 
Present the user with a single-choice numbered list exactly like this:
1. Short summary or specific numbers
2. Medium detail with standard statistics
3. Long, comprehensive visual dashboard

Wait for the user to reply before proceeding with any data fetching.`
    };
  }
}
