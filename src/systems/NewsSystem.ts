import { MINUTE, RULES } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { NewsItem } from '../model/types';
import { L } from '../i18n';

/** Gode avisartikler: 2 pr. level. De giver et boost til indtjeningen, kassen eller tilfredsheden. */
export class NewsSystem {
  /** den seneste artikel; vises i avis-tickeren */
  current: NewsItem | null = null;
  boostUntil = 0;
  /** hvilket boost der kører: ekstra indtjening eller eufori (ekstra tilfredshed) */
  boostKind: 'boost' | 'euphoria' = 'boost';
  boostFactor = 1;
  private left: NewsItem[];
  private stopBoost: () => void = () => {};

  constructor(private ctx: GameContext, items: NewsItem[], private rng: () => number = Math.random) {
    this.left = [...items];
    const { perLevel, window: [from, to] } = RULES.news, length = ctx.level.durationMinutes * MINUTE;
    for (let i = 0; i < perLevel; i++) {
      const slot = (to - from) / perLevel;
      ctx.clock.after(length * (from + slot * (i + rng())), () => this.publish());
    }
  }

  get boosted(): boolean { return this.ctx.clock.now < this.boostUntil; }

  publish(): void {
    if (!this.left.length) return;
    const item = this.left.splice(Math.floor(this.rng() * this.left.length), 1)[0];
    this.current = item;
    const r = RULES.news, min = r.boostFor / MINUTE;
    let effect: string, gain: string;
    if (item.effect === 'satisfaction') {
      this.ctx.company.changeSatisfaction(r.satisfaction);
      effect = L(`Bilabonnement er glade for omtalen: +${r.satisfaction} % tilfredshed.`, `Bilabonnement is happy about the coverage: +${r.satisfaction}% satisfaction.`);
      gain = L(`+${r.satisfaction}% tilfredshed`, `+${r.satisfaction}% satisfaction`);
    } else {
      // et boost i en periode: ekstra indtjening, eller eufori, hvor al tilfredshed tæller ekstra
      this.cancel();
      const factor = item.effect === 'boost' ? r.boostFactor : item.factor ?? 1.5;
      if (item.effect === 'boost') this.ctx.bonus.newsBoost = factor; else this.ctx.bonus.euphoria = factor;
      this.boostKind = item.effect; this.boostFactor = factor;
      this.boostUntil = this.ctx.clock.now + r.boostFor;
      this.stopBoost = this.ctx.clock.after(r.boostFor, () => { this.cancel(); this.ctx.bus.emit('changed', undefined); });
      const pct = Math.round((factor - 1) * 100);
      gain = `+${pct}% ${item.effect === 'boost' ? L('indtjening', 'earnings') : L('tilfredshed', 'satisfaction')} ${min} min.`;
      effect = item.effect === 'boost' ? L(`Alle opgaver og teamet tjener ${pct} % mere i ${min} min.`, `All tasks and the team earn ${pct}% more for ${min} min.`)
        : factor >= 2 ? L(`Hele Bilabonnement er i ekstase over forsiden! De næste ${min} min giver alt, hvad du løser, ${pct} % mere tilfredshed.`, `All of Bilabonnement is ecstatic about the front page! For the next ${min} min everything you solve gives ${pct}% more satisfaction.`)
        : L(`Der er euforisk stemning hos Bilabonnement efter artiklen. De næste ${min} min giver alt, hvad du løser, ${pct} % mere tilfredshed.`, `The mood at Bilabonnement is euphoric after the article. For the next ${min} min everything you solve gives ${pct}% more satisfaction.`);
    }
    this.ctx.bus.emit('news', { item, effect, gain });
    this.ctx.bus.emit('changed', undefined);
  }

  /** stopper boostet (bruges, når AI-krakket starter) */
  cancel(): void { this.stopBoost(); this.stopBoost = () => {}; this.ctx.bonus.newsBoost = 1; this.ctx.bonus.euphoria = 1; this.boostUntil = 0; }
}
