import { RULES, levelTime, payFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { SqlItem } from './TaskSystem';
import type { GradeResult } from '../sql/SqlRunner';
import { pickRequester, urgentCallText, type Requester } from '../model/Requester';

export interface Call { from: string; task: SqlTask; pay: number; ringsUntil: number; deadline?: number; duration?: number; lastResult?: GradeResult;
  /** kunden venter, fordi man er midt i en opgave */ onHold?: boolean;
  /** hvad der siges i telefonen, hvis det ikke er opgavens egen tekst (Product Owner haster) */ text?: string;
  /** sat, når det er en funktion fra SCRUM-boardet og ikke et opkald */ board?: SqlItem; }
export type SqlGrader = (task: SqlTask, sql: string) => GradeResult;

/** Telefonen ringer med jævne mellemrum med en SQL-opgave fra Bilabonnement. */
export class CallSystem {
  ringing: Call | null = null;
  active: Call | null = null;
  private stopTimer: () => void = () => {};
  private ringTimer: () => void = () => {};

  constructor(private ctx: GameContext, private grade: SqlGrader, private requesters: Requester[], private rng: () => number = Math.random,
              private onBoard: (item: SqlItem, ok: boolean) => void = () => {}) {
    const scale = ctx.level.timeScale ?? 1;
    ctx.clock.every(RULES.calls.every * scale, () => this.ring(), RULES.calls.first * scale);
  }

  ring(): void {
    if (this.ringing || this.active) return;
    // telefonen ringer, når noget haster: en afdeling, der passer til opgaven, mangler en funktion. Product Owner ringer sjældent.
    const task = this.ctx.picker.callTask(), r = pickRequester(this.requesters, this.rng, task.depts, RULES.poCallWeight);
    this.ringing = {
      from: r.label, task, pay: Math.round(payFor(task.difficulty.id, this.ctx.level.id) * 1.5),
      ringsUntil: this.ctx.clock.now + this.time(RULES.calls.ringFor),
      text: urgentCallText(r, task.feature),
    };
    this.ringTimer = this.ctx.clock.after(this.time(RULES.calls.ringFor), () => this.expire());
    this.ctx.bus.emit('changed', undefined);
  }

  /** ingen tog telefonen: er man midt i en opgave, venter kunden, til man er færdig */
  private expire(): void {
    if (!this.ringing) return;
    if (!this.ctx.screenBusy()) return this.ringing.onHold ? this.lastChance() : this.missed();
    this.ringTimer = this.ctx.clock.after(1000, () => this.expire());
    if (this.ringing.onHold) return;
    this.ringing.onHold = true;
    this.ctx.bus.emit('changed', undefined);
  }

  private lastChance(): void {
    const call = this.ringing!, ms = this.time(RULES.calls.hold);
    call.onHold = false; call.ringsUntil = this.ctx.clock.now + ms;
    this.ringTimer = this.ctx.clock.after(ms, () => this.expire());
    this.ctx.bus.emit('changed', undefined);
  }

  accept(): void {
    if (!this.ringing || this.ctx.screenBusy()) return;
    this.ringTimer();
    const duration = this.time(RULES.calls.solveWithin);
    this.active = { ...this.ringing, deadline: this.ctx.clock.now + duration, duration };
    this.ringing = null;
    this.stopTimer = this.ctx.clock.after(duration, () => this.fail('Tiden løb ud, og kunden lagde på.'));
    this.ctx.bus.emit('changed', undefined);
  }

  /** en SQL-funktion fra SCRUM-boardet åbner samme skærm som et opkald, men uden telefon */
  startBoard(item: SqlItem): void {
    const duration = this.time(RULES.calls.solveWithin);
    this.active = { from: item.from, task: item.task, pay: item.pay, ringsUntil: 0, deadline: this.ctx.clock.now + duration, duration, board: item,
      text: `Ny funktion: ${item.task.feature}.` };
    this.stopTimer = this.ctx.clock.after(duration, () => this.fail('Tiden løb ud, og funktionen blev ikke leveret.'));
    this.ctx.bus.emit('changed', undefined);
  }

  /** til sprint review */
  readonly stats = { solved: 0, failed: 0, missed: 0, hungUp: 0 };

  decline(): void { if (this.ringing) this.missed(); }

  submit(sql: string): GradeResult | undefined {
    const call = this.active;
    if (!call) return;
    const r = this.grade(call.task, sql);
    call.lastResult = r;
    if (r.correct) {
      this.end();
      const c = this.ctx.company, board = call.board, pay = Math.round(call.pay * this.ctx.bonus.newsBoost), answer = { yours: sql.trim(), right: call.task.solution, code: true, sql: true };
      c.earn(pay); c.ship(RULES.linesShipped[call.task.difficulty.id]);
      c.changeSatisfaction(this.ctx.bonus.satisfactionGain(board ? RULES.satisfaction.taskCorrect : RULES.satisfaction.callSolved));
      this.ctx.scoreCorrect(); this.ctx.score.hit();
      if (board) this.onBoard(board, true); else this.stats.solved++;
      this.ctx.bus.emit('result', board
        ? { correct: true, title: 'Funktionen er leveret', text: `${call.from.split(",")[0]} er glad. »${call.task.featureTitle}« er i produktion og flyttet til DONE.`, amount: pay, answer }
        : { correct: true, title: 'Opgaven er løst', text: `${call.from.split(",")[0]} er glad. Rettelsen er i produktion, og alle kan arbejde videre.`, amount: pay, answer });
    }
    this.ctx.bus.emit('changed', undefined);
    return r;
  }

  hangUp(): void {
    if (this.active?.board) this.fail('Du afbrød opgaven.');
    else if (this.active) this.fail('Du lagde på midt i samtalen. Det er Bilabonnement ikke glade for.', RULES.satisfaction.callHungUp, 'hungUp');
  }

  private missed(): void {
    const from = this.ringing?.from;
    this.ringTimer(); this.ringing = null; this.stats.missed++;
    this.ctx.company.changeSatisfaction(RULES.satisfaction.callMissed);
    this.ctx.bus.emit('result', { correct: false, title: 'Ubesvaret opkald', text: `${from?.split(",")[0]} kunne ikke få fat i dig.`, quiet: true });
    this.ctx.bus.emit('changed', undefined);
  }

  private fail(text: string, satisfaction: number = RULES.satisfaction.callFailed, kind: 'failed' | 'hungUp' = 'failed'): void {
    const call = this.active!, board = call.board;
    this.end(); this.ctx.score.miss('SQL');
    if (!board) this.stats[kind]++;
    this.ctx.company.changeSatisfaction(board ? RULES.satisfaction.taskTimeout : satisfaction);
    if (board) this.onBoard(board, false);
    this.ctx.bus.emit('result', { correct: false, title: board ? 'Funktionen blev ikke leveret – den skal laves om' : 'Opkaldet mislykkedes', text, answer: { right: call.task.solution, code: true, sql: true } });
    this.ctx.bus.emit('changed', undefined);
  }

  private time(ms: number): number { return levelTime(ms, this.ctx.level); }

  private end(): void {
    if (this.active) this.ctx.bus.emit('taskFinished', { on: this.active });
    this.stopTimer(); this.active = null;
  }
}
