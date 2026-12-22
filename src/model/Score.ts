import { RULES } from '../config/rules';

/** Spillerens egen indsats i levelet: rigtige i træk, karakteren fra censor og det, man skal øve mere. */
export class Score {
  /** rigtige svar i træk lige nu, og den længste række i levelet */
  streak = 0;
  best = 0;
  right = 0;
  /** emnet for hvert forkerte svar */
  readonly wrong: string[] = [];

  hit(): void { this.right++; this.best = Math.max(this.best, ++this.streak); }
  miss(topic: string): void { this.wrong.push(topic); this.streak = 0; }

  /** ekstra betaling for næste opgave: +10 % pr. rigtigt svar i træk fra det andet, højst +50 % */
  get bonus(): number { return Math.min(RULES.streak.max, Math.max(0, this.streak - 1) * RULES.streak.step); }

  get total(): number { return this.right + this.wrong.length; }

  /** karakter efter 7-trinsskalaen ud fra andelen af rigtige svar */
  get grade(): { mark: string; text: string } {
    const share = this.total ? this.right / this.total : 0;
    const [, mark, text] = RULES.grades.find(([min]) => share >= min)!;
    return { mark, text };
  }

  /** de højst 3 emner, der gik galt flest gange */
  get practice(): string[] {
    const n = new Map<string, number>();
    this.wrong.forEach(t => n.set(t, (n.get(t) ?? 0) + 1));
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  }
}
