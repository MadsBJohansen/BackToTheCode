import { RULES, SECOND, levelTime, payFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { StatementTask } from '../model/tasks/StatementTask';
import { FixTask } from '../model/tasks/FixTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import { LEADERS, type LeaderId } from '../model/Staff';
import { L } from '../i18n';

/**
 * En task på SCRUM-boardet. StatementTask: sandt/falsk om påstanden `option`, eller multiple choice,
 * når `choices` er sat (svarene i den viste rækkefølge). FixTask: ret en linje kode.
 * from: hvem der har bedt om den (Product Owner eller en leder); redo: den skulle laves om, fordi den gik galt.
 */
export interface BacklogItem {
  id: number; task: StatementTask | FixTask; option: number; pay: number; choices?: number[];
  from: string; request?: string; redo?: boolean;
}
/** en ny funktion fra Product Owner på boardet: man finder noget i databasen med SQL */
export interface SqlItem { id: number; task: SqlTask; pay: number; from: string; redo?: boolean; }
/** en task, en leder arbejder på */
export interface LeaderJob { item: BacklogItem; deadline: number; duration: number; cancelTimer: () => void; }
export interface ActiveTask { item: BacklogItem; deadline: number; duration: number; cancelTimer: () => void; }
/** en afsluttet task, som man kan se igen */
export interface DoneTask { title: string; topic: string; correct: boolean; question: string; claim?: string; yours: string; right: string; explanation: string; }

/**
 * SCRUM-boardet. Product Owner lægger sprintens tasks på ved start, og flere kan komme til via ønsker.
 * En task er først færdig, når den er løst rigtigt: går den galt, kommer en ny i TO DO, der skal laves om.
 */
export class TaskSystem {
  backlog: BacklogItem[] = [];
  active: ActiveTask | null = null;
  /** SQL-funktioner i TO DO og den, man arbejder på i opkaldsskærmen */
  sqlBacklog: SqlItem[] = [];
  sqlWorking: SqlItem | null = null;
  /** sættes af Game: åbner SQL-skærmen til en funktion fra boardet */
  startSql: (item: SqlItem) => void = () => {};
  /** tasks, ansatte ledere arbejder på lige nu */
  readonly working = new Map<LeaderId, LeaderJob>();
  /** alle forsøg i levelet, også dem der gik galt */
  readonly done: DoneTask[] = [];
  /** tasks løst rigtigt */
  completed = 0;
  /** tasks, der gik galt og skulle laves om */
  redone = 0;
  private nextId = 1;
  private planned = false;

  constructor(private ctx: GameContext, private rng: () => number = Math.random) {}

  /** åbne tasks: TO DO + IN PROGRESS */
  get open(): number { return this.backlog.length + this.sqlBacklog.length + (this.active ? 1 : 0) + (this.sqlWorking ? 1 : 0) + this.working.size; }
  get full(): boolean { return this.open >= RULES.sprint.maxOpen; }
  /** boardet er tomt: sprinten er i mål */
  get allDone(): boolean { return this.planned && this.open === 0; }

  /** sprint planning: Product Owner lægger sprintens tasks på boardet */
  plan(count: number): void {
    for (let i = 0; i < count; i++) this.backlog.push(this.newItem('Product Owner'));
    this.planned = true;
    this.ctx.bus.emit('changed', undefined);
  }

  /** et ønske er godkendt: en ny task i TO DO. false, hvis boardet er fuldt. */
  add(from: string, request: string, departmentId?: string): boolean {
    if (this.full) return false;
    this.backlog.push(this.newItem(from, departmentId, request));
    this.ctx.bus.emit('changed', undefined);
    return true;
  }

  /** en SQL-funktion er godkendt: ny task i TO DO. false, hvis boardet er fuldt. */
  addSql(from: string, task: SqlTask): boolean {
    if (this.full) return false;
    this.sqlBacklog.push(this.newSqlItem(from, task));
    this.ctx.bus.emit('changed', undefined);
    return true;
  }

  takeSql(id: number): void {
    const item = this.sqlBacklog.find(i => i.id === id);
    if (!item || this.ctx.screenBusy()) return;
    this.sqlBacklog = this.sqlBacklog.filter(i => i !== item);
    this.sqlWorking = item;
    this.startSql(item);
  }

  /** SQL-funktionen blev løst (ok) eller opgivet/udløb: så kommer en ny i TO DO */
  sqlDone(item: SqlItem, ok: boolean): void {
    const t = item.task;
    this.sqlWorking = null;
    this.done.push({ title: t.featureTitle, topic: 'Database', correct: ok, question: t.feature, yours: ok ? L('Din SQL virkede', 'Your SQL worked') : L('(ikke løst)', '(not solved)'),
      right: t.solution, explanation: ok ? L('Funktionen er leveret og kører i produktion.', 'The feature has been delivered and is running in production.') : L(`Facit: ${t.solution}`, `Solution: ${t.solution}`) });
    if (ok) this.completed++;
    else { this.redone++; this.sqlBacklog.push({ ...this.newSqlItem(item.from, this.ctx.picker.callTask()), redo: true }); }
    this.ctx.bus.emit('changed', undefined);
  }

  take(id: number): void {
    const item = this.backlog.find(i => i.id === id);
    if (!item || this.ctx.screenBusy()) return;
    this.backlog = this.backlog.filter(i => i !== item);
    const ms = levelTime(item.task.answerSeconds * SECOND, this.ctx.level) + this.ctx.bonus.extraAnswerMs
      + (item.task instanceof FixTask ? this.ctx.bonus.effects.fixExtraSeconds * SECOND : 0);
    this.active = { item, deadline: this.ctx.clock.now + ms, duration: ms, cancelTimer: this.ctx.clock.after(ms, () => this.timeout()) };
    this.ctx.bus.emit('changed', undefined);
  }

  /** giv en task fra TO DO til en ansat leder, der ikke har travlt */
  delegate(id: number, leader: LeaderId): void {
    const item = this.backlog.find(i => i.id === id);
    if (!item || !this.ctx.staff.has(leader) || this.working.has(leader)) return;
    this.backlog = this.backlog.filter(i => i !== item);
    const ms = Math.round(levelTime(RULES.leaderWork.time, this.ctx.level) * this.ctx.bonus.effects.leaderTime);
    this.working.set(leader, { item, deadline: this.ctx.clock.now + ms, duration: ms, cancelTimer: this.ctx.clock.after(ms, () => this.finishJob(leader)) });
    this.ctx.bus.emit('changed', undefined);
  }

  private finishJob(leader: LeaderId): void {
    const job = this.working.get(leader);
    if (!job) return;
    this.working.delete(leader);
    const { item } = job, t = item.task, { company, staff } = this.ctx, w = RULES.leaderWork;
    const who = LEADERS.find(l => l.id === leader)!, own = who.departmentId === t.topic.departmentId;
    const ok = !staff.isWeak(leader, this.ctx.clock.now) && this.rng() < (own ? w.ownSuccess : w.otherSuccess);
    const pay = this.payOf(item);
    const right = t instanceof FixTask ? t.solution : t.claim(0);
    this.done.push({ title: t.title, topic: t.topic.name, correct: ok, question: t.question,
      yours: ok ? L(`${who.name} løste den`, `${who.name} solved it`) : L(`${who.name} fik den ikke til at virke`, `${who.name} couldn't get it to work`), right,
      explanation: t instanceof FixTask ? t.data.explanation : t.explanation(0) });
    if (ok) {
      this.completed++;
      company.earn(pay); company.ship(RULES.linesShipped[t.difficulty.id]);
      company.changeSatisfaction(this.ctx.bonus.satisfactionGain(RULES.satisfaction.taskCorrect)); this.ctx.scoreCorrect();
    } else {
      company.changeSatisfaction(w.failSatisfaction);
      this.redo(item);
    }
    this.ctx.bus.emit('result', { correct: ok, quiet: true, title: ok ? L(`${who.name} er færdig med »${t.title}«`, `${who.name} has finished "${t.title}"`) : L(`${who.name} fik ikke »${t.title}« til at virke`, `${who.name} couldn't get "${t.title}" to work`),
      text: ok ? L('Tasken er løst og flyttet til DONE.', 'The task is solved and moved to DONE.') : L('Den kommer tilbage i TO DO og skal laves om.', 'It goes back to TO DO and must be redone.'), amount: ok ? pay : undefined });
    this.ctx.bus.emit('changed', undefined);
  }

  /** betaling lige nu: en leder i opgavens afdeling og rigtige svar i træk giver mere */
  payOf(item: BacklogItem): number { return Math.round(item.pay * this.ctx.bonus.payFactor(item.task.topic.departmentId) * (1 + this.ctx.score.bonus)); }

  /** multiple choice: svar med et indeks i opgavens options (0 er det rigtige) */
  answerChoice(option: number): void {
    const item = this.active?.item;
    if (!item?.choices || item.task instanceof FixTask) return;
    const t = item.task, correct = t.isTrue(option);
    this.settle(correct, t.explanation(option),
      { question: t.question, yours: t.claim(option), right: t.claim(0), code: t.optionsAreSql });
  }

  /** ret koden: spillerens version af den forkerte linje */
  answerFix(line: string): void {
    const t = this.active?.item.task;
    if (!(t instanceof FixTask)) return;
    const correct = t.isCorrect(line);
    this.settle(correct, t.data.explanation,
      { question: t.question, yours: line.trim() || L('(tom)', '(empty)'), right: t.solution, code: true });
  }

  private settle(correct: boolean, explanation: string, log: Pick<DoneTask, 'question' | 'yours' | 'right'> & { code?: boolean }): void {
    const { item } = this.active!;
    const pay = this.payOf(item), dept = item.task.topic.departmentId;
    const cost = this.ctx.bonus.wrongIsFree(dept) ? 0 : Math.round(pay * RULES.wrongCostShare * this.ctx.bonus.wrongCostFactor);
    this.close();
    const { company } = this.ctx, s = RULES.satisfaction;
    this.done.push({ title: item.task.title, topic: item.task.topic.name, correct, explanation, question: log.question, yours: log.yours, right: log.right });
    if (correct) this.ctx.score.hit(); else this.ctx.score.miss(item.task.title);
    if (correct) {
      this.completed++;
      company.earn(pay); company.ship(RULES.linesShipped[item.task.difficulty.id]);
      company.changeSatisfaction(this.ctx.bonus.satisfactionGain(s.taskCorrect)); this.ctx.scoreCorrect();
    } else {
      company.spend(cost); company.changeSatisfaction(s.taskWrong);
      this.redo(item);
    }
    this.ctx.bus.emit('result', {
      correct, title: correct ? L('Rigtigt!', 'Correct!') : L('Forkert – tasken skal laves om', 'Wrong – the task must be redone'),
      text: explanation + (!correct && !cost ? L(' Mads fangede fejlen, så den kostede ingenting.', ' Mads caught the bug, so it cost nothing.') : ''),
      amount: correct ? pay : -cost || undefined, answer: log,
    });
    this.ctx.bus.emit('changed', undefined);
  }

  private timeout(): void {
    if (!this.active) return;
    const { item } = this.active, t = item.task;
    this.close();
    const explanation = t instanceof FixTask ? t.data.explanation : t.explanation(0);
    this.ctx.score.miss(t.title);
    const right = t instanceof FixTask ? t.solution : t.claim(0);
    this.done.push({ title: t.title, topic: t.topic.name, correct: false, question: t.question,
      yours: L('(tiden løb ud)', '(time ran out)'), right, explanation });
    this.ctx.company.changeSatisfaction(RULES.satisfaction.taskTimeout);
    this.redo(item);
    this.ctx.bus.emit('result', { correct: false, title: L('Tiden løb ud – tasken skal laves om', 'Time ran out – the task must be redone'), text: L('Bilabonnement venter stadig. ', 'Bilabonnement is still waiting. ') + explanation,
      answer: { question: t.question, right, code: t instanceof FixTask || t.optionsAreSql } });
    this.ctx.bus.emit('changed', undefined);
  }

  /** en task, der gik galt, kommer tilbage i TO DO med et nyt spørgsmål fra samme afdeling */
  private redo(item: BacklogItem): void {
    this.redone++;
    this.backlog.push({ ...this.newItem(item.from, item.task.topic.departmentId, item.request), redo: true });
  }

  private close(): void {
    if (this.active) this.ctx.bus.emit('taskFinished', { on: this.active.item });
    this.active?.cancelTimer();
    this.active = null;
  }

  private newSqlItem(from: string, task: SqlTask): SqlItem {
    return { id: this.nextId++, task, from, pay: Math.round(payFor(task.difficulty.id, this.ctx.level.id) * 1.5) };
  }

  private newItem(from: string, departmentId?: string, request?: string): BacklogItem {
    const id = this.nextId++, lv = this.ctx.level.id, fix = this.ctx.picker.fix(departmentId);
    if (fix) return { id, task: fix, option: 0, pay: Math.round(payFor(fix.difficulty.id, lv) * this.ctx.bonus.effects.fixPay), from, request };
    const { task, option } = this.ctx.picker.statement({ departmentId });
    return { id, task, option, pay: payFor(task.difficulty.id, lv), choices: this.ctx.picker.choices(task), from, request };
  }
}
