import { MINUTE, RULES, salaryFor } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import { LEADERS, type LeaderId } from '../model/Staff';
import { L } from '../i18n';

/** Hvad der sker med den enkelte leder, når hans svaghed slår til. `what` bruges i teksterne til spilleren. */
/** what: hvad svagheden gør · says: lederens replik, når man spørger ham igen · thanks: hans svar på en bonus */
export const WEAKNESS: Record<LeaderId, { title: string; what: string; says: string; thanks: string }> = {
  mads: { title: L('Mads er stresset', 'Mads is stressed'), what: L('Mads bliver stresset, og database-afdelingen står helt stille', 'Mads gets stressed, and the database department grinds to a halt'),
    says: L('Shit mand, mit pulsur siger jeg er stresset!', `Shit man, my heart rate monitor says I'm stressed!`), thanks: L('Okay okay, jeg skal bare lige have én kop kaffe mere og en tur på Turning Chicken, så er jeg klar igen! Nogen der vil med?', `Okay okay, I just need one more cup of coffee and a run at Turning Chicken, then I'm good to go again! Anyone want to come?`) },
  rasmus: { title: L('Rasmus snakker for meget', 'Rasmus talks too much'), what: L('Rasmus snakker for meget, så hele teamet holder snakkepause og leverer 30 % mindre', 'Rasmus talks too much, so the whole team takes a chat break and delivers 30% less'),
    says: L('Det minder mig om en sjov historie om min hund … har du fem minutter? Eller tyve?', 'That reminds me of a funny story about my dog … do you have five minutes? Or twenty?'), thanks: L('Hyggeligt! Så holder jeg snakken kort … næsten.', `Lovely! Then I'll keep the chat short … almost.`) },
  gustav: { title: L('Gustav mister tålmodigheden', 'Gustav loses his patience'), what: L('Gustav springer testene over og sender en bug i produktion. Han bliver frustreret og stopper med at arbejde', 'Gustav skips the tests and ships a bug to production. He gets frustrated and stops working'),
    says: L('Seriøst, igen?! Jeg gider ikke teste mere, jeg shipper det bare!', `Seriously, again?! I'm done testing, I'm just shipping it!`), thanks: L('Fint. Jeg tager lige en løbetur og kommer tilbage helt skarp.', `Fine. I'll go for a run and come back razor sharp.`) },
  al: { title: L('aL bruger for meget AI', 'aL uses too much AI'), what: L('aL laver kringlet AI-kode, og teamet shipper halvt så mange linjer, mens den refaktoreres', 'aL writes convoluted AI code, and the team ships half as many lines while it is being refactored'),
    says: L('Yo, chill bro. Jeg prompter bare AI\'en, den fikser det.', 'Yo, chill bro. I\'ll just prompt the AI, it\'ll fix it.'), thanks: L('Respekt, bro. Denne gang skriver jeg det selv. No cap.', `Respect, bro. This time I'll write it myself. No cap.`) },
};

/** Gustav er altid væk i 2 minutter, når han mister tålmodigheden; de andre så længe som anledningen siger */
export const weaknessDuration = (who: LeaderId, ms: number) => who === 'gustav' ? RULES.weakness.gustavLasts : ms;

/** Teamet arbejder af sig selv: indtjening og kodelinjer hver måned, plus ledernes svagheder som events. */
export class TeamSystem {
  lastMonth = { earned: 0, lines: 0, capacity: 0, demand: 0 };

  constructor(private ctx: GameContext, private onBug: () => void, private rng: () => number = Math.random) {
    ctx.clock.every(ctx.level.monthMs ?? MINUTE, () => this.work());
    const [from, to] = RULES.weakness.window, length = ctx.level.durationMinutes * MINUTE;
    ctx.clock.after(length * (from + (to - from) * rng()), () => this.weaknessEvent());
  }

  /** Beregner en måneds arbejde. Offentlig, så testene kan regne efter.
   *  Teamet fakturerer gange sin løn, men højst det, Bilabonnement har brug for (demand). */
  monthOutput(): { earned: number; lines: number; capacity: number; demand: number } {
    const { staff, level } = this.ctx, o = RULES.output, now = this.ctx.clock.now;
    let capacity = 0, lines = 0;
    for (const l of LEADERS) {
      if (l.id === 'mads' && staff.isWeak('mads', now)) continue;   // stresset: afdelingen står stille
      // Gustav stopper med at arbejde, når han er frustreret: hans afdeling kører videre uden ham
      const n = staff.employeesIn(l.departmentId), lead = staff.has(l.id) && !(l.id === 'gustav' && staff.isWeak('gustav', now));
      capacity += n * o.employee * salaryFor('employee', level.id) * (lead ? 1 + o.leaderBoostsOwnDepartment : 1)
        + (lead ? o.leader * salaryFor('leader', level.id) : 0);
      lines += n * o.lines.employee + (lead ? o.lines.leader : 0);
    }
    for (let i = 0; i < staff.outsourced; i++) {
      if (this.rng() < o.outsourcedFailChance) continue;
      capacity += o.outsourced * salaryFor('outsourced', level.id); lines += o.lines.outsourced;
    }
    if (staff.fullTeam) capacity *= 1 + o.fullTeamBoost;
    if (staff.cto) capacity *= 1 + RULES.cto.teamBoost;
    if (staff.isWeak('rasmus', now)) capacity *= 0.7;
    const demand = o.demand[level.id - 1];
    if (staff.has('al')) lines *= RULES.strengths.alLinesFactor;
    if (staff.isWeak('al', now)) lines *= 0.5;
    return { earned: Math.round(Math.min(capacity, demand) * this.ctx.bonus.newsBoost), lines: Math.round(lines),
      capacity: Math.round(capacity), demand };
  }

  private work(): void {
    if (this.ctx.staff.isEmpty) return;
    this.lastMonth = this.monthOutput();
    this.ctx.company.earn(this.lastMonth.earned);
    this.ctx.company.ship(this.lastMonth.lines);
    this.ctx.bus.emit('changed', undefined);
  }

  private weaknessEvent(): void {
    const { staff } = this.ctx, hired = LEADERS.filter(l => staff.has(l.id));
    if (!hired.length) return;
    const chance = staff.fullTeam ? RULES.weakness.chanceWithFullTeam : RULES.weakness.chance;
    if (this.rng() >= chance) return;
    this.triggerWeakness(hired[Math.floor(this.rng() * hired.length)].id, RULES.weakness.lasts);
  }

  /** svagheden slår til i `ms` og påvirker teamets arbejde (se monthOutput) */
  triggerWeakness(who: LeaderId, ms: number, why = ''): void {
    ms = weaknessDuration(who, ms);
    this.ctx.staff.weakUntil.set(who, this.ctx.clock.now + ms);
    if (who === 'gustav') this.onBug();
    this.ctx.bus.emit('weakness', { who, minutes: Math.round(ms / 60_000), why });
    this.ctx.bus.emit('changed', undefined);
  }
}
