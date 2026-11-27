import { computed, inject, Injectable, signal } from '@angular/core';
import { Session } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private sb = inject(SupabaseService);
  readonly session = signal<Session | null>(null);
  readonly user = computed(() => this.session()?.user ?? null);
  readonly displayName = computed(() => {
    const u = this.user();
    return (u?.user_metadata?.['full_name'] as string) || (u?.user_metadata?.['name'] as string) || u?.email || 'User';
  });
  readonly initials = computed(() =>
    this.displayName().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join(''));
  readonly avatarUrl = computed(() => {
    const url = this.user()?.user_metadata?.['avatar_url'] as string | undefined;
    // Only trust https Google avatar hosts.
    return url && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(url) ? url : null;
  });

  private readyPromise: Promise<void>;

  constructor() {
    this.readyPromise = this.sb.configured
      ? this.sb.client.auth.getSession().then(({ data }) => { this.session.set(data.session); })
      : Promise.resolve();
    this.sb.client.auth.onAuthStateChange((_event, session) => this.session.set(session));
  }

  whenReady(): Promise<void> { return this.readyPromise; }

  signInWithGoogle() {
    return this.sb.client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    });
  }

  async signOut() {
    await this.sb.client.auth.signOut();
    this.session.set(null);
  }
}
