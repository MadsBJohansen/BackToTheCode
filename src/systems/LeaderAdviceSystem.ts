import type { FixTask } from '../model/tasks/FixTask';
import { RULES } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import { LEADERS, type LeaderId } from '../model/Staff';
import type { StatementTask } from '../model/tasks/StatementTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { TeamSystem } from './TeamSystem';
import type { ChoiceTask } from '../model/tasks/ChoiceTask';
import { choiceAdvice, sqlAdvice, statementAdvice } from './advice';
import { L } from '../i18n';

/**
 * Spørg en leder om en opgave i hans afdeling. Én gang pr. level er gratis; spørger man igen,
 * kommer hans svaghed frem i 3 min – medmindre man giver ham en engangsbonus på 40 % af månedslønnen
 * (én pr. leder pr. level). Man kan ikke fortryde. Spillet viser ikke på forhånd, om man har spurgt – det skal man selv huske.
 */
export class LeaderAdviceSystem {
  private asked = new Map<LeaderId, number>();
  private extra = new Set<LeaderId>();
  private bonused = new Set<LeaderId>();
  private usedOn = new Set<object>();

  constructor(private ctx: GameContext, private team: TeamSystem) {}

  /** lederen for opgavens afdeling, hvis han er ansat. SQL-opkald hører til database-afdelingen. */
  leaderFor(departmentId: string): { id: LeaderId; name: string } | undefined {
    const id = this.ctx.staff.leaderOf(departmentId);
    return id && LEADERS.find(l => l.id === id);
  }

  canAsk(departmentId: string, on: object): boolean { return !!this.leaderFor(departmentId) && !this.usedOn.has(on); }

  adviceForStatement(on: object, task: StatementTask | FixTask, option: number, choices?: number[]): string | null {
    return this.ask(task.topic.departmentId, on) ? statementAdvice(task, option, choices) : null;
  }

  adviceForSql(on: object, task: SqlTask): string | null {
    return this.ask('database', on) ? sqlAdvice(task) : null;
  }

  /** hackerangreb hører til backend og sikkerhed (Gustav) */
  adviceForChoice(on: object, task: ChoiceTask, departmentId = 'backend'): string | null {
    return this.ask(departmentId, on) ? choiceAdvice(task) : null;
  }

  /** true, hvis et spørgsmål nu vil udløse svagheden; så skal spilleren vælge bonus eller svaghed */
  wouldTriggerWeakness(departmentId: string): boolean {
    const l = this.leaderFor(departmentId);
    return !!l && (this.asked.get(l.id) ?? 0) >= RULES.askLeader.freePerLevel && !this.extra.has(l.id);
  }

  canBonus(id: LeaderId): boolean { return this.ctx.staff.has(id) && !this.bonused.has(id); }

  bonusFor(id: LeaderId): number {
    return Math.round(this.ctx.staff.leaderSalary(id, this.ctx.level.id) * RULES.askLeader.bonusShareOfSalary);
  }

  /** engangsbonus: trækkes fra kassen med det samme og giver ét ekstra spørgsmål uden svaghed */
  giveBonus(id: LeaderId): void {
    if (!this.canBonus(id)) return;
    this.bonused.add(id); this.extra.add(id);
    this.ctx.company.spend(this.bonusFor(id));
    this.ctx.bus.emit('changed', undefined);
  }

  private ask(departmentId: string, on: object): boolean {
    const leader = this.leaderFor(departmentId);
    if (!leader || this.usedOn.has(on)) return false;
    this.usedOn.add(on);
    const n = (this.asked.get(leader.id) ?? 0) + 1;
    this.asked.set(leader.id, n);
    if (n > RULES.askLeader.freePerLevel) {
      if (this.extra.has(leader.id)) this.extra.delete(leader.id);
      else this.team.triggerWeakness(leader.id, RULES.askLeader.weaknessFor, L(`Du har allerede spurgt ${leader.name} i dette level. `, `You have already asked ${leader.name} in this level. `));
    }
    return true;
  }
}
