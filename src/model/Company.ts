import { RULES } from '../config/rules';

/** Firmaets tilstand: penge, tilfredshed hos Bilabonnement og shippet kode. */
export class Company {
  cash = RULES.startCash;
  satisfaction = RULES.satisfaction.start;
  linesShipped = 0;

  /** hvem der har investeret, og hvor stor en andel af overskuddet de får (0,1 = 10 %) */
  stakes: Record<string, number> = {};
  /** investorer, der allerede har fremsat deres tilbud (så det kun kommer én gang) */
  offered: string[] = [];
  /** månedens regnskab: bruges til at finde overskuddet, som investorerne får en andel af */
  private income = 0;
  private expense = 0;

  earn(amount: number): void { this.cash += amount; this.income += amount; }
  spend(amount: number): void { this.cash -= amount; this.expense += amount; }
  /** kapitalindsprøjtning er ikke indtjening, så investoren får ikke andel af sin egen indbetaling */
  inject(amount: number): void { this.cash += amount; }

  get investorShare(): number { return Object.values(this.stakes).reduce((a, b) => a + b, 0); }

  /** lukker måneden: giver overskuddet og nulstiller regnskabet */
  closeMonth(): number {
    const profit = this.income - this.expense;
    this.income = this.expense = 0;
    return profit;
  }

  changeSatisfaction(delta: number): void {
    this.satisfaction = Math.max(0, Math.min(RULES.satisfaction.max, this.satisfaction + delta));
  }

  ship(lines: number): void { this.linesShipped += lines; }

  get isBroke(): boolean { return this.cash < 0; }
  get hasLostClient(): boolean { return this.satisfaction <= 0; }
}
