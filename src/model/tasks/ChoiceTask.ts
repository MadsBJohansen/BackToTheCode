import { Task } from './Task';
import type { Difficulty } from '../types';
import type { CodeExample } from '../../ui/code';

export interface ChoiceData {
  id: string; difficultyId: number; title: string; explanation: string;
  /** options[0] er altid det rigtige svar; spillet blander rækkefølgen */
  options: string[];
  question?: string;
  /** hackerangreb: hvad hackeren gør */
  attack?: string;
  /** en tabel eller et skema, der skal normaliseres */
  table?: string;
  code?: CodeExample;
}

/** Multiple choice: hackerangreb og trinene i AI-krakket. */
export class ChoiceTask extends Task {
  readonly kind = 'choice';

  constructor(readonly data: ChoiceData, difficulty: Difficulty) { super(data.id, difficulty, data.title); }

  get options(): string[] { return this.data.options; }
  get explanation(): string { return this.data.explanation; }
  get correctOption(): string { return this.data.options[0]; }
  isCorrect(option: number): boolean { return option === 0; }

  /** en tilfældig rækkefølge af svarmulighederne (indeks i options) */
  shuffled(rng: () => number = Math.random): number[] {
    const order = this.options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return order;
  }
}
