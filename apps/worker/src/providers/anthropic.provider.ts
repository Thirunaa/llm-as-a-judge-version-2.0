import Anthropic from "@anthropic-ai/sdk";
import type {
  ILLMProvider,
  LLMMessage,
  LLMResponse,
  CompletionOptions,
  StreamChunk,
} from "./provider.interface";
import { LATEST_MODELS } from "@llm-judge/shared";

export class AnthropicProvider implements ILLMProvider {
  private client: Anthropic;
  private defaultModel: string;

  constructor(apiKey: string, defaultModel = "claude-sonnet-4-6") {
    this.client = new Anthropic({ apiKey });
    this.defaultModel = defaultModel;
  }

  async complete(
    messages: LLMMessage[],
    options: CompletionOptions = {}
  ): Promise<LLMResponse> {
    const model = options.model ?? this.defaultModel;

    // Anthropic requires system message to be separate
    const systemMessage = messages.find((m) => m.role === "system");
    const conversationMessages = messages.filter((m) => m.role !== "system");

    const response = await this.client.messages.create({
      model,
      max_tokens: options.maxTokens ?? 2048,
      temperature: options.temperature ?? 0,
      system: systemMessage?.content,
      messages: conversationMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    });

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      throw new Error("Anthropic returned empty response");
    }

    return {
      content: textBlock.text,
      promptTokens: response.usage.input_tokens,
      completionTokens: response.usage.output_tokens,
      model: response.model,
    };
  }

  async *stream(
    messages: LLMMessage[],
    options: CompletionOptions = {}
  ): AsyncGenerator<StreamChunk> {
    const model = options.model ?? this.defaultModel;

    const systemMessage = messages.find((m) => m.role === "system");
    const conversationMessages = messages.filter((m) => m.role !== "system");

    const stream = this.client.messages.stream({
      model,
      max_tokens: options.maxTokens ?? 2048,
      temperature: options.temperature ?? 0,
      system: systemMessage?.content,
      messages: conversationMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        yield { delta: event.delta.text, done: false };
      } else if (event.type === "message_stop") {
        yield { delta: "", done: true };
      }
    }
  }

  estimateCost(
    promptTokens: number,
    completionTokens: number,
    modelId: string
  ): number {
    const modelMeta = LATEST_MODELS.anthropic.find((m) => m.id === modelId);
    if (!modelMeta) return 0;

    const inputCost = (promptTokens / 1000) * modelMeta.inputPricePer1k;
    const outputCost = (completionTokens / 1000) * modelMeta.outputPricePer1k;
    return inputCost + outputCost;
  }
}
