/**
 * Configured chat completions for Ask AI.
 * Secrets: NEBIUS_API_KEY (+ optional NEBIUS_BASE_URL / NEBIUS_MODEL*),
 * then GROQ / OPENAI / OPENROUTER / GEMINI.
 */

export type LlmProvider =
  | "base44"
  | "nebius"
  | "groq"
  | "openai"
  | "openrouter"
  | "gemini";

export type LlmResult = { answer: string; provider: LlmProvider };

type SecretReader = { get: (name: string) => string | undefined };

const NEBIUS_DEFAULT_BASE = "https://api.tokenfactory.nebius.com/v1";
const NEBIUS_DEFAULT_MODEL = "nvidia/Nemotron-3_5-Lightning";

async function openaiCompatibleChat(opts: {
  url: string;
  apiKey: string;
  model: string;
  prompt: string;
  headers?: Record<string, string>;
  extraBody?: Record<string, unknown>;
}): Promise<string> {
  const res = await fetch(opts.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
    body: JSON.stringify({
      model: opts.model,
      temperature: 0.3,
      max_tokens: 2048,
      messages: [
        {
          role: "system",
          content:
            "You are Effisend Command ops assistant. Use only the LIVE BRIEF. Never invent metrics.",
        },
        { role: "user", content: opts.prompt },
      ],
      ...(opts.extraBody || {}),
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 240)}`);
  }

  let data: {
    choices?: Array<{
      message?: { content?: string; reasoning_content?: string };
    }>;
  };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON from provider");
  }

  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error("Empty completion");
  return answer;
}

async function geminiGenerate(apiKey: string, prompt: string): Promise<string> {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 1200 },
    }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 240)}`);
  }
  let data: {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON from Gemini");
  }
  const answer = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || "")
    .join("")
    .trim();
  if (!answer) throw new Error("Empty Gemini response");
  return answer;
}

async function nebiusChat(
  secrets: SecretReader,
  prompt: string
): Promise<string> {
  const apiKey = secrets.get("NEBIUS_API_KEY")?.trim();
  if (!apiKey) throw new Error("NEBIUS_API_KEY not set");

  const base = (
    secrets.get("NEBIUS_BASE_URL")?.trim() || NEBIUS_DEFAULT_BASE
  ).replace(/\/$/, "");
  const model =
    secrets.get("NEBIUS_MODEL")?.trim() ||
    secrets.get("NEBIUS_MODEL_FAST")?.trim() ||
    NEBIUS_DEFAULT_MODEL;

  return openaiCompatibleChat({
    url: `${base}/chat/completions`,
    apiKey,
    model,
    prompt,
    extraBody: {
      chat_template_kwargs: { enable_thinking: false },
    },
  });
}

export async function invokeConfiguredLlm(
  secrets: SecretReader,
  prompt: string
): Promise<LlmResult> {
  const attempts: Array<{
    provider: Exclude<LlmProvider, "base44">;
    run: () => Promise<string>;
  }> = [];

  if (secrets.get("NEBIUS_API_KEY")?.trim()) {
    attempts.push({
      provider: "nebius",
      run: () => nebiusChat(secrets, prompt),
    });
  }

  const groq = secrets.get("GROQ_API_KEY")?.trim();
  if (groq) {
    attempts.push({
      provider: "groq",
      run: () =>
        openaiCompatibleChat({
          url: "https://api.groq.com/openai/v1/chat/completions",
          apiKey: groq,
          model: "llama-3.3-70b-versatile",
          prompt,
        }),
    });
  }

  const openai = secrets.get("OPENAI_API_KEY")?.trim();
  if (openai) {
    attempts.push({
      provider: "openai",
      run: () =>
        openaiCompatibleChat({
          url: "https://api.openai.com/v1/chat/completions",
          apiKey: openai,
          model: "gpt-4o-mini",
          prompt,
        }),
    });
  }

  const openrouter = secrets.get("OPENROUTER_API_KEY")?.trim();
  if (openrouter) {
    attempts.push({
      provider: "openrouter",
      run: () =>
        openaiCompatibleChat({
          url: "https://openrouter.ai/api/v1/chat/completions",
          apiKey: openrouter,
          model: "meta-llama/llama-3.3-70b-instruct:free",
          prompt,
          headers: {
            "HTTP-Referer": "https://effisend-os-165b69af.base44.app",
            "X-Title": "Effisend Command",
          },
        }),
    });
  }

  const gemini = secrets.get("GEMINI_API_KEY")?.trim();
  if (gemini) {
    attempts.push({
      provider: "gemini",
      run: () => geminiGenerate(gemini, prompt),
    });
  }

  if (attempts.length === 0) {
    throw new Error("No LLM provider configured.");
  }

  const errors: string[] = [];
  for (const a of attempts) {
    try {
      const answer = await a.run();
      return { answer, provider: a.provider };
    } catch (e) {
      errors.push(
        `${a.provider}: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }

  throw new Error(`LLM providers failed — ${errors.join(" | ")}`);
}
