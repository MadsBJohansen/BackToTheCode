import { RULES, SECOND, levelTime, payFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { GradeResult } from '../sql/SqlRunner';
import type { SqlGrader } from './CallSystem';
import { L } from '../i18n';

export interface Offer { task: SqlTask; amount: number; open: boolean; deadline?: number; duration?: number; lastResult?: GradeResult; }

/**
 * Jaron og Jannick: når kassen er i minus, tilbyder de én gang pr. level at investere.
 * Løser man deres SQL-opgave i tide, får man pengene, og konkurs-tælleren nulstilles.
 */
export class InvestorSystem {
  static readonly NAMES = L('Jaron og Jannick', 'Jaron and Jannick');
  offer: Offer | null = null;
  used = false;
  private stopTimer: () => void = () => {};

  constructor(private ctx: GameContext, private tasks: SqlTask[], private grade: SqlGrader,
              private economy: { payroll(): number; rescued(): void }, private rng: () => number = Math.random) {
    ctx.clock.every(SECOND, () => this.check());
  }

  get busy(): boolean { return !!this.offer?.open; }
  /** tilbuddet venter på, at spilleren siger ja eller nej */
  get waiting(): boolean { return !!this.offer && !this.offer.open; }

  /** kommer, når kassen er i minus og skærmen er fri. Kun én gang pr. level. */
  check(): void {
    if (this.used || this.offer || this.ctx.company.cash >= 0 || this.ctx.screenBusy()) return;
    this.used = true;
    const i = RULES.investors, lv = this.ctx.level.id;
    const need = -this.ctx.company.cash + this.economy.payroll() * i.buffer;
    const amount = Math.ceil(Math.max(need, payFor(1, lv) * i.minAmountFactor) / 10_000) * 10_000;
    const task = this.tasks[Math.floor(this.rng() * this.tasks.length)];
    this.offer = { task, amount, open: false };
    this.ctx.bus.emit('changed', undefined);
  }

  accept(): void {
    const o = this.offer;
    if (!o || o.open) return;
    const duration = levelTime(RULES.investors.solveWithin, this.ctx.level);
    Object.assign(o, { open: true, deadline: this.ctx.clock.now + duration, duration });
    this.stopTimer = this.ctx.clock.after(duration, () => this.fail(L('Tiden løb ud, og de tog hjem igen.', 'Time ran out, and they went home again.')));
    this.ctx.bus.emit('changed', undefined);
  }

  decline(): void {
    if (!this.offer) return;
    this.offer = null;
    this.ctx.bus.emit('result', { correct: false, quiet: true, title: L(`${InvestorSystem.NAMES} tog hjem`, `${InvestorSystem.NAMES} went home`), text: L('Du sagde nej tak. Nu må egen kapital klare sig selv.', 'You said no thanks. Now the equity has to manage on its own.') });
    this.ctx.bus.emit('changed', undefined);
  }

  submit(sql: string): GradeResult | undefined {
    const o = this.offer;
    if (!o?.open) return;
    const r = this.grade(o.task, sql);
    o.lastResult = r;
    if (r.correct) {
      this.close();
      this.ctx.company.inject(o.amount);
      this.economy.rescued();
      this.ctx.bus.emit('result', { correct: true, title: L(`${InvestorSystem.NAMES} investerer!`, `${InvestorSystem.NAMES} are investing!`), amount: o.amount,
        text: L('De er imponerede. Pengene er sat ind, og firmaet er reddet – for denne gang.', 'They are impressed. The money is in the account, and the company is saved – for now.') });
    }
    this.ctx.bus.emit('changed', undefined);
    return r;
  }

  giveUp(): void { if (this.offer?.open) this.fail(L('Du gav op.', 'You gave up.')); }

  cancel(): void { this.stopTimer(); this.offer = null; }

  private fail(why: string): void {
    const o = this.offer!;
    this.close();
    this.ctx.bus.emit('result', { correct: false, title: L('Ingen investering', 'No investment'), text: L(`${why} Facit: ${o.task.solution}`, `${why} Solution: ${o.task.solution}`) });
    this.ctx.bus.emit('changed', undefined);
  }

  private close(): void { this.stopTimer(); this.offer = null; }
}
