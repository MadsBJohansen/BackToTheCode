import { EventBus } from './EventBus';
import { InvestorHintSystem } from '../systems/InvestorHintSystem';
import { ShareholderSystem } from '../systems/ShareholderSystem';
import type { Role } from '../model/Role';
import { GameClock } from './GameClock';
import type { GameContext, GameEvents } from './GameContext';
import { questionSender, requestersFor, type Requester } from '../model/Requester';
import { RULES, SECOND, withMode, type Improvement, type Mode } from '../config/rules';
import { Company } from '../model/Company';
import { Staff } from '../model/Staff';
import { Bonuses } from '../model/Bonuses';
import { Score } from '../model/Score';
import type { LevelConfig } from '../model/types';
import type { TaskRepository } from '../repository/TaskRepository';
import { TaskPicker } from '../systems/TaskPicker';
import { TaskSystem } from '../systems/TaskSystem';
import { CallSystem, type SqlGrader } from '../systems/CallSystem';
import { MailSystem } from '../systems/MailSystem';
import { JakobSystem } from '../systems/JakobSystem';
import { HiringSystem } from '../systems/HiringSystem';
import { PayrollSystem } from '../systems/PayrollSystem';
import { TeamSystem } from '../systems/TeamSystem';
import { SprintSystem, type SprintReview } from '../systems/SprintSystem';
import { RequestSystem } from '../systems/RequestSystem';
import { LeaderAdviceSystem } from '../systems/LeaderAdviceSystem';
import { HackerSystem } from '../systems/HackerSystem';
import { NewsSystem } from '../systems/NewsSystem';
import { InvestorSystem } from '../systems/InvestorSystem';
import { CrashSystem } from '../systems/CrashSystem';
import { L } from '../i18n';

export type GameState = 'playing' | 'won' | 'lost';
/** det, der følger med til næste level */
export interface Carry { company: Company; staff: Staff; improvement?: Improvement; }

/** Controller for ét level: opretter systemerne og afgør, om levelet er vundet eller tabt. */
export class Game {
  readonly clock = new GameClock();
  readonly bus = new EventBus<GameEvents>();
  readonly company: Company;
  readonly staff: Staff;
  readonly tasks: TaskSystem;
  readonly calls: CallSystem;
  readonly mails: MailSystem;
  readonly jakob: JakobSystem;
  readonly hiring: HiringSystem;
  readonly payroll: PayrollSystem;
  readonly team: TeamSystem;
  readonly sprint: SprintSystem;
  readonly shareholders: ShareholderSystem;
  readonly investorHints: InvestorHintSystem;
  readonly requests: RequestSystem;
  /** sat, når alle tasks er løst og sprint review vises */
  sprintReview: SprintReview | null = null;
  /** forbedringen, der blev valgt i retrospective; følger med til næste level */
  improvement?: Improvement;
  readonly advisors: LeaderAdviceSystem;
  readonly hacker: HackerSystem;
  readonly news: NewsSystem;
  readonly investors: InvestorSystem;
  /** AI-krakket findes kun i level 5 */
  readonly crash: CrashSystem | null;
  /** kassen, da krakket startede; bruges, hvis man prøver krakket igen */
  crashCash = 0;
  correct = 0;
  private inCrisis = false;
  state: GameState = 'playing';
  readonly departments;

  readonly level: LevelConfig;
  readonly mode: Mode;
  readonly role?: Role;
  readonly bonus: Bonuses;
  readonly score = new Score();

