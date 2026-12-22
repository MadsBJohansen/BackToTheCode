import type { FixTask } from '../model/tasks/FixTask';
import { RULES } from '../config/rules';
import type { StatementTask } from '../model/tasks/StatementTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { ChoiceTask } from '../model/tasks/ChoiceTask';
import { choiceAdvice, sqlAdvice, statementAdvice } from './advice';
import { L } from '../i18n';

/**
 * "Spørg Jakob".
 * Som livline: 1 gang i level 1–2, 2 i level 3–4, 3 i level 5, højst én gang pr. opgave.
 * Som CTO (kan ansættes i level 5): ingen grænse pr. level, men spørger man ham på
 * 3 opgaver i træk, går han ned med stress og kan ikke bruges i 7 minutter.
 */
export class JakobSystem {
  private usedOn = new Set<object>();
  private streak = 0;
  readonly max: number;
  left: number;
  isCto = false;
  stressedUntil = 0;

  constructor(level: number, private now: () => number = () => 0, private onUse: () => void = () => {}) { this.max = this.left = RULES.jakobPerLevel[level - 1]; }

  get stressed(): boolean { return this.now() < this.stressedUntil; }

  canHelp(on: object): boolean {
    if (this.usedOn.has(on)) return false;
    return this.isCto ? !this.stressed : this.left > 0;
  }

  adviceForStatement(on: object, task: StatementTask | FixTask, option: number, choices?: number[]): string | null {
    if (!this.use(on)) return null;
    return statementAdvice(task, option, choices) + this.stressNote();
  }

  adviceForSql(on: object, task: SqlTask): string | null {
    if (!this.use(on)) return null;
    return sqlAdvice(task) + this.stressNote();
  }

  adviceForChoice(on: object, task: ChoiceTask): string | null {
    if (!this.use(on)) return null;
    return choiceAdvice(task) + this.stressNote();
  }

  /** Kaldes, når en opgave er afsluttet. Klarede man den selv, nulstilles Jakobs stress-tæller. */
  taskFinished(on: object): void { if (!this.usedOn.has(on)) this.streak = 0; }

  private use(on: object): boolean {
    if (!this.canHelp(on)) return false;
    this.usedOn.add(on);
    this.onUse();
    if (!this.isCto) this.left--;
    else if (++this.streak >= RULES.cto.stressAfterInARow) { this.stressedUntil = this.now() + RULES.cto.stressFor; this.streak = 0; }
    return true;
  }

  private stressNote(): string {
    return this.isCto && this.stressed ? L(' …og nu går jeg ned med stress. Jeg er tilbage om 7 minutter.', ` …and now I'm going down with stress. I'll be back in 7 minutes.`) : '';
  }
}
