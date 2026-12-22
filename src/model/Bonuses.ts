import { RULES, SECOND, type Improvement } from '../config/rules';
import type { Staff } from './Staff';
import { NO_ROLE, ROLES, type Role } from './Role';

/** Ledernes styrker, regnet ud fra hvem der er ansat lige nu. */
export class Bonuses {
  /** avis-boost: sættes af NewsSystem, mens en god artikel er i bladet */
  newsBoost = 1;
  /** eufori efter en stor forside: al tilfredshed, man tjener, ganges med dette (1,5 eller 2) i en periode */
  euphoria = 1;

  /** forbedringen fra sidste retrospective */
  constructor(private staff: Staff, readonly improvement?: Improvement, readonly role?: Role) {}

  /** rollens fordele og ulemper (neutrale uden rolle) */
  get effects() { return (this.role ? ROLES[this.role] : NO_ROLE).effects; }

  /** opgaver i en afdeling med en leder betaler mere */
  payFactor(departmentId: string): number {
    return (1 + (this.staff.leaderOf(departmentId) ? RULES.strengths.topicPayBoost : 0)) * this.newsBoost;
  }

  /** Gustav er hurtig: mere tid til hver opgave */
  get extraAnswerMs(): number {
    return (this.staff.has('gustav') ? RULES.strengths.gustavExtraSeconds * SECOND : 0) + (this.improvement === 'focus' ? RULES.retro.focusSeconds * SECOND : 0);
  }

  /** retro: parprogrammering halverer, hvad en forkert task koster */
  get wrongCostFactor(): number { return this.improvement === 'pair' ? RULES.retro.pairWrongShare : 1; }

  /** retro: færre møder giver længere mellem mails */
  get mailInterval(): number { return this.improvement === 'meetings' ? RULES.retro.fewerMeetings : 1; }

  /** Rasmus er god til folk: opkald og mails giver mere tilfredshed */
  satisfactionGain(delta: number): number {
    return delta > 0 ? delta * (this.staff.has('rasmus') ? 1 + RULES.strengths.rasmusSatisfactionBoost : 1) * this.effects.gain * this.euphoria : delta;
  }

  /** Mads har sans for detaljer: fejl i database-opgaver bliver fanget, før de koster penge */
  wrongIsFree(departmentId: string): boolean { return departmentId === 'database' && this.staff.has('mads'); }
}
