import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { NOTE_TYPE_TAGS, type DistillMode, type NoteTypeTag } from "@/lib/types";
import {
  getTextAIProvider,
  getTextAIProviderConfigIssue,
  getTextAIProviderLabel,
  getTranscriptionProvider,
  getTranscriptionProviderConfigIssue,
  getTranscriptionProviderLabel,
  getTranscriptionUnavailableMessage,
  providerSupportsTranscription,
  type AIProvider,
  type TranscriptionProvider,
} from "@/lib/ai/config";

export const EMBEDDING_DIMENSIONS = 768;

const AI_MODELS = {
  anthropic: {
    distill: "claude-haiku-4-5-20251001",
    analyzeNote: "claude-haiku-4-5-20251001",
    weeklyDigest: "claude-haiku-4-5-20251001",
  },
  google: {
    distill: "gemini-2.5-pro",
    analyzeNote: "gemini-2.5-pro",
    weeklyDigest: "gemini-2.5-pro",
    transcription: "gemini-2.5-pro",
  },
  openai: {
    distill: "gpt-5.4-mini",
    analyzeNote: "gpt-5.4-nano",
    weeklyDigest: "gpt-5.4-mini",
    transcription: "gpt-4o-mini-transcribe",
  },
} as const;

interface NoteAnalysisResult {
  type_tag: NoteTypeTag;
  surface_text: string | null;
  confidence: number;
}

interface WeeklyDigestResult {
  theme_text: string;
  evidence_note_ids: string[];
  open_question: string | null;
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

function getTextProviderOrThrow() {
  const configIssue = getTextAIProviderConfigIssue();

  if (configIssue) {
    throw new Error(configIssue);
  }

  return getTextAIProvider();
}

function getTranscriptionProviderOrThrow() {
  const configIssue = getTranscriptionProviderConfigIssue();

  if (configIssue) {
    throw new Error(configIssue);
  }

  return getTranscriptionProvider();
}

function getRequiredKeyName(provider: AIProvider | TranscriptionProvider) {
  if (provider === "anthropic") {
    return "ANTHROPIC_API_KEY";
  }

  if (provider === "google") {
    return "GEMINI_API_KEY";
  }

  if (provider === "openai") {
    return "OPENAI_API_KEY";
  }

  return null;
}

function ensureProviderKey(provider: AIProvider | TranscriptionProvider) {
  const keyName = getRequiredKeyName(provider);

  if (!keyName) {
    return;
  }

  if (!process.env[keyName]) {
    throw new Error(`Missing ${keyName} in .env.local.`);
  }
}

function getAnthropicClient() {
  ensureProviderKey("anthropic");
  return new Anthropic();
}

function getOpenAIClient() {
  ensureProviderKey("openai");
  return new OpenAI();
}

function getGeminiAPIKey() {
  ensureProviderKey("google");
  return process.env.GEMINI_API_KEY!;
}

function getAnthropicText(
  response: {
    content: Array<{
      type: string;
      text?: string;
    }>;
  }
) {
  return response.content
    .filter(
      (block): block is { type: "text"; text: string } =>
        block.type === "text" && typeof block.text === "string"
    )
    .map((block) => block.text)
    .join("")
    .trim();
}

function getGeminiText(response: GeminiGenerateContentResponse) {
  return (
    response.candidates
      ?.flatMap((candidate) => candidate.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("")
      .trim() ?? ""
  );
}

async function callGeminiGenerateContent({
  model,
  systemInstruction,
  parts,
  responseMimeType,
}: {
  model: string;
  systemInstruction: string;
  parts: Array<Record<string, unknown>>;
  responseMimeType: "application/json" | "text/plain";
}) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": getGeminiAPIKey(),
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig: {
          responseMimeType,
        },
      }),
    }
  );

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | {
          error?: {
            message?: string;
          };
        }
      | null;

    throw new Error(
      payload?.error?.message ||
        `Gemini request failed with status ${response.status}.`
    );
  }

  return (await response.json()) as GeminiGenerateContentResponse;
}

