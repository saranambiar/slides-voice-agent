export async function fetchDeepgramToken(): Promise<string> {
  const response = await fetch("/api/deepgram-token", { method: "POST" });
  const payload = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
  };
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error || "Could not mint a Deepgram token.");
  }
  return payload.access_token;
}
