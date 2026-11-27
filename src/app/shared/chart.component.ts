import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, signal, afterNextRender } from '@angular/core';
import { fmtDate, fmtNum } from './format';

export interface ChartSeries { name: string; color: string; values: (number | null)[]; }

function niceStep(raw: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

/** Flat, dependency-free SVG chart (line or stacked bar) that sizes itself to its container. */
@Component({
  selector: 'app-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; position: relative; }
    svg { display: block; width: 100%; overflow: visible; }
    .grid { stroke: var(--color-chart-grid); stroke-dasharray: 4 4; }
    .axis { fill: var(--color-text-secondary); font-size: 12px; font-family: var(--font-sans); }
    .hover-line { stroke: var(--color-border-strong); }
    .tip {
      position: absolute; top: 4px; pointer-events: none; transform: translateX(-50%);
      background: var(--color-bg-surface); border: 1px solid var(--color-border-strong); border-radius: 8px;
      padding: 8px 10px; font-size: .8rem; white-space: nowrap; z-index: 2;
    }
    .tip strong { display: block; margin-bottom: 4px; }
    .tip i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
    .legend { display: flex; gap: 16px; flex-wrap: wrap; font-size: .82rem; color: var(--color-text-secondary); margin-top: 8px; }
    .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
    .empty { display: grid; place-items: center; color: var(--color-text-secondary); font-size: .9rem; border: 1px dashed var(--color-border-strong); border-radius: 10px; }
  `,
  template: `
    @if (!hasData()) {
      <div class="empty" [style.height.px]="height()">No data yet for this view</div>
    } @else {
      <svg [attr.height]="height()" role="img" [attr.aria-label]="ariaLabel()"
           (pointermove)="onMove($event)" (pointerleave)="hover.set(null)">
        @for (t of geo().ticks; track t.v) {
          <line class="grid" [attr.x1]="pad.l" [attr.x2]="width() - pad.r" [attr.y1]="t.y" [attr.y2]="t.y" />
          <text class="axis" [attr.x]="pad.l - 8" [attr.y]="t.y + 4" text-anchor="end">{{ t.label }}</text>
        }
        @for (x of geo().xLabels; track x.i) {
          <text class="axis" [attr.x]="x.x" [attr.y]="height() - 6" text-anchor="middle">{{ x.label }}</text>
        }
        @if (type() === 'bar') {
          @for (b of geo().bars; track $index) {
            <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" [attr.fill]="b.color" rx="3" />
          }
        } @else {
          @for (s of geo().lines; track s.name) {
            @if (s.area) { <path [attr.d]="s.area" [attr.fill]="s.color" fill-opacity="0.08" stroke="none" /> }
            <path [attr.d]="s.d" fill="none" [attr.stroke]="s.color" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" />
            @for (p of s.dots; track $index) { <circle [attr.cx]="p.x" [attr.cy]="p.y" r="2.5" [attr.fill]="s.color" /> }
          }
        }
        @if (hover() !== null) {
          <line class="hover-line" [attr.x1]="geo().xAt(hover()!)" [attr.x2]="geo().xAt(hover()!)" [attr.y1]="pad.t" [attr.y2]="height() - pad.b" />
        }
      </svg>
      @if (hover() !== null) {
        <div class="tip" [style.left.px]="tipX()">
          <strong>{{ labelText(labels()[hover()!], true) }}</strong>
          @for (s of series(); track s.name) {
            <div><i [style.background]="s.color"></i>{{ s.name }}: <b>{{ fmt(s.values[hover()!]) }}</b> {{ unit() }}</div>
          }
        </div>
      }
      @if (series().length > 1) {
        <div class="legend">@for (s of series(); track s.name) { <span><i [style.background]="s.color"></i>{{ s.name }}</span> }</div>
      }
    }
  `,
})
export class ChartComponent {
  labels = input.required<string[]>();
  series = input.required<ChartSeries[]>();
  type = input<'line' | 'bar'>('line');
  height = input(300);
  unit = input('kWh');
  labelStyle = input<'axis' | 'month'>('axis');
  ariaLabel = input('Chart');

  readonly pad = { l: 52, r: 12, t: 12, b: 28 };
  readonly width = signal(600);
  readonly hover = signal<number | null>(null);
  private host = inject(ElementRef<HTMLElement>);

  constructor() {
    const ro = new ResizeObserver(([e]) => this.width.set(Math.max(240, Math.floor(e.contentRect.width))));
    afterNextRender(() => ro.observe(this.host.nativeElement));
    inject(DestroyRef).onDestroy(() => ro.disconnect());
  }

  hasData = computed(() => this.series().some(s => s.values.some(v => v !== null)));
  fmt = (v: number | null | undefined) => fmtNum(v);
  labelText = (l: string, long = false) => fmtDate(l, this.labelStyle() === 'month' ? 'month' : long ? 'long' : 'axis');

  geo = computed(() => {
    const W = this.width(), H = this.height(), p = this.pad, n = this.labels().length;
    const iw = W - p.l - p.r, ih = H - p.t - p.b;
    const stacked = this.type() === 'bar';
    let max = 0;
    for (let i = 0; i < n; i++) {
      if (stacked) max = Math.max(max, this.series().reduce((s, x) => s + (x.values[i] ?? 0), 0));
      else for (const s of this.series()) max = Math.max(max, s.values[i] ?? 0);
    }
    const step = niceStep(Math.max(max, 1) / 4);
    const top = Math.max(step, Math.ceil(max / step) * step);
    const y = (v: number) => p.t + ih - (v / top) * ih;
    const band = iw / Math.max(n, 1);
    const xAt = (i: number) => stacked ? p.l + band * i + band / 2 : p.l + (n === 1 ? iw / 2 : (iw * i) / (n - 1));

    const ticks = [] as { v: number; y: number; label: string }[];
    for (let v = 0; v <= top + 1e-9; v += step) ticks.push({ v, y: y(v), label: fmtNum(v, step < 1 ? 1 : 0) });

    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70))));
    const xLabels = this.labels().map((l, i) => ({ i, x: xAt(i), label: this.labelText(l) })).filter(x => x.i % every === 0);

    const lines = stacked ? [] : this.series().map(s => {
      let d = '', seg: [number, number][] = [], area = '';
      const segs: [number, number][][] = [];
      s.values.forEach((v, i) => {
        if (v === null) { if (seg.length) segs.push(seg); seg = []; return; }
        seg.push([xAt(i), y(v)]);
      });
      if (seg.length) segs.push(seg);
      for (const sg of segs) {
        d += sg.map(([x, yy], j) => `${j ? 'L' : 'M'}${x.toFixed(1)},${yy.toFixed(1)}`).join('');
        if (this.series().length === 1 && sg.length > 1)
          area += `M${sg[0][0].toFixed(1)},${y(0)}` + sg.map(([x, yy]) => `L${x.toFixed(1)},${yy.toFixed(1)}`).join('') + `L${sg[sg.length - 1][0].toFixed(1)},${y(0)}Z`;
      }
      const dots = segs.filter(sg => sg.length === 1).map(sg => ({ x: sg[0][0], y: sg[0][1] }));
      return { name: s.name, color: s.color, d, area, dots };
    });

    const bars = [] as { x: number; y: number; w: number; h: number; color: string }[];
    if (stacked) {
      const bw = Math.min(36, band * 0.6);
      for (let i = 0; i < n; i++) {
        let acc = 0;
        for (const s of this.series()) {
          const v = s.values[i] ?? 0;
          if (v <= 0) continue;
          bars.push({ x: xAt(i) - bw / 2, y: y(acc + v), w: bw, h: y(acc) - y(acc + v), color: s.color });
          acc += v;
        }
      }
    }
    return { ticks, xLabels, lines, bars, xAt, band, iw };
  });

  tipX = computed(() => {
    const i = this.hover(); if (i === null) return 0;
    return Math.min(Math.max(this.geo().xAt(i), 90), this.width() - 90);
  });

  onMove(e: PointerEvent) {
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    const x = e.clientX - rect.left, n = this.labels().length, g = this.geo();
    if (x < this.pad.l - 10 || x > this.width() - this.pad.r + 10 || !n) { this.hover.set(null); return; }
    const i = this.type() === 'bar'
      ? Math.floor((x - this.pad.l) / g.band)
      : Math.round(((x - this.pad.l) / g.iw) * (n - 1));
    this.hover.set(Math.min(n - 1, Math.max(0, i)));
  }
}
