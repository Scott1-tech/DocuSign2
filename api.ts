interface ApiErrorBody { error?: string; blockers?: string[] }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as ApiErrorBody;
    const blockerText = body.blockers?.length ? ` ${body.blockers.join(", ")}` : "";
    throw new Error(`${body.error ?? `Request failed (${response.status}).`}${blockerText}`);
  }
  return response.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; providers: Record<string, { name: string; mode: string }> }>("/api/health"),
  createPacket: (packet: { id: string; name: string; email: string }) =>
    request<{ packet: unknown }>("/api/packets", { method: "POST", body: JSON.stringify(packet) }),
  addDocument: (packetId: string, document: { filename: string; category: string }) =>
    request<{ document: unknown }>(`/api/packets/${packetId}/documents`, { method: "POST", body: JSON.stringify(document) }),
  executePacket: (packetId: string, input: { email: string; documents: Array<{ name: string; state: string }> }) =>
    request<{ status: "completed"; events: string[] }>(`/api/packets/${packetId}/execute`, { method: "POST", body: JSON.stringify(input) }),
  testIntegration: (provider: string) =>
    request<{ provider: string; status: string; mode: string }>(`/api/integrations/${provider.toLowerCase()}/test`, { method: "POST" }),
};
