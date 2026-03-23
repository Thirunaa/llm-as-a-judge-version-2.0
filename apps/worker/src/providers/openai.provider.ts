import OpenAI from "openai";
import type {
  ILLMProvider,
  LLMMessage,
  LLMResponse,
  CompletionOptions,
  StreamChunk,
} from "./provider.interface";
import { LATEST_MODELS } from "@llm-judge/shared";

export class OpenAIProvider implements ILLMProvider {
  private client: OpenAI;
  private defaultModel: string;

  constructor(apiKey: string, defaultModel = "gpt-4-turbo") {
    this.client = new OpenAI({ apiKey });
    this.defaultModel = defaultModel;
  }

  async complete(
    messages: LLMMessage[],
    options: CompletionOptions = {}
  ): Promise<LLMResponse> {
    const model = options.model ?? this.defaultModel;

    const response = await this.client.chat.completions.create({
      model,
      messages,
      temperature: options.temperature ?? 0,
      max_tokens: options.maxTokens ?? 2048,
      top_p: options.topP,
      response_format:
        options.responseFormat === "json_object"
          ? { type: "json_object" }
          : undefined,
    });

    const choice = response.choices[0];
    if (!choice?.message?.content) {
      throw new Error("OpenAI returned empty response");
    }

    return {
      content: choice.message.content,
      promptTokens: response.usage?.prompt_tokens ?? 0,
      completionTokens: response.usage?.completion_tokens ?? 0,
      model: response.model,
    };
  }

  async *stream(
    messages: LLMMessage[],
    options: CompletionOptions = {}
  ): AsyncGenerator<StreamChunk> {
    const model = options.model ?? this.defaultModel;

    const stream = await this.client.chat.completions.create({
      model,
      messages,
      temperature: options.temperature ?? 0,
      max_tokens: options.maxTokens ?? 2048,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? "";
      const done = chunk.choices[0]?.finish_reason !== null;
      yield { delta, done };
    }
  }

  estimateCost(
    promptTokens: number,
    completionTokens: number,
    modelId: string
  ): number {
    const modelMeta = LATEST_MODELS.openai.find((m) => m.id === modelId);
    if (!modelMeta) return 0;

    const inputCost = (promptTokens / 1000) * modelMeta.inputPricePer1k;
    const outputCost = (completionTokens / 1000) * modelMeta.outputPricePer1k;
    return inputCost + outputCost;
  }
}
