import type { AgentSessionConfig } from "@deepgram/react";
import { AGENT_FUNCTIONS } from "./functions";
import { GREETING, buildPrompt } from "./prompt";
import type { ProductState } from "../state/types";

export const DEFAULT_LISTEN_MODEL = "flux-general-en";
export const DEFAULT_THINK_PROVIDER = "open_ai";
export const DEFAULT_THINK_MODEL = "gpt-4o-mini";
export const DEFAULT_SPEAK_MODEL = "flux-kit-en";

/** Ordered fallbacks if the primary managed LLM is unavailable on the project. */
export const THINK_FALLBACKS = [{ type: "open_ai", model: "gpt-4.1-mini" }] as const;

function thinkProvider(type: string, model: string) {
  if (type === "google") {
    return { type: "google" as const, version: "v1beta" as const, model, temperature: 0.3 };
  }
  return { type: "open_ai" as const, model, temperature: 0.3 };
}

type BuildConfigOptions = {
  tokenFactory?: () => Promise<string>;
  apiKey?: string;
  state: ProductState;
  url?: string;
  listenModel?: string;
  thinkProvider?: string;
  thinkModel?: string;
  speakModel?: string;
};

export function buildAgentSessionConfig(options: BuildConfigOptions): AgentSessionConfig {
  const listenModel = options.listenModel || DEFAULT_LISTEN_MODEL;
  const thinkProviderType = options.thinkProvider || DEFAULT_THINK_PROVIDER;
  const thinkModel = options.thinkModel || DEFAULT_THINK_MODEL;
  const speakModel = options.speakModel || DEFAULT_SPEAK_MODEL;
  const auth = options.apiKey
    ? { apiKey: options.apiKey }
    : { tokenFactory: options.tokenFactory as () => Promise<string> };

  return {
    auth,
    url: options.url,
    tags: ["mafia-court", "take-home"],
    keepAliveInterval: 4_000,
    reconnect: { enabled: true, maxAttempts: 3, baseDelay: 1_000, maxDelay: 8_000 },
    audio: {
      input: { encoding: "linear16", sampleRate: 16_000 },
      output: { encoding: "linear16", sampleRate: 24_000 },
    },
    agent: {
      greeting: GREETING,
      listen: {
        provider: {
          type: "deepgram",
          version: "v2",
          model: listenModel,
          keyterms: ["Mafia", "Doctor", "Detective", "Godfather", "self-save", "runoff"],
        },
      },
      think: [
        {
          provider: thinkProvider(thinkProviderType, thinkModel),
          prompt: buildPrompt(options.state),
          functions: AGENT_FUNCTIONS,
        },
        ...THINK_FALLBACKS.filter(
          (fallback) => !(fallback.type === thinkProviderType && fallback.model === thinkModel),
        ).map((fallback) => ({
          provider: thinkProvider(fallback.type, fallback.model),
          prompt: buildPrompt(options.state),
          functions: AGENT_FUNCTIONS,
        })),
      ],
      speak: {
        provider: {
          type: "deepgram",
          version: "v2",
          model: speakModel,
          speed: 1.05,
        },
      },
    },
  } as AgentSessionConfig;
}

export function readFrontendEnv() {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return {
    listenModel: env.VITE_DEEPGRAM_LISTEN_MODEL,
    thinkProvider: env.VITE_DEEPGRAM_THINK_PROVIDER,
    thinkModel: env.VITE_DEEPGRAM_THINK_MODEL,
    speakModel: env.VITE_DEEPGRAM_SPEAK_MODEL,
    agentUrl: env.VITE_DEEPGRAM_AGENT_URL,
  };
}
