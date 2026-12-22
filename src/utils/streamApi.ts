import { cleanText } from "./cleanText";

export async function streamSsePost(
  url: string,
  body: unknown,
  options: {
    timeoutMs?: number;
    onToken: (fullText: string, delta: string) => void;
    onSources?: (sources: Array<{ url: string; title?: string }>) => void;
  }
): Promise<string> {
  const timeoutMs = options.timeoutMs ?? 60000;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let accumulated = "";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      let msg = `Request failed (${response.status})`;
      try {
        const errJson = (await response.json()) as { error?: string };
        if (errJson.error) msg = errJson.error;
      } catch {
        // ignore JSON parse failure
      }
      throw new Error(msg);
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const payload = (await response.json()) as {
        text?: string;
        sources?: Array<{ url: string; title?: string }>;
        error?: string;
      };
      if (payload.error) {
        throw new Error(payload.error);
      }
      if (Array.isArray(payload.sources) && payload.sources.length > 0) {
        options.onSources?.(payload.sources);
      }
      const directCleaned = cleanText(payload.text || "");
      if (!directCleaned.trim()) {
        throw new Error("No response received from AI Chat. Please try again.");
      }
      options.onToken(directCleaned, directCleaned);
      return directCleaned;
    }

    if (!response.body) {
      throw new Error("Response body is unavailable.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";

      for (const rawEvent of events) {
        const lines = rawEvent.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          const parsed = JSON.parse(jsonStr) as {
            text?: string;
            replaceText?: string;
            sources?: Array<{ url: string; title?: string }>;
            error?: string;
            done?: boolean;
          };

          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (typeof parsed.replaceText === "string") {
            accumulated = cleanText(parsed.replaceText);
            options.onToken(accumulated, "");
          } else if (parsed.text) {
            accumulated = cleanText(accumulated + parsed.text);
            const sanitizedDelta = cleanText(parsed.text);
            options.onToken(accumulated, sanitizedDelta);
          }

          if (Array.isArray(parsed.sources) && parsed.sources.length > 0) {
            options.onSources?.(parsed.sources);
          }
        }
      }
    }

    const finalCleaned = cleanText(accumulated);
    if (!finalCleaned.trim()) {
      throw new Error("No response received from AI Chat. Please try again.");
    }

    return finalCleaned;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Request timed out after 60 seconds. Please try again.");
    }
    throw err instanceof Error ? err : new Error("Unexpected network error.");
  } finally {
    window.clearTimeout(timeoutId);
  }
}
