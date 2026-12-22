import { RULES, SECOND, levelTime, payFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { GradeResult } from '../sql/SqlRunner';
import type { SqlGrader } from './CallSystem';

export interface Offer { task: SqlTask; amount: number; open: boolean; deadline?: number; duration?: number; lastResult?: GradeResult; }

/**
 * Jaron og Jannick: når kassen er i minus, tilbyder de én gang pr. level at investere.
 * Løser man deres SQL-opgave i tide, får man pengene, og konkurs-tælleren nulstilles.
 */
export class InvestorSystem {
  static readonly NAMES = 'Jaron og Jannick';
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
    this.stopTimer = this.ctx.clock.after(duration, () => this.fail('Tiden løb ud, og de tog hjem igen.'));
    this.ctx.bus.emit('changed', undefined);
  }

  decline(): void {
    if (!this.offer) return;
    this.offer = null;
    this.ctx.bus.emit('result', { correct: false, quiet: true, title: `${InvestorSystem.NAMES} tog hjem`, text: 'Du sagde nej tak. Nu må egen kapital klare sig selv.' });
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
      this.ctx.bus.emit('result', { correct: true, title: `${InvestorSystem.NAMES} investerer!`, amount: o.amount,
        text: 'De er imponerede. Pengene er sat ind, og firmaet er reddet – for denne gang.' });
    }
    this.ctx.bus.emit('changed', undefined);
    return r;
  }

  giveUp(): void { if (this.offer?.open) this.fail('Du gav op.'); }

  cancel(): void { this.stopTimer(); this.offer = null; }

  private fail(why: string): void {
    const o = this.offer!;
    this.close();
    this.ctx.bus.emit('result', { correct: false, title: 'Ingen investering', text: `${why} Facit: ${o.task.solution}` });
    this.ctx.bus.emit('changed', undefined);
  }

  private close(): void { this.stopTimer(); this.offer = null; }
}
