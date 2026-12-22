import { RULES } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import type { MailSystem, InvestorMail } from './MailSystem';
import { L } from '../i18n';

/** Jannick (level 2) og Jaron (level 3) sender et tilbud på mail. Man kan tage imod det eller sige nej. */
export class ShareholderSystem {
  constructor(private ctx: GameContext, private mails: MailSystem) {
    const scale = ctx.level.timeScale ?? 1;
    for (const [who, o] of Object.entries(RULES.shareholders) as [InvestorMail['investor'], typeof RULES.shareholders.jannick][]) {
      if (o.level !== ctx.level.id || ctx.company.offered.includes(who)) continue;
      ctx.clock.after(o.at * scale, () => {
        ctx.company.offered.push(who);
        this.mails.investorOffer(who, o.amount, o.share);
      });
    }
  }

  private find(id: number): InvestorMail | undefined {
    const m = this.mails.mails.find(x => x.id === id);
    return m && m.kind === 'investor' && !m.answered ? m : undefined;
  }

  accept(id: number): void {
    const m = this.find(id);
    if (!m) return;
    m.answered = true; m.accepted = true;
    this.ctx.company.inject(m.amount);
    this.ctx.company.stakes[m.investor] = m.share;
    this.ctx.bus.emit('result', { correct: true, title: L(`${m.from} investerer!`, `${m.from} is investing!`), amount: m.amount,
      text: L(`${m.from} får ${Math.round(m.share * 100)} % af overskuddet hver måned resten af spillet.`, `${m.from} gets ${Math.round(m.share * 100)}% of the profit every month for the rest of the game.`) });
    this.ctx.bus.emit('changed', undefined);
  }

  decline(id: number): void {
    const m = this.find(id);
    if (!m) return;
    m.answered = true; m.accepted = false;
    this.ctx.bus.emit('result', { correct: false, quiet: true, title: L(`${m.from} fik et nej`, `${m.from} got a no`),
      text: L('Tilbuddet kommer ikke igen. Du beholder hele overskuddet, men også alle udgifterne.', `The offer won't come back. You keep all the profit, but also all the expenses.`) });
    this.ctx.bus.emit('changed', undefined);
  }
}
