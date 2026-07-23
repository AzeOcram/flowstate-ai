import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class AuthService {
  constructor(private readonly supabase: SupabaseService) {}

  async login(email: string) {
    const { data: user, error } = await this.supabase.db
      .from('users')
      .select('id, email')
      .eq('email', email)
      .single();

    if (error || !user) {
      throw new NotFoundException('User not found. Try demo@flowstate.ai');
    }

    // In a real app, we'd verify password and generate a JWT.
    // For MVP, we just return the user object as a session token.
    return user;
  }
}
