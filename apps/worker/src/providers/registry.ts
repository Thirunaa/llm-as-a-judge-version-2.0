import type { ILLMProvider } from "./provider.interface";
import { OpenAIProvider } from "./openai.provider";
import { AnthropicProvider } from "./anthropic.provider";
import type { Provider } from "@llm-judge/shared";

type ProviderFactory = (apiKey: string, modelId?: string) => ILLMProvider;

const providerFactories: Partial<Record<Provider, ProviderFactory>> = {
  openai: (apiKey, modelId) => new OpenAIProvider(apiKey, modelId),
  anthropic: (apiKey, modelId) => new AnthropicProvider(apiKey, modelId),
};

// In-memory cache of instantiated providers keyed by "provider:apiKeyHash"
const providerCache = new Map<string, ILLMProvider>();

export function getProvider(
  provider: Provider,
  apiKey: string,
  modelId?: string
): ILLMProvider {
  const cacheKey = `${provider}:${apiKey.slice(-8)}:${modelId ?? "default"}`;

  if (providerCache.has(cacheKey)) {
    return providerCache.get(cacheKey)!;
  }

  const factory = providerFactories[provider];
  if (!factory) {
    throw new Error(`Unsupported provider: ${provider}`);
  }

  const instance = factory(apiKey, modelId);
  providerCache.set(cacheKey, instance);
  return instance;
}

export function clearProviderCache(): void {
  providerCache.clear();
}

export type { ILLMProvider };
