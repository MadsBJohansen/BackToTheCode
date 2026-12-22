import { RULES, payFor, type Improvement } from '../config/rules';
import type { GameContext } from '../core/GameContext';
import { LEADERS, type LeaderId } from '../model/Staff';
import type { CallSystem } from './CallSystem';
import type { HackerSystem } from './HackerSystem';
import type { MailSystem } from './MailSystem';
import type { RequestSystem } from './RequestSystem';
import type { TaskSystem } from './TaskSystem';
import { L } from '../i18n';

export interface SprintReview {
  completed: number; redone: number; bonus: number; good: string[]; bad: string[];
  /** hvad Product Owner og de ansatte ledere siger */
  quotes: { who: string; leader?: LeaderId; text: string }[];
}

const QUOTES: Record<LeaderId | 'po', [string, string]> = {   // [god sprint, dårlig sprint]
  po: [L('Fremragende sprint. Kunderne er glade.', 'Excellent sprint. The customers are happy.'), L('Vi skal være bedre næste gang. Kunderne har bemærket fejlene.', 'We have to do better next time. The customers have noticed the bugs.')],
  mads: [L('Databasen kører uden en eneste fejl. Mit pulsur er helt roligt.', 'The database runs without a single error. My heart rate monitor is perfectly calm.'), L('Shit, mit pulsur var oppe på 180 hele sprinten.', 'Shit, my heart rate monitor was at 180 the whole sprint.')],
  rasmus: [L('Det var en virkelig hyggelig sprint. Min hund siger også tak.', 'That was a really cozy sprint. My dog says thanks too.'), L('Vi snakkede måske lidt for meget og kodede lidt for lidt …', 'We may have talked a little too much and coded a little too little …')],
  gustav: [L('Hurtigt og stabilt. Sådan skal det være.', `Fast and stable. That's how it should be.`), L('Alt for langsomt. Næste sprint løber vi stærkere.', 'Far too slow. Next sprint we run faster.')],
  al: [L('Claus og jeg leverede, bro. Chill sprint.', 'Claus and I delivered, bro. Chill sprint.'), L('Claus lavede lidt kludder i koden, men det fikser vi. No cap.', `Claus made a bit of a mess in the code, but we'll fix it. No cap.`)],
};

export const IMPROVEMENTS: Record<Improvement, { title: string; text: string }> = {
  focus: { title: L('Fokustid', 'Focus time'), text: L(`+${RULES.retro.focusSeconds} sek. til alle tasks`, `+${RULES.retro.focusSeconds} sec for all tasks`) },
  pair: { title: L('Parprogrammering', 'Pair programming'), text: L('Forkerte svar koster det halve', 'Wrong answers cost half as much') },
  meetings: { title: L('Færre møder', 'Fewer meetings'), text: L('Mails og ønsker kommer sjældnere', 'Mails and requests come less often') },
  coffee: { title: L('Ny kaffemaskine', 'New coffee machine'), text: L(`+${RULES.retro.coffeeSatisfaction} % tilfredshed fra start`, `+${RULES.retro.coffeeSatisfaction}% satisfaction from the start`) },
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
    if (tasks.completed) good.push(L(`${plural(tasks.completed, 'task', 'tasks')} er løst`, `${plural(tasks.completed, 'task', 'tasks')} solved`));
    if (!tasks.redone) good.push(L('Ingen tasks skulle laves om', 'No tasks had to be redone'));
    else bad.push(L(`${plural(tasks.redone, 'task', 'tasks')} gik galt og skulle laves om`, `${plural(tasks.redone, 'task', 'tasks')} went wrong and had to be redone`));
    if (calls.stats.solved) good.push(L(`${plural(calls.stats.solved, 'opkald', 'opkald')} løst`, `${plural(calls.stats.solved, 'call', 'calls')} solved`));
    if (calls.stats.missed) bad.push(L(`${plural(calls.stats.missed, 'ubesvaret opkald', 'ubesvarede opkald')}`, `${plural(calls.stats.missed, 'missed call', 'missed calls')}`));
    if (calls.stats.hungUp) bad.push(L(`Du lagde på ${plural(calls.stats.hungUp, 'gang', 'gange')}`, `You hung up ${plural(calls.stats.hungUp, 'time', 'times')}`));
    if (calls.stats.failed) bad.push(L(`${plural(calls.stats.failed, 'opkald', 'opkald')} gik galt`, `${plural(calls.stats.failed, 'call', 'calls')} went wrong`));
    if (mails.stats.right) good.push(L(`${plural(mails.stats.right, 'mail', 'mails')} besvaret rigtigt`, `${plural(mails.stats.right, 'mail', 'mails')} answered correctly`));
    if (mails.stats.wrong) bad.push(L(`${plural(mails.stats.wrong, 'mail', 'mails')} besvaret forkert`, `${plural(mails.stats.wrong, 'mail', 'mails')} answered wrongly`));
    if (mails.stats.late) bad.push(L('Mails lå for længe i indbakken', 'Mails sat in the inbox for too long'));
    if (requests.stats.accepted) good.push(L(`${plural(requests.stats.accepted, 'ønske', 'ønsker')} taget med i sprinten`, `${plural(requests.stats.accepted, 'request', 'requests')} included in the sprint`));
    if (requests.stats.rejected) bad.push(L(`${plural(requests.stats.rejected, 'ønske', 'ønsker')} afvist`, `${plural(requests.stats.rejected, 'request', 'requests')} rejected`));
    if (hacker.stats.stopped) good.push(L(`${plural(hacker.stats.stopped, 'hackerangreb', 'hackerangreb')} stoppet`, `${plural(hacker.stats.stopped, 'hacker attack', 'hacker attacks')} stopped`));
    if (hacker.stats.failed) bad.push(L(`Hackerne kom ind ${plural(hacker.stats.failed, 'gang', 'gange')}`, `The hackers got in ${plural(hacker.stats.failed, 'time', 'times')}`));
    const goodSprint = bad.length <= 1;
    const quotes = [{ who: 'Product Owner', text: QUOTES.po[goodSprint ? 0 : 1] },
      ...LEADERS.filter(l => this.ctx.staff.has(l.id)).map(l => ({ who: l.name, leader: l.id, text: QUOTES[l.id][goodSprint ? 0 : 1] }))];
    return { completed: tasks.completed, redone: tasks.redone, bonus, good, bad, quotes };
  }
}
