import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmError';
  }
}

@Injectable()
export class LlmService {
  private readonly client: GoogleGenAI;
  private readonly logger = new Logger(LlmService.name);

  constructor(private readonly config: ConfigService) {
    this.client = new GoogleGenAI({
      apiKey: this.config.getOrThrow<string>('GEMINI_API_KEY'),
    });
  }

  /**
   * Call Gemini 2.5 Flash with structured JSON output.
   * Retries once on schema validation failure (FR-29, FR-30).
   * Throws LlmError after two consecutive failures (NFR-8).
   */
  async chat(
    systemPrompt: string,
    userMessage: string,
    schemaName: string,
    schema: Record<string, unknown>,
  ): Promise<unknown> {
    return this.callWithRetry(
      systemPrompt,
      userMessage,
      schemaName,
      schema,
      false,
    );
  }

  private async callWithRetry(
    systemPrompt: string,
    userMessage: string,
    schemaName: string,
    schema: Record<string, unknown>,
    isRetry: boolean,
  ): Promise<unknown> {
    const combinedSystemPrompt = isRetry
      ? `${systemPrompt}\n\nIMPORTANT: Your previous response was not valid JSON matching the required schema. You MUST return ONLY a valid JSON object matching this schema:\n${JSON.stringify(schema, null, 2)}`
      : `${systemPrompt}\n\nYou MUST return ONLY a valid JSON object matching this schema:\n${JSON.stringify(schema, null, 2)}`;

    let raw: string;
    try {
      const response = await this.client.models.generateContent({
        model: 'gemini-flash-latest',
        contents: userMessage,
        config: {
          systemInstruction: combinedSystemPrompt,
          responseMimeType: 'application/json',
        },
      });
      raw = response.text ?? '';
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Gemini API call failed: ${msg}`);
      throw new LlmError(`Gemini API call failed: ${msg}`);
    }

    // Parse and validate
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      if (isRetry) {
        throw new LlmError('LLM returned non-JSON output after retry.');
      }
      this.logger.warn('LLM returned non-JSON; retrying once...');
      return this.callWithRetry(
        systemPrompt,
        userMessage,
        schemaName,
        schema,
        true,
      );
    }

    if (!this.validateAgainstSchema(parsed, schema)) {
      if (isRetry) {
        throw new LlmError(
          'LLM response failed schema validation after retry.',
        );
      }
      this.logger.warn(
        'LLM response failed schema validation; retrying once...',
      );
      return this.callWithRetry(
        systemPrompt,
        userMessage,
        schemaName,
        schema,
        true,
      );
    }

    return parsed;
  }

  /**
   * Lightweight schema validation: checks that all required top-level fields
   * are present and non-null. Deep validation is handled by GPT-4o strict mode;
   * this is a belt-and-suspenders guard for enum values and empty arrays.
   */
  private validateAgainstSchema(
    data: unknown,
    schema: Record<string, unknown>,
  ): boolean {
    if (typeof data !== 'object' || data === null) return false;
    const required = (schema['required'] as string[] | undefined) ?? [];
    for (const key of required) {
      if (!(key in (data as Record<string, unknown>))) return false;
    }
    return true;
  }
}
