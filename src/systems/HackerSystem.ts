import { MINUTE, RULES, levelTime, payFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { ChoiceTask } from '../model/tasks/ChoiceTask';
import { L, locale } from '../i18n';

export interface Attack {
  task: ChoiceTask;
  /** svarmulighederne i den rækkefølge, de vises (indeks i task.options) */
  order: number[];
  deadline: number;
  duration: number;
  /** true, når spilleren har åbnet angrebet på skærmen */
  open: boolean;
}

/**
 * Hackerangreb: fra level 3 (1, 2 og 3 gange i level 3–5) på tilfældige tidspunkter. Man skal lukke sikkerhedshullet,
 * før tiden løber ud. Lykkes angrebet, koster det dyrt: en del af kassen og meget tilfredshed.
 */
export class HackerSystem {
  pending: Attack | null = null;
  /** til sprint review */
  readonly stats = { stopped: 0, failed: 0 };
  /** antal angreb i levelet indtil nu */
  count = 0;
  private used = new Set<string>();
  private stopTimer: () => void = () => {};

  constructor(private ctx: GameContext, private tasks: ChoiceTask[], private rng: () => number = Math.random) {
    // ét angreb i hver tredjedel af levelet, et tilfældigt sted i den
    const n = RULES.hacker.perLevel[ctx.level.id - 1], length = ctx.level.durationMinutes * MINUTE;
    for (let i = 0; i < n; i++) ctx.clock.after(length * (i + 0.15 + 0.7 * rng()) / n, () => this.attack());
  }

  get busy(): boolean { return !!this.pending?.open; }

  attack(): void {
    if (this.pending) { this.ctx.clock.after(RULES.hacker.retryAfter, () => this.attack()); return; }
    const task = this.pick();
    const duration = Math.round(levelTime(RULES.hacker.fixWithin, this.ctx.level) * this.ctx.bonus.effects.hackerTime) + this.ctx.bonus.extraAnswerMs;
    this.pending = { task, order: task.shuffled(this.rng), deadline: this.ctx.clock.now + duration, duration, open: false };
    this.count++;
    this.stopTimer = this.ctx.clock.after(duration, () => this.fail(L('Du nåede ikke at lukke hullet.', `You didn't close the hole in time.`)));
    this.ctx.bus.emit('result', { correct: false, quiet: true, title: L('⚠ HACKERANGREB!', '⚠ HACKER ATTACK!'), text: L(`${task.data.attack} Luk hullet, før tiden løber ud.`, `${task.data.attack} Close the hole before time runs out.`) });
    this.ctx.bus.emit('changed', undefined);
  }

  /** åbn angrebet på skærmen (kun når skærmen er fri) */
  open(): void {
    if (!this.pending || this.pending.open || this.ctx.screenBusy()) return;
    this.pending.open = true;
    this.ctx.bus.emit('changed', undefined);
  }

  /** den udbetaling, man får for at stoppe angrebet */
  get pay(): number {
    return this.pending ? Math.round(payFor(this.pending.task.difficulty.id, this.ctx.level.id) * RULES.hacker.payFactor * this.ctx.bonus.newsBoost) : 0;
  }

  /** svar med et indeks i task.options */
  answer(option: number): void {
    const a = this.pending;
    if (!a?.open) return;
    if (!a.task.isCorrect(option)) return this.fail(L('Det var den forkerte rettelse.', 'That was the wrong fix.'), a.task.options[option]);
    const pay = this.pay, c = this.ctx.company;
    this.end();
    c.earn(pay); c.ship(RULES.linesShipped[a.task.difficulty.id]); c.changeSatisfaction(RULES.hacker.satisfactionWin);
    this.ctx.scoreCorrect(); this.ctx.score.hit(); this.stats.stopped++;
    this.ctx.bus.emit('result', { correct: true, title: L('Angrebet er stoppet', 'The attack has been stopped'), text: a.task.explanation, amount: pay, answer: { right: a.task.correctOption } });
    this.ctx.bus.emit('changed', undefined);
  }

  /** hvad et vellykket angreb koster lige nu */
  get cost(): number {
    const h = RULES.hacker;
    return Math.max(Math.round(Math.max(0, this.ctx.company.cash) * h.costShareOfCash), payFor(1, this.ctx.level.id) * h.minCost);
  }

  private fail(why: string, yours?: string): void {
    const a = this.pending!, cost = this.cost;
    this.end(); this.stats.failed++; this.ctx.score.miss(L('Sikkerhed', 'Security'));
    this.ctx.company.spend(cost);
    this.ctx.company.changeSatisfaction(RULES.hacker.satisfactionFail);
    this.ctx.bus.emit('result', { correct: false, quiet: !a.open, title: L('Hackerne kom ind', 'The hackers got in'), amount: -cost,
      text: `${why} ${L(`Det koster ${cost.toLocaleString(locale)} kr at rydde op.`, `It costs ${cost.toLocaleString(locale)} kr to clean up.`)} ${a.open ? a.task.explanation : L(`Det rigtige var: ${a.task.correctOption}`, `The right answer was: ${a.task.correctOption}`)}`,
      answer: { yours, right: a.task.correctOption } });
    this.ctx.bus.emit('changed', undefined);
  }

  /** stopper et angreb uden konsekvenser (bruges, når AI-krakket starter) */
  cancel(): void { this.stopTimer(); this.pending = null; }

  private end(): void {
    if (this.pending) this.ctx.bus.emit('taskFinished', { on: this.pending });
    this.stopTimer(); this.pending = null;
  }

  private pick(): ChoiceTask {
    const d = this.ctx.picker.difficulty();
    let pool = this.tasks.filter(t => !this.used.has(t.id));
    if (!pool.length) { this.used.clear(); pool = this.tasks; }
    const sameLevel = pool.filter(t => t.difficulty.id === d);
    const list = sameLevel.length ? sameLevel : pool;
    const t = list[Math.floor(this.rng() * list.length)];
    this.used.add(t.id);
    return t;
  }
}
