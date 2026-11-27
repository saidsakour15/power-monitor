import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { SupabaseService } from '../core/supabase.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  styles: `
    :host { display: grid; grid-template-columns: 1.1fr 1fr; min-height: 100vh; }
    .hero {
      background: var(--blue-500); color: var(--neutral-0); padding: 48px; display: flex; flex-direction: column; justify-content: space-between; gap: 32px;
    }
    .brand { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 1.15rem; }
    .logo { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: var(--green-500); color: var(--neutral-950); }
    .hero h1 { font-size: clamp(1.8rem, 3vw, 2.6rem); line-height: 1.15; max-width: 16ch; }
    .hero p { margin-top: 14px; max-width: 44ch; font-size: 1.05rem; color: var(--blue-50); }
    .features { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
    .features li { display: flex; gap: 12px; align-items: center; font-weight: 500; }
    .features span { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: var(--blue-700); flex: none; }
    .panel { display: grid; place-items: center; padding: 32px 20px; background: var(--color-bg-canvas); }
    .card { width: min(420px, 100%); padding: 36px 32px; display: grid; gap: 20px; }
    .card h2 { font-size: 1.5rem; }
    .google {
      height: 48px; width: 100%; border-radius: 10px; border: 1px solid var(--color-border-strong); cursor: pointer;
      background: var(--color-bg-surface); color: var(--color-text-primary); font-weight: 600; font-size: .95rem;
      display: flex; align-items: center; justify-content: center; gap: 12px;
    }
    .google:hover:not(:disabled) { background: var(--color-bg-hover); }
    .google:disabled { opacity: .6; cursor: progress; }
    .fine { font-size: .8rem; color: var(--color-text-secondary); display: flex; gap: 8px; align-items: flex-start; }
    @media (max-width: 900px) {
      :host { grid-template-columns: 1fr; }
      .hero { padding: 28px 20px; }
      .features, .hero p { display: none; }
    }
  `,
  template: `
    <section class="hero">
      <div class="brand"><span class="logo"><app-icon name="bolt" [size]="24" [stroke]="2.2" /></span>PowerMonitor</div>
      <div>
        <h1>Know exactly where your units go.</h1>
        <p>Record two prepaid meter readings a day. Day and night use, cost, top-ups and low-balance warnings are worked out for you.</p>
      </div>
      <ul class="features">
        <li><span><app-icon name="clock" [size]="18" /></span>08:30 and 16:30 readings — that's all you enter</li>
        <li><span><app-icon name="wallet" [size]="18" /></span>Top-ups placed in the right period automatically</li>
        <li><span><app-icon name="chart" [size]="18" /></span>Daily trend, monthly summary and real tariff</li>
      </ul>
    </section>
    <section class="panel">
      <div class="card">
        <div>
          <h2>Sign in</h2>
          <p class="muted" style="margin-top:6px">Use your Google account to access your meter records.</p>
        </div>
        @if (!configured) {
          <div class="alert alert-warning" role="alert"><app-icon name="alert" />
            <span>Supabase is not configured yet. Add your project URL and anon key in <code>src/environments/environment.ts</code>.</span></div>
        }
        @if (error()) { <div class="alert alert-danger" role="alert"><app-icon name="alert" /><span>{{ error() }}</span></div> }
        <button class="google" type="button" (click)="signIn()" [disabled]="busy() || !configured">
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          {{ busy() ? 'Redirecting to Google…' : 'Continue with Google' }}
        </button>
        <p class="fine"><app-icon name="shield" [size]="16" />Your records are private to your account and protected by row-level security.</p>
      </div>
    </section>
  `,
})
export class LoginComponent {
  private auth = inject(AuthService);
  configured = inject(SupabaseService).configured;
  busy = signal(false);
  error = signal<string | null>(null);

  async signIn() {
    this.busy.set(true);
    this.error.set(null);
    const { error } = await this.auth.signInWithGoogle();
    if (error) { this.error.set(error.message); this.busy.set(false); }
  }
}
