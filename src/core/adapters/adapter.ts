import type { AdapterInvocation, AdapterResult } from "../../types/results.js";

export interface Adapter {
  execute(invocation: AdapterInvocation): Promise<AdapterResult>;
}
