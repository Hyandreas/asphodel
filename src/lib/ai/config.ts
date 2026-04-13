export const AI_PROVIDERS = ["anthropic", "google", "openai"] as const;
export const TRANSCRIPTION_PROVIDERS = [
  "disabled",
  "google",
  "openai",
] as const;

export type AIProvider = (typeof AI_PROVIDERS)[number];
export type TranscriptionProvider = (typeof TRANSCRIPTION_PROVIDERS)[number];

const DEFAULT_TEXT_AI_PROVIDER: AIProvider = "openai";
const DEFAULT_TRANSCRIPTION_PROVIDER: TranscriptionProvider = "openai";

function normalizeAIProvider(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  return AI_PROVIDERS.find((provider) => provider === normalized) ?? null;
}

function normalizeTranscriptionProvider(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  return (
    TRANSCRIPTION_PROVIDERS.find((provider) => provider === normalized) ?? null
  );
}

function getConfiguredTextProviderValue() {
  return (
    process.env.NEXT_PUBLIC_TEXT_AI_PROVIDER ?? process.env.NEXT_PUBLIC_AI_PROVIDER
  );
}

export function getTextAIProvider() {
  return (
    normalizeAIProvider(getConfiguredTextProviderValue()) ??
    DEFAULT_TEXT_AI_PROVIDER
  );
}

export function getAIProvider() {
  return getTextAIProvider();
}

export function getTextAIProviderConfigIssue() {
  const configuredProvider = getConfiguredTextProviderValue();
  const configuredEnvName = process.env.NEXT_PUBLIC_TEXT_AI_PROVIDER
    ? "NEXT_PUBLIC_TEXT_AI_PROVIDER"
    : "NEXT_PUBLIC_AI_PROVIDER";

  if (!configuredProvider) {
    return null;
  }

  if (!normalizeAIProvider(configuredProvider)) {
    return `${configuredEnvName} must be either \`openai\`, \`anthropic\`, or \`google\`.`;
  }

  return null;
}

export function getAIProviderConfigIssue() {
  return getTextAIProviderConfigIssue();
}

export function getTextAIProviderLabel(provider = getTextAIProvider()) {
  if (provider === "anthropic") {
    return "Anthropic";
  }

  if (provider === "google") {
    return "Google Gemini";
  }

  return "OpenAI";
}

export function getAIProviderLabel(provider = getTextAIProvider()) {
  return getTextAIProviderLabel(provider);
}

export function getTranscriptionProvider() {
  return (
    normalizeTranscriptionProvider(process.env.NEXT_PUBLIC_TRANSCRIPTION_PROVIDER) ??
    DEFAULT_TRANSCRIPTION_PROVIDER
  );
}

export function getTranscriptionProviderConfigIssue() {
  const configuredProvider = process.env.NEXT_PUBLIC_TRANSCRIPTION_PROVIDER;

  if (!configuredProvider) {
    return null;
  }

  if (!normalizeTranscriptionProvider(configuredProvider)) {
    return "NEXT_PUBLIC_TRANSCRIPTION_PROVIDER must be either `openai`, `google`, or `disabled`.";
  }

  return null;
}

export function getTranscriptionProviderLabel(
  provider = getTranscriptionProvider()
) {
  if (provider === "disabled") {
    return "Disabled";
  }

  if (provider === "google") {
    return "Google Gemini";
  }

  return "OpenAI";
}

export function providerSupportsTranscription(
  provider = getTranscriptionProvider()
) {
  return provider === "openai" || provider === "google";
}

export function getTranscriptionUnavailableMessage(
  provider = getTranscriptionProvider()
) {
  if (providerSupportsTranscription(provider)) {
    return null;
  }

  return "Voice transcription is disabled. Set `NEXT_PUBLIC_TRANSCRIPTION_PROVIDER` to `openai` or `google` to enable it.";
}
