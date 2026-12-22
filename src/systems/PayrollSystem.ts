import { MINUTE, RULES } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import { L } from '../i18n';

/** Løn hver måned (Easy 4 min, Medium 3 min, Hard 2 min). Er kassen i minus to lønningsdage i træk, går firmaet konkurs. */
export class PayrollSystem {
  negativePaydays = 0;
  /** hvad investorerne fik ved sidste lønningsdag */
  lastDividend = 0;
  nextPayday: number;
  readonly month: number;

  constructor(private ctx: GameContext) {
    this.month = ctx.level.monthMs ?? MINUTE;
    this.nextPayday = ctx.clock.now + this.month;
    ctx.clock.every(this.month, () => this.payday());
  }

  get salaries(): number { return this.ctx.staff.payroll(this.ctx.level.id); }
  get overhead(): number { return RULES.overhead[this.ctx.level.id - 1]; }
  /** løn + drift pr. måned */
  get monthly(): number { return this.salaries + this.overhead; }

  private payday(): void {
    this.nextPayday = this.ctx.clock.now + this.month;
    const amount = this.monthly;
    const { company } = this.ctx;
    company.spend(amount);
    const profit = company.closeMonth();
    // investorerne får deres andel af månedens overskud (kun hvis der er et)
    this.lastDividend = profit > 0 ? Math.round(profit * company.investorShare) : 0;
    company.cash -= this.lastDividend;
    if (this.ctx.company.cash < 0) {
      this.negativePaydays++;
      this.ctx.bus.emit('result', { correct: false, quiet: true, title: L('Egen kapital er i minus', 'Your equity is negative'),
        text: L('Tjen penge eller skær ned inden næste lønningsdag, ellers går firmaet konkurs.', 'Earn money or cut costs before the next payday, or the company goes bankrupt.') });
    } else this.negativePaydays = 0;
    this.ctx.bus.emit('changed', undefined);
  }
}
