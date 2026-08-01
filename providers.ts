export type ProviderMode = "mock" | "live";

export interface ExecutionDocument {
  name: string;
  state: "complete" | "missing" | "review";
}

export interface SignatureProvider {
  readonly name: string;
  readonly mode: ProviderMode;
  sendPacket(packetId: string): Promise<{ envelopeId: string }>;
  executeCompanySignature(envelopeId: string): Promise<{ completedAt: string }>;
  downloadCompletionBundle(envelopeId: string): Promise<{ filename: string }>;
}

export interface TmsProvider {
  readonly name: string;
  readonly mode: ProviderMode;
  findDriver(email: string): Promise<{ driverId: string }>;
  uploadDriverDocument(input: { driverId: string; category: string; filename: string }): Promise<{ documentId: string }>;
}

const pause = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export class MockDocuSignProvider implements SignatureProvider {
  readonly name = "DocuSign";
  readonly mode = "mock" as const;

  async sendPacket(packetId: string) {
    await pause(180);
    return { envelopeId: `demo-envelope-${packetId}` };
  }

  async executeCompanySignature() {
    await pause(240);
    return { completedAt: new Date().toISOString() };
  }

  async downloadCompletionBundle(envelopeId: string) {
    await pause(150);
    return { filename: `${envelopeId}-completion-bundle.pdf` };
  }
}

export class MockDataTruckProvider implements TmsProvider {
  readonly name = "DataTruck";
  readonly mode = "mock" as const;

  async findDriver(email: string) {
    await pause(160);
    return { driverId: `mock-driver-${email.toLowerCase().replace(/[^a-z0-9]/g, "-")}` };
  }

  async uploadDriverDocument(input: { driverId: string; category: string; filename: string }) {
    await pause(220);
    return { documentId: `mock-document-${input.driverId}-${Date.now()}` };
  }
}

// Live adapters will implement the same contracts after credentials and endpoint access are provided.
export const signatureProvider: SignatureProvider = new MockDocuSignProvider();
export const tmsProvider: TmsProvider = new MockDataTruckProvider();
