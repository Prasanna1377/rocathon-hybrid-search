export function formatVector(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchEmbedding(text: string): Promise<number[]> {
  const response = await fetch("http://localhost:11434/api/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "nomic-embed-text",
      prompt: text,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Ollama embedding request failed: ${response.status} ${response.statusText}`
    );
  }

  const data = await response.json();
  return data.embedding;
}

export async function embedText(text: string, retries = 3): Promise<number[]> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchEmbedding(text);
    } catch (error) {
      if (attempt === retries) {
        throw new Error(
          `embedText failed after ${retries} attempts: ${error}`
        );
      }
      console.warn(`⚠️  Embed attempt ${attempt} failed, retrying in 500ms...`);
      await sleep(500);
    }
  }
  throw new Error("unreachable");
}