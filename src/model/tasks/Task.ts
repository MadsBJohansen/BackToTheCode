import type { Difficulty } from '../types';

/** Fælles for alle opgaver, man kan få i spillet. */
export abstract class Task {
  constructor(
    readonly id: string,
    readonly difficulty: Difficulty,
    readonly title: string,
  ) {}

  abstract readonly kind: 'statement' | 'sql' | 'choice' | 'fix';

  get answerSeconds(): number {
    return this.difficulty.answerSeconds;
  }
}
