export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResponse {
  content: string;
  promptTokens: number;
  completionTokens: number;
  model: string;
}

export interface StreamChunk {
  delta: string;
  done: boolean;
}

export interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  model?: string;
  responseFormat?: "text" | "json_object";
}

export interface ILLMProvider {
  complete(
    messages: LLMMessage[],
    options?: CompletionOptions
  ): Promise<LLMResponse>;

  stream(
    messages: LLMMessage[],
    options?: CompletionOptions
  ): AsyncGenerator<StreamChunk>;

  estimateCost(
    promptTokens: number,
    completionTokens: number,
    modelId: string
  ): number;
}
