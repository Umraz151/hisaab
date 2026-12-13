/**
 * Model access. The default is a free, keyless OpenAI-compatible endpoint, so the
 * app works the moment it is opened. A shopkeeper (or a judge) can also paste their
 * own free key from OpenRouter, Google AI Studio or Groq in Settings.
 */

export interface ProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  needsKey: boolean;
  note: string;
}

export const PROVIDERS: ProviderPreset[] = [
  {
    id: "openrouter",
    label: "OpenRouter (free models)",
    baseUrl: "https://openrouter.ai/api/v1/chat/completions",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    needsKey: true,
    note: "Free account at openrouter.ai, no card. Any model whose name ends in :free works.",
  },
  {
    id: "gemini",
    label: "Google AI Studio (Gemini)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-2.5-flash",
    needsKey: true,
    note: "Free key from aistudio.google.com. Generous free tier, good at long prompts.",
  },
  {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1/chat/completions",
    model: "llama-3.3-70b-versatile",
    needsKey: true,
    note: "Free key from console.groq.com. Very fast, which suits streaming UI.",
  },
  {
    id: "custom",
    label: "Any OpenAI-compatible endpoint",
    baseUrl: "",
    model: "",
    needsKey: true,
    note: "Point it at a local model server (Ollama, LM Studio) or another provider.",
  },
];

export interface ModelSettings {
  providerId: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

const KEY = "hisaab.model.v1";

export function defaultSettings(): ModelSettings {
  const p = PROVIDERS[0];
  return { providerId: p.id, baseUrl: p.baseUrl, model: p.model, apiKey: "" };
}

export function loadSettings(): ModelSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ModelSettings;
      if (parsed?.baseUrl && parsed?.model) return parsed;
    }
  } catch {
    /* ignore */
  }
  return defaultSettings();
}

export function saveSettings(s: ModelSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function activeProvider(s: ModelSettings): ProviderPreset {
  return PROVIDERS.find((p) => p.id === s.providerId) ?? PROVIDERS[0];
}

interface StreamArgs {
  settings: ModelSettings;
  system: string;
  user: string;
  signal?: AbortSignal;
  onDelta: (text: string) => void;
}

/** Streams one completion and returns the full text. */
export async function streamCompletion({ settings, system, user, signal, onDelta }: StreamArgs): Promise<string> {
  const body = {
    model: settings.model,
    stream: true,
    temperature: 0.3,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
  if (settings.providerId === "openrouter") {
    headers["HTTP-Referer"] = location.origin;
    headers["X-Title"] = "Hisaab";
  }

  const res = await fetch(settings.baseUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new Error(`Model request failed (${res.status}). ${text.slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const json = JSON.parse(payload);
        const delta = json?.choices?.[0]?.delta?.content ?? "";
        if (delta) {
          full += delta;
          onDelta(full);
        }
      } catch {
        /* keep-alive or partial frame */
      }
    }
  }
  return full;
}

/** Strip anything that is not OpenUI Lang (code fences, stray prose lines). */
export function cleanProgram(raw: string): string {
  let text = raw.trim();
  const fence = text.match(/```(?:openui|openui-lang|txt)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1];
  return text
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      if (!t) return false;
      if (t.startsWith("```")) return false;
      return /^[$A-Za-z_][\w$]*\s*=/.test(t);
    })
    .join("\n")
    .trim();
}
