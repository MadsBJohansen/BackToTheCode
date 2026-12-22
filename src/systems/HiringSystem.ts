import { RULES, salaryFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { JakobSystem } from './JakobSystem';
import type { LeaderId } from '../model/Staff';

/** Ansæt og fyr. Lønnen betales af PayrollSystem hver måned. */
export class HiringSystem {
  constructor(private ctx: GameContext, private jakob: JakobSystem) {}

  get open(): boolean { return this.ctx.level.canHire; }
  get ctoAvailable(): boolean { return this.ctx.level.id >= RULES.cto.availableFromLevel; }

  /** højst så mange ledere, som levelet tillader; aL kan først ansættes fra level 3, hvor AI er opfundet */
  get leaderCap(): number { return RULES.leaderCap[this.ctx.level.id] ?? 0; }
  get leaderRoom(): boolean { return this.ctx.staff.leaders.size < this.leaderCap; }
  canHireLeader(id: LeaderId): boolean { return this.open && this.leaderRoom && this.ctx.level.id >= (RULES.leaderFromLevel[id] ?? 0); }
  hireLeader(id: LeaderId): void { if (this.canHireLeader(id)) this.change(() => this.ctx.staff.leaders.add(id), 'leader'); }
  fireLeader(id: LeaderId): void { this.change(() => this.ctx.staff.leaders.delete(id)); }

  hireEmployee(dept: string): void { if (this.open) this.change(() => this.ctx.staff.employees.set(dept, this.ctx.staff.employeesIn(dept) + 1), 'employee'); }
  fireEmployee(dept: string): void { this.change(() => this.ctx.staff.employees.set(dept, Math.max(0, this.ctx.staff.employeesIn(dept) - 1))); }

  hireOutsourced(): void { if (this.open) this.change(() => { this.ctx.staff.outsourced++; }, 'outsourced'); }
  fireOutsourced(): void { this.change(() => { this.ctx.staff.outsourced = Math.max(0, this.ctx.staff.outsourced - 1); }); }

  hireCto(): void { if (this.ctoAvailable) this.change(() => { this.ctx.staff.cto = true; this.jakob.isCto = true; }, 'cto'); }
  fireCto(): void { this.change(() => { this.ctx.staff.cto = false; this.jakob.isCto = false; }); }

  /** rekruttering og oplæring koster en månedsløn */
  fee(kind: 'leader' | 'employee' | 'outsourced' | 'cto'): number {
    return Math.round((kind === 'cto' ? RULES.cto.salaryPerMonth : salaryFor(kind, this.ctx.level.id)) * RULES.hireFeeMonths);
  }

  private change(fn: () => void, hired?: 'leader' | 'employee' | 'outsourced' | 'cto'): void {
    fn();
    if (hired) this.ctx.company.spend(this.fee(hired));
    this.ctx.bus.emit('changed', undefined);
  }
}
