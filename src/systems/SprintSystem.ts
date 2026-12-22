import { RULES, payFor, type Improvement } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import { LEADERS, type LeaderId } from '../model/Staff';
import type { CallSystem } from './CallSystem';
import type { HackerSystem } from './HackerSystem';
import type { MailSystem } from './MailSystem';
import type { RequestSystem } from './RequestSystem';
import type { TaskSystem } from './TaskSystem';

export interface SprintReview {
  completed: number; redone: number; bonus: number; good: string[]; bad: string[];
  /** hvad Product Owner og de ansatte ledere siger */
  quotes: { who: string; leader?: LeaderId; text: string }[];
}

const QUOTES: Record<LeaderId | 'po', [string, string]> = {   // [god sprint, dårlig sprint]
  po: ['Fremragende sprint. Kunderne er glade.', 'Vi skal være bedre næste gang. Kunderne har bemærket fejlene.'],
  mads: ['Databasen kører uden en eneste fejl. Mit pulsur er helt roligt.', 'Shit, mit pulsur var oppe på 180 hele sprinten.'],
  rasmus: ['Det var en virkelig hyggelig sprint. Min hund siger også tak.', 'Vi snakkede måske lidt for meget og kodede lidt for lidt …'],
  gustav: ['Hurtigt og stabilt. Sådan skal det være.', 'Alt for langsomt. Næste sprint løber vi stærkere.'],
  al: ['Claus og jeg leverede, bro. Chill sprint.', 'Claus lavede lidt kludder i koden, men det fikser vi. No cap.'],
};

export const IMPROVEMENTS: Record<Improvement, { title: string; text: string }> = {
  focus: { title: 'Fokustid', text: `+${RULES.retro.focusSeconds} sek. til alle tasks` },
  pair: { title: 'Parprogrammering', text: 'Forkerte svar koster det halve' },
  meetings: { title: 'Færre møder', text: 'Mails og ønsker kommer sjældnere' },
  coffee: { title: 'Ny kaffemaskine', text: `+${RULES.retro.coffeeSatisfaction} % tilfredshed fra start` },
};

/** Sprint review og retrospective, når alle tasks på boardet er løst. */
export class SprintSystem {
  constructor(private ctx: GameContext, private parts: { tasks: TaskSystem; calls: CallSystem; mails: MailSystem; hacker: HackerSystem; requests: RequestSystem }) {}

  review(): SprintReview {
    const { tasks, calls, mails, hacker, requests } = this.parts;
    const firstTry = tasks.completed - tasks.redone;
    const bonus = Math.round(Math.max(0, firstTry) * payFor(0, this.ctx.level.id) * RULES.sprint.reviewBonusPerTask * (tasks.redone ? 1 : 2));
    const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
    const good: string[] = [], bad: string[] = [];
    if (tasks.completed) good.push(`${plural(tasks.completed, 'task', 'tasks')} er løst`);
    if (!tasks.redone) good.push('Ingen tasks skulle laves om');
    else bad.push(`${plural(tasks.redone, 'task', 'tasks')} gik galt og skulle laves om`);
    if (calls.stats.solved) good.push(`${plural(calls.stats.solved, 'opkald', 'opkald')} løst`);
    if (calls.stats.missed) bad.push(`${plural(calls.stats.missed, 'ubesvaret opkald', 'ubesvarede opkald')}`);
    if (calls.stats.hungUp) bad.push(`Du lagde på ${plural(calls.stats.hungUp, 'gang', 'gange')}`);
    if (calls.stats.failed) bad.push(`${plural(calls.stats.failed, 'opkald', 'opkald')} gik galt`);
    if (mails.stats.right) good.push(`${plural(mails.stats.right, 'mail', 'mails')} besvaret rigtigt`);
    if (mails.stats.wrong) bad.push(`${plural(mails.stats.wrong, 'mail', 'mails')} besvaret forkert`);
    if (mails.stats.late) bad.push('Mails lå for længe i indbakken');
    if (requests.stats.accepted) good.push(`${plural(requests.stats.accepted, 'ønske', 'ønsker')} taget med i sprinten`);
    if (requests.stats.rejected) bad.push(`${plural(requests.stats.rejected, 'ønske', 'ønsker')} afvist`);
    if (hacker.stats.stopped) good.push(`${plural(hacker.stats.stopped, 'hackerangreb', 'hackerangreb')} stoppet`);
    if (hacker.stats.failed) bad.push(`Hackerne kom ind ${plural(hacker.stats.failed, 'gang', 'gange')}`);
    const goodSprint = bad.length <= 1;
    const quotes = [{ who: 'Product Owner', text: QUOTES.po[goodSprint ? 0 : 1] },
      ...LEADERS.filter(l => this.ctx.staff.has(l.id)).map(l => ({ who: l.name, leader: l.id, text: QUOTES[l.id][goodSprint ? 0 : 1] }))];
    return { completed: tasks.completed, redone: tasks.redone, bonus, good, bad, quotes };
  }
}