  constructor(level: LevelConfig, repo: TaskRepository, grade: SqlGrader,
              people: { senders: string[]; callers?: string[]; requesters?: Requester[] }, carry?: Carry,
              opts: { crashOnly?: boolean; rng?: () => number; mode?: Mode; role?: Role } = {}) {
    this.role = opts.role;
    this.mode = opts.mode ?? 'medium';
    this.level = level = withMode(level, this.mode);
    const rng = opts.rng ?? Math.random;
    this.departments = repo.departments();
    this.company = carry?.company ?? new Company();
    // nyt level, ny start hos Bilabonnement (retro: ny kaffemaskine giver lidt ekstra)
    this.company.satisfaction = RULES.satisfaction.start + (carry?.improvement === 'coffee' ? RULES.retro.coffeeSatisfaction : 0);
    this.staff = carry?.staff ?? new Staff();
    this.staff.weakUntil.clear();
    this.bonus = new Bonuses(this.staff, carry?.improvement, opts.role);
    const ctx: GameContext = {
      clock: this.clock, bus: this.bus, company: this.company, staff: this.staff, bonus: this.bonus, score: this.score, level,
      picker: new TaskPicker(repo, level, rng, opts.role),
      scoreCorrect: () => { this.correct++; },
      correct: () => this.correct,
      screenBusy: () => !!(this.tasks.active || this.calls.active || this.hacker.busy || this.investors.busy || this.crash?.active),
    };
    this.jakob = new JakobSystem(level.id, () => this.clock.now, () => this.company.changeSatisfaction(RULES.satisfaction.askJakob));
    this.jakob.isCto = this.staff.cto;
    this.bus.on('taskFinished', ({ on }) => this.jakob.taskFinished(on));
    this.tasks = new TaskSystem(ctx, rng);
    const requesters = people.requesters ?? requestersFor(level.id);
    this.calls = new CallSystem(ctx, grade, requesters, rng, (item, ok) => this.tasks.sqlDone(item, ok));
    this.tasks.startSql = item => this.calls.startBoard(item);
    this.mails = new MailSystem(ctx, people.senders, rng, t => questionSender(requesters, rng, t.topic.id).label);
    this.hiring = new HiringSystem(ctx, this.jakob);
    // teamet arbejder før lønnen udbetales på samme lønningsdag (timere i samme øjeblik kører i oprettelsesrækkefølge)
    this.team = new TeamSystem(ctx, () => this.mails.receive(L('Bilabonnement (bug fra Gustav)', 'Bilabonnement (bug from Gustav)')), rng);
    this.payroll = new PayrollSystem(ctx);
    this.advisors = new LeaderAdviceSystem(ctx, this.team);
    this.hacker = new HackerSystem(ctx, repo.hackTasks(), rng);
    this.news = new NewsSystem(ctx, repo.news(level.id), rng);
    this.investors = new InvestorSystem(ctx, repo.sqlTasks({ source: 'investor' }), grade,
      { payroll: () => this.payroll.monthly, rescued: () => { this.payroll.negativePaydays = 0; } }, rng);
    this.shareholders = new ShareholderSystem(ctx, this.mails);
    this.investorHints = new InvestorHintSystem(ctx.company);
    this.requests = new RequestSystem(ctx, this.mails, this.tasks, this.team, repo.requests(), requesters, opts.role, rng);
    this.sprint = new SprintSystem(ctx, { tasks: this.tasks, calls: this.calls, mails: this.mails, hacker: this.hacker, requests: this.requests });
    this.crash = level.id === 5 ? new CrashSystem(ctx, repo.crashSteps(), grade, (won, reason) => this.end(won, reason), rng) : null;
    this.clock.every(SECOND / 4, () => this.checkEnd());
    this.bus.on('changed', () => this.checkEnd());
    if (opts.crashOnly && this.crash) this.startCrash();
    else this.tasks.plan(level.sprintTasks);   // sprint planning: Product Owner lægger sprintens tasks på boardet
  }

  /** kun AI-krakket har en tid, der løber ud; et almindeligt level vindes med et tomt SCRUM-board */
  get timeLeft(): number { return this.crash?.active ? Math.max(0, this.crash.deadline - this.clock.now) : 0; }
  /** tid brugt i levelet */
  get elapsed(): number { return this.clock.now; }
  get carry(): Carry { return { company: this.company, staff: this.staff, improvement: this.improvement }; }

  private checkEnd(): void {
    if (this.state !== 'playing' || this.crash?.active) return;   // krakket afgør selv, hvordan det ender
    // krise: én advarsel, hver gang tilfredsheden falder under grænsen
    const crisis = this.company.satisfaction < RULES.satisfaction.crisisBelow && !this.company.hasLostClient;
    if (crisis && !this.inCrisis) { this.inCrisis = true; this.bus.emit('crisis', undefined); }
    else if (!crisis && this.company.satisfaction >= RULES.satisfaction.crisisBelow) this.inCrisis = false;
    if (this.sprintReview) return;   // venter på, at spilleren har været igennem review og retrospective
    if (this.tasks.allDone) { this.sprintReview = this.sprint.review(); this.bus.emit('sprintDone', this.sprintReview); }
    else if (this.company.hasLostClient) this.end(false, L('Tilfredsheden hos Bilabonnement ramte 0 %. Ledelsen har mistet al tillid til dig, og du er fyret.', `Satisfaction at Bilabonnement hit 0%. Management has lost all confidence in you, and you're fired.`), true);
    else if (this.payroll.negativePaydays >= RULES.bankruptAfterNegativePaydays && !this.investors.offer) this.end(false, L('Firmaet gik konkurs. Egen kapital var i minus på to lønningsdage i træk.', 'The company went bankrupt. Your equity was negative on two paydays in a row.'));
  }

  /** retrospective er slut: Product Owners bonus udbetales, forbedringen gemmes, og levelet er klaret (eller krakket starter) */
  finishSprint(improvement: Improvement): void {
    if (this.state !== 'playing' || !this.sprintReview || this.crash?.active) return;
    this.company.earn(this.sprintReview.bonus);
    this.improvement = improvement;
    if (this.crash && !this.crash.done) this.startCrash();
    else this.end(true, L(`Sprinten er i mål: alle ${this.tasks.completed} tasks er løst.`, `The sprint is done: all ${this.tasks.completed} tasks are solved.`));
  }

  /** level 5 er nået: alt andet stopper, og AI-krakket begynder */
  private startCrash(): void {
    this.clock.clear();
    this.calls.ringing = null;
    this.hacker.cancel(); this.investors.cancel(); this.news.cancel();
    this.staff.weakUntil.clear();
    this.crashCash = this.company.cash;
    this.crash!.start();
  }

  private end(won: boolean, reason: string, fired = false): void {
    this.state = won ? 'won' : 'lost';
    this.clock.clear();
    this.bus.emit('levelEnded', { won, reason, fired });
  }
}
