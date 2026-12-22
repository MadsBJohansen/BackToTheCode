import { RULES } from '../config/rules';
import { pickRequester, requestMailText, sqlMailText, type Requester } from '../model/Requester';
import { NO_ROLE_REQUESTS, ROLES, type Role } from '../model/Role';
import type { GameContext } from '../core/GameContext';
import { LEADERS } from '../model/Staff';
import type { MailSystem, RequestMail } from './MailSystem';
import type { TaskSystem } from './TaskSystem';
import type { TeamSystem } from './TeamSystem';
import { L } from '../i18n';

export interface RequestText { title: string; text: string; }
/** et ønske fra en afdeling: task er den afdeling (database, backend, frontend, analysis), opgaven hører til */
export interface DeptRequest extends RequestText { dept: string; task: string; }
export interface RequestData { po: DeptRequest[]; leaders: Record<string, RequestText[]>; }

/**
 * Ønsker om nye tasks kommer som mails fra Product Owner og fra de ansatte ledere.
 * Man kan tilføje dem til boardet (hvis der er plads) eller afvise dem – det koster dyrt på tilfredsheden,
 * og en afvist leder bliver sur.
 */
export class RequestSystem {
  readonly stats = { accepted: 0, rejected: 0 };

  constructor(private ctx: GameContext, private mails: MailSystem, private tasks: TaskSystem, private team: TeamSystem,
              private data: RequestData, private requesters: Requester[], private role?: Role,
              private rng: () => number = Math.random) {
    const r = RULES.requests, scale = (ctx.level.timeScale ?? 1) * ctx.bonus.mailInterval;
    ctx.clock.every(r.every * scale, () => this.send(), r.first * scale);
  }

  send(): void {
    const leaders = LEADERS.filter(l => this.ctx.staff.has(l.id));
    const fromLeader = leaders.length && this.rng() >= RULES.requests.poShare;
    const pick = <T>(list: T[]) => list[Math.floor(this.rng() * list.length)];
    if (fromLeader) {
      const l = pick(leaders), req = pick(this.data.leaders[l.id]);
      this.mails.request(l.name, req.title, req.text, l.id, l.departmentId);
    } else if (this.rng() < (this.role ? ROLES[this.role].requests : NO_ROLE_REQUESTS).sql) {
      // en ny funktion, hvor man skal finde noget i databasen: kommer som mail og lægges på boardet, hvis man siger ja
      const t = this.ctx.picker.callTask(), r = pickRequester(this.requesters, this.rng, t.depts);
      this.mails.request(r.label, t.featureTitle, sqlMailText(r, t.feature, Math.floor(this.rng() * 3)), undefined, undefined, t);
    } else {
      // et ønske fra en afdeling; rollen styrer, hvilken slags opgave (fx HTML/CSS til Designeren) der foretrækkes
      const prefer = (this.role ? ROLES[this.role].requests : NO_ROLE_REQUESTS).prefer;
      const wanted = prefer && this.rng() < prefer[1] ? this.data.po.filter(q => q.task === prefer[0]) : this.data.po;
      const req = pick(wanted.length ? wanted : this.data.po);
      const r = pickRequester(this.requesters, this.rng, [req.dept]);
      this.mails.request(r.label, req.title, requestMailText(r, req.text), undefined, req.task);
    }
  }

  accept(id: number): void {
    const m = this.find(id);
    if (!m || !(m.sql ? this.tasks.addSql(m.from, m.sql) : this.tasks.add(m.from, m.title, m.departmentId))) return;
    m.answered = true; m.accepted = true;
    this.stats.accepted++;
    this.ctx.bus.emit('result', { correct: true, quiet: true, title: L('Ny task på boardet', 'New task on the board'), text: L(`»${m.title}« fra ${m.from.split(",")[0]} er lagt i TO DO.`, `"${m.title}" from ${m.from.split(",")[0]} has been added to TO DO.`) });
    this.ctx.bus.emit('changed', undefined);
  }

  reject(id: number): void {
    const m = this.find(id);
    if (!m) return;
    m.answered = true; m.accepted = false;
    this.stats.rejected++;
    const costs = this.ctx.bonus.effects.rejectCosts;   // projektlederen kan afvise gratis
    if (costs) this.ctx.company.changeSatisfaction(RULES.requests.rejectSatisfaction);
    // en afvist leder bliver sur: hans svaghed kommer helt sikkert frem inden for 10 minutter
    const who = costs ? m.leader : undefined;
    if (who) this.ctx.clock.after(this.rng() * RULES.requests.leaderWeaknessWithin, () => {
      if (this.ctx.staff.has(who)) this.team.triggerWeakness(who, RULES.weakness.lasts, L('Han er stadig sur over, at du afviste hans ønske. ', 'He is still upset that you rejected his request. '));
    });
    this.ctx.bus.emit('result', { correct: false, quiet: true, title: L('Ønske afvist', 'Request rejected'), text: `${L(`Du afviste »${m.title}« fra ${m.from}.`, `You rejected "${m.title}" from ${m.from}.`)}${costs ? L(' Det kostede tilfredshed hos Bilabonnement.', ' It cost satisfaction at Bilabonnement.') : L(' Som projektleder kan du sige nej uden at det koster noget.', ' As project manager you can say no without it costing anything.')}` });
    this.ctx.bus.emit('changed', undefined);
  }

  private find(id: number): RequestMail | undefined {
    const m = this.mails.mails.find(x => x.id === id);
    return m && m.kind === 'request' && !m.answered ? m : undefined;
  }
}
