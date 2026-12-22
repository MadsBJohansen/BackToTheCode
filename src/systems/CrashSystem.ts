import { RULES, payFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import { ChoiceTask } from '../model/tasks/ChoiceTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { GradeResult } from '../sql/SqlRunner';
import type { SqlGrader } from './CallSystem';
import { L } from '../i18n';

export interface CrashStep { task: ChoiceTask | SqlTask; order: number[]; attempts: number; lastResult?: GradeResult; }

/**
 * AI-krakket i marts 2000: slut-bossen i level 5, når målet er nået.
 * Fire trin (ER-model, normalisering, SQL, Spring/Thymeleaf) på tid. Hver fejl koster penge og
 * får aktien til at falde. Man overlever med mindst 3 rigtige af 4.
 */
export class CrashSystem {
  active = false;
  done = false;
  steps: CrashStep[] = [];
  step = 0;
  results: boolean[] = [];
  deadline = 0;
  price = RULES.crash.startPrice;
  /** svaret på det seneste trin; vises, til spilleren trykker videre */
  feedback: { correct: boolean; text: string; amount?: number } | null = null;
  private stopTimer: () => void = () => {};

  constructor(private ctx: GameContext, private variants: (ChoiceTask | SqlTask)[][], private grade: SqlGrader,
              private onEnd: (won: boolean, reason: string) => void, private rng: () => number = Math.random) {}

  /** krakkets længde med spillerens sværhedsgrad */
  get duration(): number { return RULES.crash.time * (this.ctx.level.timeScale ?? 1); }

  get current(): CrashStep | undefined { return this.steps[this.step]; }
  get correctCount(): number { return this.results.filter(Boolean).length; }

  start(): void {
    if (this.active || this.done) return;
    this.active = true;
    this.steps = this.variants.map(v => {
      const task = v[Math.floor(this.rng() * v.length)];
      return { task, order: task instanceof ChoiceTask ? task.shuffled(this.rng) : [], attempts: 0 };
    });
    this.deadline = this.ctx.clock.now + this.duration;
    this.stopTimer = this.ctx.clock.after(this.duration, () => this.finish(L('Tiden løb ud, før krakket var overstået.', 'Time ran out before the crash was over.')));
    this.ctx.bus.emit('changed', undefined);
  }

  answerChoice(option: number): void {
    const s = this.current;
    if (!this.active || this.feedback || !(s?.task instanceof ChoiceTask)) return;
    this.record(s.task.isCorrect(option), s.task.explanation + (s.task.isCorrect(option) ? '' : L(` Det rigtige var: ${s.task.correctOption}`, ` The right answer was: ${s.task.correctOption}`)));
  }

  submitSql(sql: string): GradeResult | undefined {
    const s = this.current;
    if (!this.active || this.feedback || !s || s.task instanceof ChoiceTask) return;
    const r = this.grade(s.task, sql);
    s.lastResult = r;
    if (r.correct) this.record(true, L('Tallene er klar, og Wall Street ånder lettet op.', 'The numbers are ready, and Wall Street breathes a sigh of relief.'));
    else if (++s.attempts >= RULES.crash.sqlAttempts) this.record(false, L(`Du brugte alle ${RULES.crash.sqlAttempts} forsøg. Facit: ${s.task.solution}`, `You used all ${RULES.crash.sqlAttempts} attempts. Solution: ${s.task.solution}`));
    else this.ctx.bus.emit('changed', undefined);
    return r;
  }

  /** giv op på trinet (tæller som forkert) */
  skip(): void {
    const s = this.current;
    if (!this.active || this.feedback || !s) return;
    this.record(false, s.task instanceof ChoiceTask ? L(`Det rigtige var: ${s.task.correctOption}`, `The right answer was: ${s.task.correctOption}`) : L(`Facit: ${s.task.solution}`, `Solution: ${s.task.solution}`));
  }

  /** videre fra feedback til næste trin; efter sidste trin er krakket slut */
  next(): void {
    if (!this.active || !this.feedback) return;
    this.feedback = null;
    this.step++;
    if (this.step >= this.steps.length) this.finish();
    else this.ctx.bus.emit('changed', undefined);
  }

  get wrongCost(): number { return payFor(2, this.ctx.level.id) * RULES.crash.wrongCostFactor; }

  private record(correct: boolean, text: string): void {
    const c = RULES.crash;
    this.results.push(correct);
    this.price = Math.max(1, this.price + (correct ? c.priceRight : c.priceWrong));
    let amount: number | undefined;
    if (!correct) { amount = -this.wrongCost; this.ctx.company.spend(this.wrongCost); }
    this.feedback = { correct, text, amount };
    this.ctx.bus.emit('changed', undefined);
  }

  private finish(timeout?: string): void {
    if (!this.active) return;
    this.active = false; this.done = true; this.feedback = null;
    this.stopTimer();
    const n = this.correctCount, need = RULES.crash.needCorrect, won = !timeout && n >= need;
    this.onEnd(won, won
      ? L(`Du klarede ${n} af ${this.steps.length} trin. Du ryddede op efter AI'en, og Bilabonnement overlevede AI-krakket, mens konkurrenterne gik ned. Aktien sluttede på ${this.price} $.`, `You cleared ${n} of ${this.steps.length} steps. You cleaned up after the AI, and Bilabonnement survived the AI crash while the competitors went under. The stock closed at $${this.price}.`)
      : `${timeout ?? ''} ${L(`Du klarede ${n} af ${this.steps.length} trin og skulle have ${need}. Aktien endte på ${this.price} $.`, `You cleared ${n} of ${this.steps.length} steps and needed ${need}. The stock ended at $${this.price}.`)}`.trim());
  }
}
