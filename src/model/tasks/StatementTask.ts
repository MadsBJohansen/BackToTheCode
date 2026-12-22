import { Task } from './Task';
import type { Difficulty, Topic } from '../types';
import type { CodeExample } from '../../ui/code';

export interface StatementData {
  id: string; topicId: string; difficultyId: number; title: string; question: string;
  options: string[]; explanation: string; wrongExplanations?: (string | null)[];
  optionsAreSql?: boolean; code?: CodeExample;
  /** spørgsmål fra myndighederne (kun i mails) */
  authority?: 'datatilsynet' | 'skat';
}

/**
 * Et spørgsmål med 3 svar. options[0] er altid det rigtige svar; spillet blander rækkefølgen.
 */
export class StatementTask extends Task {
  readonly kind = 'statement';

  constructor(private readonly data: StatementData, difficulty: Difficulty, readonly topic: Topic) {
    super(data.id, difficulty, data.title);
  }

  get question(): string { return this.data.question; }
  get authority(): StatementData['authority'] { return this.data.authority; }
  get optionCount(): number { return this.data.options.length; }
  get optionsAreSql(): boolean { return !!this.data.optionsAreSql; }
  /** kodeeksempel fra Bilabonnement-projektet, som spørgsmålet handler om */
  get code(): CodeExample | undefined { return this.data.code; }

  claim(optionIndex: number): string { return this.data.options[optionIndex]; }

  isTrue(optionIndex: number): boolean { return optionIndex === 0; }

  explanation(optionIndex: number): string {
    return this.data.wrongExplanations?.[optionIndex] ?? this.data.explanation;
  }
}
