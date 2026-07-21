import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { LlmService, LlmError } from './llm.service';

// Minimal mock matching the shape LlmService uses
const mockCreate = jest.fn();
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  }));
});

const SCHEMA = {
  type: 'object',
  properties: { result: { type: 'string' } },
  required: ['result'],
  additionalProperties: false,
};

function makeResponse(content: string) {
  return { choices: [{ message: { content } }] };
}

describe('LlmService', () => {
  let service: LlmService;

  beforeEach(async () => {
    mockCreate.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LlmService,
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => 'test-key' },
        },
      ],
    }).compile();
    service = module.get<LlmService>(LlmService);
  });

  it('returns parsed JSON on first attempt', async () => {
    mockCreate.mockResolvedValueOnce(makeResponse('{"result":"ok"}'));
    const result = await service.chat('sys', 'user', 'test_schema', SCHEMA);
    expect(result).toEqual({ result: 'ok' });
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('retries once on invalid JSON and succeeds', async () => {
    mockCreate
      .mockResolvedValueOnce(makeResponse('not json'))
      .mockResolvedValueOnce(makeResponse('{"result":"recovered"}'));
    const result = await service.chat('sys', 'user', 'test_schema', SCHEMA);
    expect(result).toEqual({ result: 'recovered' });
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('throws LlmError after two invalid JSON responses', async () => {
    mockCreate
      .mockResolvedValueOnce(makeResponse('bad'))
      .mockResolvedValueOnce(makeResponse('also bad'));
    await expect(
      service.chat('sys', 'user', 'test_schema', SCHEMA),
    ).rejects.toBeInstanceOf(LlmError);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('retries once on schema validation failure and succeeds', async () => {
    mockCreate
      .mockResolvedValueOnce(makeResponse('{"wrong_field":"x"}'))
      .mockResolvedValueOnce(makeResponse('{"result":"valid"}'));
    const result = await service.chat('sys', 'user', 'test_schema', SCHEMA);
    expect(result).toEqual({ result: 'valid' });
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('throws LlmError when OpenAI API call itself fails', async () => {
    mockCreate.mockRejectedValueOnce(new Error('network error'));
    await expect(
      service.chat('sys', 'user', 'test_schema', SCHEMA),
    ).rejects.toBeInstanceOf(LlmError);
  });
});
