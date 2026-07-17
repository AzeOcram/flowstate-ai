import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';

type AnyClient = ReturnType<typeof createClient<any>>;

@Injectable()
export class SupabaseService {
  private readonly client: AnyClient;

  constructor(private readonly config: ConfigService) {
    const url = this.config.getOrThrow<string>('SUPABASE_URL');
    const key = this.config.getOrThrow<string>('SUPABASE_SERVICE_ROLE_KEY');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    this.client = createClient(url, key);
  }

  get db(): AnyClient {
    return this.client;
  }
}
