import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const ICONS: Record<string, string> = {
  dashboard: 'M3 3h7v9H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 16h7v5H3z',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z',
  list: 'M9 6h12 M9 12h12 M9 18h12 M4 6h.01 M4 12h.01 M4 18h.01',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4 M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z M16 14.5h.01',
  calendar: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
  chart: 'M3 3v18h18 M8 17v-6 M13 17V7 M18 17v-4',
  sliders: 'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  'chevron-left': 'M15 18l-6-6 6-6',
  'chevron-right': 'M9 18l6-6-6-6',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  plus: 'M12 5v14 M5 12h14',
  'trend-up': 'M3 17l6-6 4 4 8-8 M15 7h6v6',
  'trend-down': 'M3 7l6 6 4-4 8 8 M15 17h6v-6',
  gauge: 'M12 14l4-4 M3.3 19a10 10 0 1 1 17.4 0',
  cash: 'M2 6h20v12H2z M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z M6 12h.01 M18 12h.01',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z M12 7v5l3 2',
  alert: 'M12 3 2 21h20L12 3z M12 10v4 M12 17.5h.01',
  trash: 'M3 6h18 M8 6V4h8v2 M6 6l1 14h10l1-14',
  edit: 'M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4',
  download: 'M12 3v12 M7 10l5 5 5-5 M5 21h14',
  x: 'M6 6l12 12 M18 6 6 18',
  check: 'M5 12l5 5L20 7',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  receipt: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z M9 8h6 M9 12h6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z M9 12l2 2 4-4',
};

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display:inline-flex;flex:none' },
  template: `<svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    [attr.stroke-width]="stroke()" stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="d()" /></svg>`,
})
export class IconComponent {
  name = input.required<string>();
  size = input(20);
  stroke = input(1.8);
  d = computed(() => ICONS[this.name()] ?? '');
}
