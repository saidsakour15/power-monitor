import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient = createClient(environment.supabaseUrl, environment.supabaseAnonKey, {
    auth: {
      flowType: 'pkce',          // OAuth code + verifier; no tokens in the URL fragment
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  get configured(): boolean {
    return !environment.supabaseUrl.includes('YOUR-PROJECT-REF') && !environment.supabaseAnonKey.startsWith('YOUR-');
  }
}
