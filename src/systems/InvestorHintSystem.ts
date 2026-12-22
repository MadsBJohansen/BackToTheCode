import type { Company } from '../model/Company';
import { FixTask } from '../model/tasks/FixTask';
import type { StatementTask } from '../model/tasks/StatementTask';
import { investorHints as hints } from '../data';

export type HintInvestor = 'jannick' | 'jaron';
type HintBook = { fallback: string[]; concepts: Record<string, string[]>; tasks?: Record<string, string> };
const BOOK = hints as Record<HintInvestor, HintBook>;
export const HINT_NAMES: Record<HintInvestor, string> = { jannick: 'Jannick', jaron: 'Jaron' };

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * Investorerne hjælper med et lille hint – aldrig løsningen.
 * Jannick hjælper med programmering (Java-opgaver og rettelser af Java-kode), Jaron med systemudvikling og it og forretning.
 * Man får hintet, så længe investoren har en andel i firmaet, én gang pr. opgave.
 */
export class InvestorHintSystem {
  private usedOn = new Set<object>();

  constructor(private company: Company) {}

  /** hvem der kan give et hint til opgaven (kun hvis han er investor) */
  investorFor(task: StatementTask | FixTask): HintInvestor | undefined {
    const who: HintInvestor | undefined = task instanceof FixTask
      ? (task.data.lang === 'java' ? 'jannick' : undefined)
      : task.topic.id === 'prog' ? 'jannick' : task.topic.id === 'su' || task.topic.id === 'ito' ? 'jaron' : undefined;
    return who && this.company.stakes[who] ? who : undefined;
  }

  canHelp(on: object, task: StatementTask | FixTask): boolean { return !!this.investorFor(task) && !this.usedOn.has(on); }

  /** hintet er det samme hver gang for samme opgave */
  hint(on: object, task: StatementTask | FixTask): { who: HintInvestor; text: string } | null {
    const who = this.investorFor(task);
    if (!who || this.usedOn.has(on)) return null;
    this.usedOn.add(on);
    const book = BOOK[who], list = book.concepts[task.title] ?? book.fallback;
    return { who, text: book.tasks?.[task.id] ?? list[hash(task.id) % list.length] };
  }
}