async function generateGeminiText({
  model,
  systemInstruction,
  userText,
  responseMimeType,
}: {
  model: string;
  systemInstruction: string;
  userText: string;
  responseMimeType: "application/json" | "text/plain";
}) {
  const response = await callGeminiGenerateContent({
    model,
    systemInstruction,
    parts: [{ text: userText }],
    responseMimeType,
  });

  return getGeminiText(response);
}

function extractJSONObject(text: string) {
  const trimmed = text.trim();

  if (!trimmed) {
    throw new Error("The AI provider returned an empty response.");
  }

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }

  const startIndex = trimmed.indexOf("{");
  const endIndex = trimmed.lastIndexOf("}");

  if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
    return trimmed.slice(startIndex, endIndex + 1);
  }

  return trimmed;
}

function parseJSONResponse<T>(text: string) {
  try {
    return JSON.parse(extractJSONObject(text)) as T;
  } catch {
    throw new Error("The AI provider returned invalid JSON.");
  }
}

function normalizeNoteAnalysis(result: Partial<NoteAnalysisResult>) {
  const typeTag = NOTE_TYPE_TAGS.includes(result.type_tag as NoteTypeTag)
    ? (result.type_tag as NoteTypeTag)
    : "observation";

  const surfaceText =
    typeof result.surface_text === "string" && result.surface_text.trim()
      ? result.surface_text.trim()
      : null;

  const confidence =
    typeof result.confidence === "number" && Number.isFinite(result.confidence)
      ? Math.max(0, Math.min(1, result.confidence))
      : 0;

  return {
    type_tag: typeTag,
    surface_text: surfaceText,
    confidence,
  };
}

function normalizeWeeklyDigest(result: Partial<WeeklyDigestResult>) {
  if (!result.theme_text || typeof result.theme_text !== "string") {
    throw new Error("The AI provider returned an invalid weekly digest.");
  }

  const evidenceNoteIds = Array.isArray(result.evidence_note_ids)
    ? result.evidence_note_ids.filter((id): id is string => typeof id === "string").slice(0, 3)
    : [];

  return {
    theme_text: result.theme_text.trim(),
    evidence_note_ids: evidenceNoteIds,
    open_question:
      typeof result.open_question === "string" && result.open_question.trim()
        ? result.open_question.trim()
        : null,
  };
}

const DISTILL_PROMPTS: Record<DistillMode, string> = {
  standard:
    "You are a distillation engine. Extract the essential insight from this raw note in 1–3 complete sentences. Capture what the person actually meant, not just what they wrote. If this is a lecture note, identify the core claim. Remove all filler and false starts. Return only the distilled text, no JSON wrapper, no quotes.",
  question:
    "You are a distillation engine operating in QUESTION mode. Reformulate the raw note as a single sharp, open-ended question that names the real uncertainty beneath it. No preamble. Return only the question.",
  action:
    "You are a distillation engine operating in ACTION mode. Convert the raw note into one concrete next action the person could take, phrased as an imperative verb phrase (e.g. \"Draft the onboarding email\"). No lists, no numbering. Return only the action line.",
  title:
    "You are a distillation engine operating in TITLE mode. Produce a 3–6 word title that captures the essence of the raw note. No trailing punctuation, no quotes. Return only the title.",
};

const NOTE_ANALYSIS_PROMPT =
  "You are a quiet, observant analyst. Read this private note and return only a JSON object, no other text. Fields: type_tag (one of: idea|task|question|observation|reference|lecture-note|feeling), surface_text (a single sentence observation genuinely worth surfacing, or null — threshold is HIGH, do not surface on every note, only when you have a real observation; never surface on feeling notes), confidence (0.0–1.0). Return null for surface_text unless confidence would be above 0.75.";

