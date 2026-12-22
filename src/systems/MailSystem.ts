import { RULES, levelTime, payFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { StatementTask } from '../model/tasks/StatementTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { LeaderId } from '../model/Staff';
import { L } from '../i18n';

interface MailBase { id: number; from: string; receivedAt: number; answered: boolean; }
/** et spørgsmål med 3 svar (choices er rækkefølgen af task.options) */
export interface QuestionMail extends MailBase { kind: 'question'; task: StatementTask; choices: number[]; pay: number; }
/** et ønske om en ny task på SCRUM-boardet; leader er sat, når det kommer fra en leder */
export interface RequestMail extends MailBase { kind: 'request'; title: string; text: string; leader?: LeaderId; departmentId?: string; accepted?: boolean;
  /** en ny funktion, hvor man skal finde noget i databasen med SQL */ sql?: SqlTask; }
/** en investor tilbyder kapital mod en andel af overskuddet */
export interface InvestorMail extends MailBase { kind: 'investor'; investor: 'jannick' | 'jaron'; amount: number; share: number; accepted?: boolean; }
export type Mail = QuestionMail | RequestMail | InvestorMail;

/** myndighederne spørger om deres eget område */
const AUTHORITIES: Record<string, 'datatilsynet' | 'skat'> = { Datatilsynet: 'datatilsynet', SKAT: 'skat' };

/** Spørgsmål kommer midt mellem to opkald. Ubesvarede mails tærer på tilfredsheden. */
export class MailSystem {
  mails: Mail[] = [];
  private nextId = 1;

  constructor(private ctx: GameContext, private senders: string[], private rng: () => number = Math.random,
              /** finder en afsender, der passer til spørgsmålets emne (ikke myndighederne) */ private who?: (task: StatementTask) => string) {
    const scale = (ctx.level.timeScale ?? 1) * ctx.bonus.mailInterval, every = RULES.calls.every * scale;
    ctx.clock.every(every, () => this.receive(), RULES.calls.first * scale + every / 2);
    ctx.clock.every(30_000, () => this.decay());
  }

  get unread(): Mail[] { return this.mails.filter(m => !m.answered); }

  receive(from?: string): void {
    const sender = from ?? this.senders[Math.floor(this.rng() * this.senders.length)];
    const { task } = this.ctx.picker.statement({ authority: AUTHORITIES[sender] });
    this.push({ kind: 'question', id: this.nextId++, from: from || AUTHORITIES[sender] || !this.who ? sender : this.who(task), task, choices: this.ctx.picker.choices(task),
      pay: payFor(task.difficulty.id, this.ctx.level.id), receivedAt: this.ctx.clock.now, answered: false });
  }

  /** et ønske om en ny task (se RequestSystem) */
  request(from: string, title: string, text: string, leader?: LeaderId, departmentId?: string, sql?: SqlTask): RequestMail {
    const mail: RequestMail = { kind: 'request', id: this.nextId++, from, title, text, leader, departmentId, sql, receivedAt: this.ctx.clock.now, answered: false };
    this.push(mail);
    return mail;
  }

  /** et investor-tilbud (se ShareholderSystem) */
  investorOffer(investor: 'jannick' | 'jaron', amount: number, share: number): InvestorMail {
    const mail: InvestorMail = { kind: 'investor', id: this.nextId++, from: investor === 'jannick' ? 'Jannick' : 'Jaron', investor, amount, share,
      receivedAt: this.ctx.clock.now, answered: false };
    this.push(mail);
    return mail;
  }

  /** option: indeks i opgavens options (0 er det rigtige svar) */
  answer(id: number, option: number): void {
    const mail = this.mails.find(m => m.id === id);
    if (!mail || mail.answered || mail.kind !== 'question') return;
    mail.answered = true;
    this.ctx.bus.emit('taskFinished', { on: mail });
    const correct = mail.task.isTrue(option), c = this.ctx.company, s = RULES.satisfaction;
    const pay = Math.round(mail.pay * this.ctx.bonus.newsBoost);
    if (correct) { c.earn(pay); c.changeSatisfaction(this.ctx.bonus.satisfactionGain(s.mailCorrect)); this.ctx.scoreCorrect(); }
    else c.changeSatisfaction(s.mailWrong);
    if (correct) this.ctx.score.hit(); else this.ctx.score.miss(mail.task.title);
    this.stats[correct ? 'right' : 'wrong']++;
    this.ctx.bus.emit('result', { correct, title: correct ? L('Svar sendt', 'Answer sent') : L('Forkert svar sendt', 'Wrong answer sent'), text: mail.task.explanation(option), amount: correct ? pay : undefined,
      answer: { question: mail.task.question, yours: mail.task.claim(option), right: mail.task.claim(0), code: mail.task.optionsAreSql } });
    this.ctx.bus.emit('changed', undefined);
  }

  /** til sprint review */
  readonly stats = { right: 0, wrong: 0, late: 0 };

  private push(mail: Mail): void {
    this.mails.unshift(mail);
    this.ctx.bus.emit('mailReceived', { id: mail.id });
    this.ctx.bus.emit('changed', undefined);
  }

  private decay(): void {
    const grace = levelTime(RULES.mailGrace, this.ctx.level);
    const waiting = this.unread.filter(m => m.kind !== 'investor' && this.ctx.clock.now - m.receivedAt >= grace).length;
    if (!waiting) return;
    this.stats.late = Math.max(this.stats.late, waiting);
    this.ctx.company.changeSatisfaction(waiting * RULES.satisfaction.unreadPerMinute * this.ctx.bonus.effects.unread / 2);
    this.ctx.bus.emit('changed', undefined);
  }
}
