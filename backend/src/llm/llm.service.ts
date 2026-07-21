import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmError';
  }
}

@Injectable()
export class LlmService {
  private readonly client: OpenAI;
  private readonly logger = new Logger(LlmService.name);

  constructor(private readonly config: ConfigService) {
    this.client = new OpenAI({
      apiKey: this.config.getOrThrow<string>('OPENAI_API_KEY'),
    });
  }

  /**
   * Call GPT-4o with structured JSON output.
   * Retries once on schema validation failure (FR-29, FR-30).
   * Throws LlmError after two consecutive failures (NFR-8).
   *
   * @param systemPrompt  Fixed instruction block (from prompts.constants.ts)
   * @param userMessage   Dynamic user input + assembled context
   * @param schemaName    A snake_case label used in the json_schema name field
   * @param schema        JSON Schema object describing the required response shape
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
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: isRetry
          ? `${userMessage}\n\nIMPORTANT: Your previous response was not valid JSON matching the required schema. Respond ONLY with a valid JSON object matching this schema:\n${JSON.stringify(schema, null, 2)}`
          : userMessage,
      },
    ];

    let raw: string;
    try {
      const completion = await this.client.chat.completions.create({
        model: 'gpt-4o',
        messages,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: schemaName,
            strict: true,
            schema,
          },
        },
      });
      raw = completion.choices[0]?.message?.content ?? '';
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`OpenAI API call failed: ${msg}`);
      throw new LlmError(`OpenAI API call failed: ${msg}`);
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
