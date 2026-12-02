/** Provider 注册表：单点管理所有已接入的 Agent 适配器。 */
import type { AgentProvider } from './types.ts';

const providers = new Map<string, AgentProvider>();

export function registerProvider(provider: AgentProvider): void {
  providers.set(provider.id, provider);
}

export function getProvider(id: string): AgentProvider | undefined {
  return providers.get(id);
}

export function listProviders(): AgentProvider[] {
  return [...providers.values()];
}

export function clearProviders(): void {
  providers.clear();
}
