import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DayStatus } from '../core/models';

const MAP: Record<DayStatus, [string, string]> = {
  normal: ['badge-success', 'Normal'],
  high: ['badge-warning', 'High'],
  check: ['badge-danger', 'Check: missing top-up?'],
  awaiting: ['badge-info', 'Awaiting next 08:30'],
  empty: ['badge-neutral', 'No reading'],
};

@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'badge ' + cfg()[0]">{{ cfg()[1] }}</span>`,
})
export class StatusBadgeComponent {
  status = input.required<DayStatus>();
  cfg = computed(() => MAP[this.status()]);
}
