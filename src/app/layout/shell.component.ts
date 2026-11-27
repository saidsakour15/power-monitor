import { ChangeDetectionStrategy, Component, computed, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { DataService } from '../core/data.service';
import { ThemeService } from '../core/theme.service';
import { ToastService } from '../core/toast.service';
import { IconComponent } from '../shared/icon.component';

interface NavItem { label: string; icon: string; link: string; exact?: boolean; }
interface NavGroup { title: string; items: NavItem[]; }

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  auth = inject(AuthService);
  data = inject(DataService);
  theme = inject(ThemeService);
  toast = inject(ToastService);
  private router = inject(Router);

  readonly groups: NavGroup[] = [
    { title: 'Overview', items: [{ label: 'Dashboard', icon: 'dashboard', link: '/', exact: true }] },
    { title: 'Records', items: [
      { label: 'Daily Log', icon: 'list', link: '/readings' },
      { label: 'Top-Ups', icon: 'wallet', link: '/topups' },
    ] },
    { title: 'Reports', items: [{ label: 'Monthly Summary', icon: 'calendar', link: '/monthly' }] },
    { title: 'System', items: [{ label: 'Settings', icon: 'sliders', link: '/settings' }] },
  ];

  readonly checkCount = computed(() => this.data.days().filter(d => d.status === 'check').length);

  private mq = window.matchMedia('(max-width: 1023px)');
  readonly isMobile = signal(this.mq.matches);
  readonly mobileOpen = signal(false);
  readonly collapsed = signal(this.readCollapsed());

  constructor() {
    const onMq = (e: MediaQueryListEvent) => { this.isMobile.set(e.matches); if (!e.matches) this.mobileOpen.set(false); };
    this.mq.addEventListener('change', onMq);
    inject(DestroyRef).onDestroy(() => this.mq.removeEventListener('change', onMq));
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.mobileOpen.set(false));
    this.data.load();
  }

  toggleSidebar() {
    if (this.isMobile()) { this.mobileOpen.update(v => !v); return; }
    this.collapsed.update(v => !v);
    try { localStorage.setItem('pm-sidebar-collapsed', String(this.collapsed())); } catch { /* ignore */ }
  }

  @HostListener('document:keydown.escape')
  onEscape() { this.mobileOpen.set(false); }

  async signOut() {
    try {
      await this.auth.signOut();
      this.data.clear();
      await this.router.navigateByUrl('/login');
    } catch (e) { this.toast.error(e); }
  }

  private readCollapsed(): boolean {
    try { return localStorage.getItem('pm-sidebar-collapsed') === 'true'; } catch { return false; }
  }
}
