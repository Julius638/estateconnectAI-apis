import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";

/** Describes a tool call returned by OpenAI's chat-completions API. */
export interface OpenAiToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

/** Represents a chat message accepted by OpenAI's chat-completions API. */
export type OpenAiChatMessage =
  | { role: "system" | "user" | "assistant"; content: string }
  | {
      role: "assistant";
      content: string;
      tool_calls: OpenAiToolCall[];
    }
  | { role: "tool"; tool_call_id: string; content: string };

/** Describes an allowlisted function the model may request the server to run. */
export interface OpenAiToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

/** Contains the assistant text and any validated function calls from OpenAI. */
export interface OpenAiAssistantMessage {
  content: string | null;
  toolCalls: OpenAiToolCall[];
}

/** Sends server-side chat requests to OpenAI without exposing credentials to browsers. */
@Injectable()
export class OpenAiService {
  private readonly logger = new Logger(OpenAiService.name);

  /** Requests one assistant response and optionally exposes approved tools. */
  async createChatCompletion(
    messages: OpenAiChatMessage[],
    tools?: OpenAiToolDefinition[],
  ): Promise<OpenAiAssistantMessage> {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        "AI provider is not configured. Add OPENAI_API_KEY to the backend environment.",
      );
    }

    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
          messages,
          ...(tools?.length
            ? {
                tools,
                tool_choice: "auto",
                parallel_tool_calls: false,
              }
            : {}),
        }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Unknown network error";
      this.logger.error(`OpenAI request could not be completed: ${detail}`);
      throw new ServiceUnavailableException(
        "The AI provider could not be reached. Please try again.",
      );
    }

    if (!response.ok) {
      this.logger.error(`OpenAI returned HTTP ${response.status}.`);
      throw new ServiceUnavailableException(
        "The AI provider rejected the request. Check the backend AI configuration.",
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Invalid JSON response";
      this.logger.error(`OpenAI returned an unreadable response: ${detail}`);
      throw new BadGatewayException(
        "The AI provider returned an invalid response. Please try again.",
      );
    }

    if (!isRecord(payload) || !Array.isArray(payload.choices)) {
      throw new BadGatewayException(
        "The AI provider returned an unexpected response.",
      );
    }

    const firstChoice = payload.choices[0];
    if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
      throw new BadGatewayException(
        "The AI provider returned an unexpected response.",
      );
    }

    const rawMessage = firstChoice.message;
    if (
      rawMessage.content !== null &&
      rawMessage.content !== undefined &&
      typeof rawMessage.content !== "string"
    ) {
      throw new BadGatewayException(
        "The AI provider returned an unexpected response.",
      );
    }

    const rawToolCalls = rawMessage.tool_calls;
    if (rawToolCalls !== undefined && !Array.isArray(rawToolCalls)) {
      throw new BadGatewayException(
        "The AI provider returned an unexpected response.",
      );
    }

    return {
      content:
        typeof rawMessage.content === "string" ? rawMessage.content : null,
      toolCalls: (rawToolCalls ?? []).map(parseToolCall),
    };
  }
}

/** Narrows unknown JSON values before reading fields returned by the provider. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validates the provider's function-call shape before passing it to application code. */
function parseToolCall(value: unknown): OpenAiToolCall {
  if (
    !isRecord(value) ||
    value.type !== "function" ||
    typeof value.id !== "string" ||
    !isRecord(value.function) ||
    typeof value.function.name !== "string" ||
    typeof value.function.arguments !== "string"
  ) {
    throw new BadGatewayException(
      "The AI provider returned an invalid tool call.",
    );
  }

  return {
    id: value.id,
    type: "function",
    function: {
      name: value.function.name,
      arguments: value.function.arguments,
    },
  };
}
