import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface DonutSlice { label: string; value: number; color: string; }

@Component({
  selector: 'app-donut',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
    .ring { position: relative; width: 168px; height: 168px; flex: none; }
    .center { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; }
    .center b { font-size: 1.5rem; font-weight: 700; }
    .center span { font-size: .78rem; color: var(--color-text-secondary); }
    ul { list-style: none; margin: 0; padding: 0; flex: 1; min-width: 150px; display: grid; gap: 12px; }
    li { display: flex; align-items: center; gap: 10px; font-size: .9rem; }
    li i { width: 10px; height: 10px; border-radius: 50%; flex: none; }
    li span { color: var(--color-text-secondary); flex: 1; }
    li b { font-variant-numeric: tabular-nums; }
  `,
  template: `
    <div class="ring">
      <svg viewBox="0 0 42 42" width="168" height="168" role="img" [attr.aria-label]="aria()">
        <circle cx="21" cy="21" r="15.915" fill="none" stroke="var(--color-bg-hover)" stroke-width="6" />
        @for (s of arcs(); track s.label) {
          <circle cx="21" cy="21" r="15.915" fill="none" [attr.stroke]="s.color" stroke-width="6"
            [attr.stroke-dasharray]="s.pct + ' ' + (100 - s.pct)" [attr.stroke-dashoffset]="s.offset" />
        }
      </svg>
      <div class="center"><b>{{ centerValue() }}</b><span>{{ centerLabel() }}</span></div>
    </div>
    <ul>
      @for (s of arcs(); track s.label) {
        <li><i [style.background]="s.color"></i><span>{{ s.label }}</span><b>{{ s.pct.toFixed(0) }}%</b></li>
      }
    </ul>
  `,
})
export class DonutComponent {
  slices = input.required<DonutSlice[]>();
  centerValue = input('');
  centerLabel = input('');

  arcs = computed(() => {
    const total = this.slices().reduce((s, x) => s + x.value, 0) || 1;
    let acc = 0;
    return this.slices().map(s => {
      const pct = (s.value / total) * 100;
      const arc = { ...s, pct, offset: 25 - acc };
      acc += pct;
      return arc;
    });
  });
  aria = computed(() => this.arcs().map(a => `${a.label} ${a.pct.toFixed(0)}%`).join(', '));
}
