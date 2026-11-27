import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SupabaseService } from '../core/supabase.service';
import { AuthService } from '../core/auth.service';

/** Landing page for the Google OAuth redirect. supabase-js (PKCE) exchanges the ?code automatically. */
@Component({
  selector: 'app-auth-callback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  styles: `:host { display: grid; place-items: center; min-height: 100vh; padding: 20px; } .card { max-width: 420px; text-align: center; display: grid; gap: 14px; }`,
  template: `
    <div class="card">
      @if (error()) {
        <h2>Sign-in failed</h2>
        <p class="muted">{{ error() }}</p>
        <a class="btn btn-primary" routerLink="/login">Back to sign in</a>
      } @else {
        <h2>Signing you in…</h2>
        <p class="muted">Please wait a moment.</p>
      }
    </div>`,
})
export class AuthCallbackComponent implements OnInit {
  private sb = inject(SupabaseService).client;
  private auth = inject(AuthService);
  private router = inject(Router);
  error = signal<string | null>(null);

  async ngOnInit() {
    const params = new URLSearchParams(window.location.search);
    const err = params.get('error_description') || params.get('error');
    if (err) { this.error.set(err.slice(0, 200)); return; }

    await this.auth.whenReady();
    let { data } = await this.sb.auth.getSession();
    if (!data.session && params.get('code')) {
      const res = await this.sb.auth.exchangeCodeForSession(params.get('code')!);
      if (res.error) { this.error.set(res.error.message); return; }
      data = { session: res.data.session };
    }
    if (!data.session) { this.error.set('No session was returned. Please try again.'); return; }
    this.auth.session.set(data.session);
    // Always land on an internal route — never on a URL taken from the query string.
    await this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
