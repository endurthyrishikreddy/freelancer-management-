import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

/**
 * Single entry point for every AI call. Provider is chosen by env AI_PROVIDER
 * ("gemini" or "anthropic"). Keys are read here only, on the server.
 */

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

type Provider = "gemini" | "anthropic";

const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5";

function envValue(name: string): string {
  // Tolerate inline comments such as `AI_PROVIDER=gemini   # gemini or anthropic`.
  return (process.env[name] ?? "").split("#")[0].trim();
}

function getProvider(): Provider {
  return envValue("AI_PROVIDER").toLowerCase() === "anthropic"
    ? "anthropic"
    : "gemini";
}

let geminiClient: GoogleGenAI | null = null;
function gemini(): GoogleGenAI {
  const apiKey = envValue("GEMINI_API_KEY");
  if (!apiKey) throw new AiUnavailableError("GEMINI_API_KEY is not set");
  geminiClient ??= new GoogleGenAI({ apiKey });
  return geminiClient;
}

let anthropicClient: Anthropic | null = null;
function anthropic(): Anthropic {
  const apiKey = envValue("ANTHROPIC_API_KEY");
  if (!apiKey) throw new AiUnavailableError("ANTHROPIC_API_KEY is not set");
  anthropicClient ??= new Anthropic({ apiKey });
  return anthropicClient;
}

export function isAiConfigured(): boolean {
  return getProvider() === "anthropic"
    ? Boolean(envValue("ANTHROPIC_API_KEY"))
    : Boolean(envValue("GEMINI_API_KEY"));
}

/**
 * Speech to text. Claude does not take audio input, so transcription always uses
 * Gemini when a GEMINI_API_KEY is available, whatever AI_PROVIDER is.
 */
export async function transcribeAudio(
  audio: ArrayBuffer,
  mimeType: string,
): Promise<string> {
  const client = gemini();
  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              data: Buffer.from(audio).toString("base64"),
              mimeType: mimeType.split(";")[0],
            },
          },
          {
            text: "Transcribe this voice note word for word in the language spoken. Return only the transcript text, with no notes or labels. If nothing is said, return an empty string.",
          },
        ],
      },
    ],
  });

  return (response.text ?? "").trim();
}

async function generateJsonGemini<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const response = await gemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: user,
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(schema),
    },
  });
  return schema.parse(JSON.parse(response.text ?? ""));
}

async function generateJsonAnthropic<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const response = await anthropic().beta.messages.parse({
    model: ANTHROPIC_MODEL,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    // If a safety classifier declines, the API retries on a suitable model in the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  if (response.stop_reason === "refusal") {
    throw new AiUnavailableError("The AI model declined this request");
  }
  if (!response.parsed_output) {
    throw new Error("AI returned output that did not match the schema");
  }
  return response.parsed_output as T;
}

/**
 * Ask the configured provider for JSON matching `schema`. Retries once on invalid output.
 */
export async function generateJson<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const run =
    getProvider() === "anthropic" ? generateJsonAnthropic : generateJsonGemini;

  try {
    return await run(system, user, schema);
  } catch (error) {
    if (error instanceof AiUnavailableError) throw error;
    // One retry for malformed JSON or a transient provider error.
    return run(system, user, schema);
  }
}
