import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-sparkline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  template: `
    <svg viewBox="0 0 200 48" preserveAspectRatio="none" width="100%" height="48" aria-hidden="true">
      @if (paths().area) { <path [attr.d]="paths().area" [attr.fill]="color()" fill-opacity="0.08" /> }
      <path [attr.d]="paths().line" fill="none" [attr.stroke]="color()" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
    </svg>`,
})
export class SparklineComponent {
  values = input<(number | null)[]>([]);
  color = input('var(--color-brand-primary)');

  paths = computed(() => {
    const v = this.values().filter((x): x is number => x !== null);
    if (v.length < 2) return { line: 'M0,40 L200,40', area: '' };
    const min = Math.min(...v), max = Math.max(...v), span = max - min || 1;
    const pts = v.map((y, i) => [(i / (v.length - 1)) * 200, 44 - ((y - min) / span) * 36]);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
    return { line, area: `${line}L200,48L0,48Z` };
  });
}