const WEEKLY_DIGEST_PROMPT =
  "Analyze these notes from the past two weeks. Return JSON only: { theme_text: string (one dominant theme in 1-2 sentences), evidence_note_ids: string[] (up to 3 note IDs that support the theme), open_question: string (one unresolved question from the notes) }";

export async function distillNote(
  rawContent: string,
  mode: DistillMode = "standard"
) {
  const provider = getTextProviderOrThrow();
  const systemPrompt = DISTILL_PROMPTS[mode] ?? DISTILL_PROMPTS.standard;
  const maxTokens = mode === "title" ? 40 : 300;

  if (provider === "anthropic") {
    const client = getAnthropicClient();
    const response = await client.messages.create({
      model: AI_MODELS.anthropic.distill,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: "user", content: rawContent }],
    });

    return getAnthropicText(response);
  }

  if (provider === "google") {
    return generateGeminiText({
      model: AI_MODELS.google.distill,
      systemInstruction: systemPrompt,
      userText: rawContent,
      responseMimeType: "text/plain",
    });
  }

  const client = getOpenAIClient();
  const response = await client.responses.create({
    model: AI_MODELS.openai.distill,
    instructions: systemPrompt,
    input: rawContent,
  });

  return response.output_text.trim();
}

interface GeminiEmbedContentResponse {
  embedding?: {
    values?: number[];
  };
}

