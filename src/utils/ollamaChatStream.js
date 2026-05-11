/**
 * Incrementally consume Ollama /api/chat with stream:true (newline-delimited JSON).
 * @param {(chunk: string) => void} onChunk
 */
export async function consumeOllamaChatStream(response, onChunk) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body stream.");

  const decoder = new TextDecoder();
  let buffer = "";

  const dispatchLine = (raw) => {
    let line = raw.trim();
    if (!line || line.startsWith(":")) return;
    if (line.startsWith("data:")) line = line.slice(5).trim();
    if (!line.startsWith("{")) return;

    let json;
    try {
      json = JSON.parse(line);
    } catch {
      return;
    }

    if (json.error) {
      const msg =
        typeof json.error === "string"
          ? json.error
          : json.error?.message ?? JSON.stringify(json.error);
      throw new Error(msg);
    }

    const delta = json.message?.content;
    if (typeof delta === "string" && delta.length > 0) onChunk(delta);
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newline;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        dispatchLine(line);
      }
    }

    const tail = buffer.trim();
    if (tail) dispatchLine(tail.replace(/^data:/, ""));
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* ignore duplicate release */
    }
  }
}
