import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; kind: 'success' | 'error' | 'info'; text: string; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;

  show(kind: Toast['kind'], text: string, ms = 4000) {
    const id = ++this.seq;
    this.toasts.update(t => [...t, { id, kind, text }]);
    setTimeout(() => this.dismiss(id), ms);
  }
  success(text: string) { this.show('success', text); }
  error(err: unknown) {
    const text = err instanceof Error ? err.message : typeof err === 'string' ? err : 'Something went wrong';
    this.show('error', text, 6000);
  }
  dismiss(id: number) { this.toasts.update(t => t.filter(x => x.id !== id)); }
}