export async function embedText(text: string): Promise<number[]> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Cannot embed empty text.");
  }

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": getGeminiAPIKey(),
      },
      body: JSON.stringify({
        model: "models/text-embedding-004",
        content: {
          parts: [{ text: trimmed }],
        },
      }),
    }
  );

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: { message?: string } }
      | null;
    throw new Error(
      payload?.error?.message ||
        `Gemini embedding request failed with status ${response.status}.`
    );
  }

  const data = (await response.json()) as GeminiEmbedContentResponse;
  const values = data.embedding?.values;

  if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Gemini returned an unexpected embedding shape (expected ${EMBEDDING_DIMENSIONS} dims).`
    );
  }

  return values;
}

export async function analyzeNoteContent(rawContent: string) {
  const provider = getTextProviderOrThrow();

  if (provider === "anthropic") {
    const client = getAnthropicClient();
    const response = await client.messages.create({
      model: AI_MODELS.anthropic.analyzeNote,
      max_tokens: 200,
      system: NOTE_ANALYSIS_PROMPT,
      messages: [{ role: "user", content: rawContent }],
    });

    return normalizeNoteAnalysis(
      parseJSONResponse<Partial<NoteAnalysisResult>>(getAnthropicText(response))
    );
  }

  if (provider === "google") {
    return normalizeNoteAnalysis(
      parseJSONResponse<Partial<NoteAnalysisResult>>(
        await generateGeminiText({
          model: AI_MODELS.google.analyzeNote,
          systemInstruction: NOTE_ANALYSIS_PROMPT,
          userText: rawContent,
          responseMimeType: "application/json",
        })
      )
    );
  }

  const client = getOpenAIClient();
  const response = await client.responses.create({
    model: AI_MODELS.openai.analyzeNote,
    instructions: NOTE_ANALYSIS_PROMPT,
    input: rawContent,
  });

  return normalizeNoteAnalysis(
    parseJSONResponse<Partial<NoteAnalysisResult>>(response.output_text)
  );
}

export async function createWeeklyDigest(notesSummary: string) {
  const provider = getTextProviderOrThrow();

  if (provider === "anthropic") {
    const client = getAnthropicClient();
    const response = await client.messages.create({
      model: AI_MODELS.anthropic.weeklyDigest,
      max_tokens: 300,
      system: WEEKLY_DIGEST_PROMPT,
      messages: [{ role: "user", content: notesSummary }],
    });

    return normalizeWeeklyDigest(
      parseJSONResponse<Partial<WeeklyDigestResult>>(getAnthropicText(response))
    );
  }

  if (provider === "google") {
    return normalizeWeeklyDigest(
      parseJSONResponse<Partial<WeeklyDigestResult>>(
        await generateGeminiText({
          model: AI_MODELS.google.weeklyDigest,
          systemInstruction: WEEKLY_DIGEST_PROMPT,
          userText: notesSummary,
          responseMimeType: "application/json",
        })
      )
    );
  }

  const client = getOpenAIClient();
  const response = await client.responses.create({
    model: AI_MODELS.openai.weeklyDigest,
    instructions: WEEKLY_DIGEST_PROMPT,
    input: notesSummary,
  });

  return normalizeWeeklyDigest(
    parseJSONResponse<Partial<WeeklyDigestResult>>(response.output_text)
  );
}

export async function transcribeAudio(audio: File) {
  const provider = getTranscriptionProviderOrThrow();

  if (!providerSupportsTranscription(provider)) {
    throw new Error(
      getTranscriptionUnavailableMessage(provider) ??
        "Voice transcription is unavailable for the active AI provider."
    );
  }

  if (provider === "google") {
    const audioBytes = Buffer.from(await audio.arrayBuffer()).toString("base64");
    const response = await callGeminiGenerateContent({
      model: AI_MODELS.google.transcription,
      systemInstruction:
        "You transcribe spoken audio into clean text. Return only the transcript text with no timestamps, no speaker labels, and no commentary.",
      parts: [
        {
          inline_data: {
            mime_type: audio.type || "audio/webm",
            data: audioBytes,
          },
        },
        {
          text: "Generate a verbatim transcript of the speech in this audio. Return only the transcript text.",
        },
      ],
      responseMimeType: "text/plain",
    });

    return getGeminiText(response);
  }

  const client = getOpenAIClient();
  const transcription = await client.audio.transcriptions.create({
    file: audio,
    model: AI_MODELS.openai.transcription,
  });

  return transcription.text;
}

export function getAIErrorMessage(error: unknown) {
  const textProvider = getTextAIProvider();
  const providerLabel = getTextAIProviderLabel(textProvider);

  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    if (
      textProvider === "anthropic" &&
      (message.includes("invalid x-api-key") ||
        message.includes("authentication_error"))
    ) {
      return "ANTHROPIC_API_KEY in .env.local is invalid. Paste a real Anthropic API key, then restart `npm run dev`.";
    }

    if (
      textProvider === "google" &&
      (message.includes("api key not valid") ||
        message.includes("permission denied") ||
        message.includes("credentials"))
    ) {
      return "GEMINI_API_KEY in .env.local is invalid. Paste a real Gemini API key, then restart `npm run dev`.";
    }

    if (
      textProvider === "openai" &&
      (message.includes("incorrect api key") ||
        message.includes("invalid api key") ||
        message.includes("authentication"))
    ) {
      return "OPENAI_API_KEY in .env.local is invalid. Paste a real OpenAI API key, then restart `npm run dev`.";
    }

    return error.message;
  }

  return `Something went wrong while talking to ${providerLabel}.`;
}

export function getTranscriptionErrorMessage(error: unknown) {
  const provider = getTranscriptionProvider();
  const providerLabel = getTranscriptionProviderLabel(provider);

  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    if (
      provider === "google" &&
      (message.includes("api key not valid") ||
        message.includes("permission denied") ||
        message.includes("credentials"))
    ) {
      return "GEMINI_API_KEY in .env.local is invalid. Paste a real Gemini API key, then restart `npm run dev`.";
    }

    if (
      provider === "openai" &&
      (message.includes("incorrect api key") ||
        message.includes("invalid api key") ||
        message.includes("authentication"))
    ) {
      return "OPENAI_API_KEY in .env.local is invalid. Paste a real OpenAI API key, then restart `npm run dev`.";
    }

    return error.message;
  }

  return `Something went wrong while talking to ${providerLabel}.`;
}
