import { cast } from '../src/ui/cast';
import { Game } from '../src/core/Game';
import { JsonTaskRepository } from '../src/repository/JsonTaskRepository';
import { MINUTE, RULES, SECOND, salaryFor } from '../src/config/rules';
import { FixTask } from '../src/model/tasks/FixTask';
import type { Role } from '../src/model/Role';
import { seededRandom } from '../src/core/random';

const repo = new JsonTaskRepository();
const [l1, l2, , , l5] = repo.levels();
const people = { callers: ['Product Owner'], senders: ['Product Owner'] };
const ok = () => ({ correct: true, message: '' });
const game = (level = l2) => new Game(level, repo, ok, people);

describe('Ansættelser og løn', () => {
  it('man er alene i level 1 og kan ikke ansætte', () => {
    const g = game(l1);
    g.hiring.hireEmployee('database');
    expect(g.staff.isEmpty).toBe(true);
  });

  it('lederne er dobbelt så dyre som medarbejdere, og lønnen stiger ca. 20 % pr. level', () => {
    expect(salaryFor('leader', 1)).toBe(2 * salaryFor('employee', 1));
    expect(salaryFor('leader', 5)).toBe(124_416);
    expect(salaryFor('employee', 5)).toBe(62_208);
    expect(salaryFor('outsourced', 1)).toBeLessThan(salaryFor('employee', 1));
  });

  it('en leder kan kun ansættes én gang, medarbejdere og outsourcing så mange man vil', () => {
    const g = game();
    g.hiring.hireLeader('mads'); g.hiring.hireLeader('mads');
    g.hiring.hireEmployee('database'); g.hiring.hireEmployee('database');
    g.hiring.hireOutsourced(); g.hiring.hireOutsourced(); g.hiring.hireOutsourced();
    expect(g.staff.leaders.size).toBe(1);
    expect(g.staff.employeesIn('database')).toBe(2);
    expect(g.staff.outsourced).toBe(3);
  });

  it('lønnen trækkes hver måned (Medium: 3 minutter)', () => {
    const g = game();
    g.hiring.hireLeader('rasmus');
    const before = g.company.cash;
    (g.team as any).work(); (g.payroll as any).payday();   // en lønningsdag uden tilfældige avisboosts
    expect(g.company.cash).toBe(before - salaryFor('leader', 2) - RULES.overhead[1] + g.team.lastMonth.earned);
  });

  it('teamets indtjening kommer ind, før lønnen trækkes på samme dag', () => {
    const g = game();
    let warned = false;
    g.bus.on('result', r => { if (r.title === 'Egen kapital er i minus') warned = true; });
    g.company.cash = 100_000;
    g.hiring.hireEmployee('database');   // tjener mere, end han koster
    g.clock.tick(3 * MINUTE);
    expect(warned).toBe(false);
  });

  it('konkurs efter to lønningsdage i minus', () => {
    const g = game();
    g.company.cash = 0;
    for (let i = 0; i < 3; i++) g.hiring.hireOutsourced();
    g.staff.leaders.add('mads'); g.staff.leaders.add('gustav');   // dyre, så kassen bliver i minus
    g.clock.tick(SECOND); g.investors.decline();   // Jaron og Jannick kigger forbi først; sig nej tak
    g.clock.tick(6 * MINUTE);
    expect(g.state).toBe('lost');
  });

  it('Jakob som CTO kan kun ansættes i level 5', () => {
    const g2 = game(l2), g5 = game(l5);
    g2.hiring.hireCto(); g5.hiring.hireCto();
    expect(g2.staff.cto).toBe(false);
    expect(g5.staff.cto && g5.jakob.isCto).toBe(true);
    expect(g5.payroll.salaries).toBe(RULES.cto.salaryPerMonth);
  });
});

describe('Teamets arbejde', () => {
  it('en leder får sin egen afdeling til at levere mere', () => {
    const g = game();
    g.hiring.hireEmployee('database');
    const alone = g.team.monthOutput().capacity;
    g.hiring.hireLeader('mads');
    const withLeader = g.team.monthOutput().capacity - RULES.output.leader * salaryFor('leader', 2);
    expect(withLeader).toBeCloseTo(alone * (1 + RULES.output.leaderBoostsOwnDepartment), 0);
  });

  it('hele teamet ansat giver et stort boost, og CTO giver endnu mere', () => {
    const g = game(l5);
    for (const id of ['mads', 'rasmus', 'gustav'] as const) g.hiring.hireLeader(id);
    const three = g.team.monthOutput().capacity;
    g.hiring.hireLeader('al');
    const four = g.team.monthOutput().capacity;
    expect(four).toBeGreaterThan(three * (1 + RULES.output.fullTeamBoost));
    g.hiring.hireCto();
    expect(g.team.monthOutput().capacity).toBeCloseTo(four * (1 + RULES.cto.teamBoost), -1);
  });

  it('aL kan først ansættes fra level 3, og man kan højst have 1, 2, 3 og så alle ledere i level 2-5', () => {
    const lv = repo.levels();
    const hireAll = (g: ReturnType<typeof game>) => { for (const id of ['mads', 'rasmus', 'gustav', 'al'] as const) g.hiring.hireLeader(id); return g.staff.leaders.size; };
    expect([1, 2, 3, 4].map(i => hireAll(game(lv[i])))).toEqual([1, 2, 3, 4]);
    expect(game(lv[1]).hiring.canHireLeader('al')).toBe(false);   // ingen AI før 1991
    expect(game(lv[2]).hiring.canHireLeader('al')).toBe(true);
  });

  it('Gustav giver mere tid, og en leder giver højere betaling i sin afdeling', () => {
    const g = game(repo.levels()[4]);
    const item = g.tasks.backlog[0], base = g.tasks.payOf(item);
    g.hiring.hireLeader(({ database: 'mads', backend: 'gustav', analysis: 'rasmus', frontend: 'al' } as const)[item.task.topic.departmentId as 'database']);
    expect(g.tasks.payOf(item)).toBe(Math.round(base * (1 + RULES.strengths.topicPayBoost)));
    const before = g.tasks.backlog[1];
    g.hiring.hireLeader('gustav');
    g.tasks.take(before.id);
    expect(g.tasks.active!.duration).toBe(Math.round(before.task.answerSeconds * SECOND * RULES.timeFactor[4]) + 15 * SECOND);
  });
});

describe('Gustav mister tålmodigheden', () => {
  it('sender en bug og stopper med at arbejde i 2 minutter, også når man har spurgt ham to gange', () => {
    const g = game(), task = repo.statements({ topicId: 'prog' })[0];
    g.hiring.hireLeader('gustav');
    const working = g.team.monthOutput().earned;
    const mails = g.mails.mails.length;
    g.advisors.adviceForStatement({}, task, 0); g.advisors.adviceForStatement({}, task, 0);
    expect(g.mails.mails.length).toBe(mails + 1);
    expect(g.team.monthOutput().earned).toBeLessThan(working);
    expect(g.staff.weakUntil.get('gustav')).toBe(g.clock.now + 2 * MINUTE);
  });
});

describe('Sprint', () => {
  it('ønsker om nye tasks kan tilføjes, men boardet har højst 10 åbne', () => {
    const g = game();
    const ask = () => g.mails.request('Product Owner', 'Test', 'Tilføj en task');
    g.requests.accept(ask().id);
    expect(g.tasks.backlog).toHaveLength(8);
    g.requests.accept(ask().id); g.requests.accept(ask().id);
    expect(g.tasks.open).toBe(RULES.sprint.maxOpen);
    const full = ask(); g.requests.accept(full.id);
    expect(full.answered).toBe(false);   // ingen plads: ønsket venter
  });

  it('at afvise et ønske koster dyrt, og en afvist leders svaghed kommer frem inden for 10 min', () => {
    const g = game();
    g.hiring.hireLeader('mads');
    const sat = g.company.satisfaction;
    g.requests.reject(g.mails.request('Mads', 'Test', 'Tekst', 'mads', 'database').id);
    expect(g.company.satisfaction).toBe(sat + RULES.requests.rejectSatisfaction);
    let weak = false;
    g.bus.on('weakness', e => { if (e.who === 'mads') weak = true; });
    g.company.cash = 1e9;
    for (let t = 0; t < 10 * 60 && !weak; t++) { g.clock.tick(SECOND); g.company.satisfaction = 100; }
    expect(weak).toBe(true);
  });

  it('retrospective: fokustid giver mere tid i næste level', () => {
    const g3 = new Game(repo.levels()[2], repo, ok, people, { ...game().carry, improvement: 'focus' });
    g3.tasks.take(g3.tasks.backlog[0].id);
    const t = g3.tasks.active!;
    expect(t.duration).toBe(Math.round(t.item.task.answerSeconds * SECOND * RULES.timeFactor[2]) + RULES.retro.focusSeconds * SECOND);
  });
});

describe('Fra level til level', () => {
  it('kassen, kodelinjerne og teamet følger med, men tilfredsheden starter forfra', () => {
    const g2 = game();
    g2.hiring.hireLeader('rasmus');
    g2.company.cash = 123_456; g2.company.linesShipped = 999; g2.company.satisfaction = 12;
    const g3 = new Game(repo.levels()[2], repo, ok, people, g2.carry);
    expect(g3.company.cash).toBe(123_456);
    expect(g3.company.linesShipped).toBe(999);
    expect(g3.staff.has('rasmus')).toBe(true);
    expect(g3.company.satisfaction).toBe(RULES.satisfaction.start);
  });
});

describe('Spørg en leder', () => {
  const dbTask = () => repo.statements({ topicId: 'sql' })[0];

  it('første spørgsmål i et level er gratis, det næste udløser svagheden i 3 min', () => {
    const g = game();
    g.hiring.hireLeader('mads');
    expect(g.advisors.adviceForStatement({}, dbTask(), 0)).toMatch(/rigtige svar/);
    expect(g.staff.isWeak('mads', g.clock.now)).toBe(false);
    g.advisors.adviceForStatement({}, dbTask(), 0);
    expect(g.staff.weakUntil.get('mads')).toBe(g.clock.now + 3 * MINUTE);
  });

  it('kun lederen for opgavens afdeling kan spørges, og kun én gang pr. opgave', () => {
    const g = game(), on = {};
    expect(g.advisors.canAsk('database', on)).toBe(false);
    g.hiring.hireLeader('mads');
    expect(g.advisors.canAsk('database', on)).toBe(true);
    expect(g.advisors.canAsk('analysis', on)).toBe(false);
    g.advisors.adviceForStatement(on, dbTask(), 0);
    expect(g.advisors.canAsk('database', on)).toBe(false);
  });

  it('ledernes svagheder kommer af sig selv højst én gang pr. level', () => {
    const g = game();
    for (const k of ['mads', 'rasmus', 'gustav', 'al'] as const) g.hiring.hireLeader(k);
    g.company.cash = 1e9; g.company.satisfaction = 100;   // så levellet ikke slutter før tid
    let events = 0;
    g.bus.on('weakness', () => events++);
    for (let t = 0; t < g.level.durationMinutes * 60; t++) { g.clock.tick(1000); g.company.satisfaction = 100; }
    expect(events).toBeLessThanOrEqual(1);
  });

  it('ved andet spørgsmål kan man vælge en bonus i stedet for svaghed', () => {
    const g = game();
    g.hiring.hireLeader('mads');
    g.advisors.adviceForStatement({}, dbTask(), 0);
    expect(g.advisors.wouldTriggerWeakness('database')).toBe(true);
    g.advisors.giveBonus('mads');
    expect(g.advisors.wouldTriggerWeakness('database')).toBe(false);
    g.advisors.adviceForStatement({}, dbTask(), 0);
    expect(g.staff.isWeak('mads', g.clock.now)).toBe(false);
    expect(g.advisors.canBonus('mads')).toBe(false);   // kun én bonus pr. leder pr. level
    expect(g.advisors.wouldTriggerWeakness('database')).toBe(true);
  });

  it('bonussen er et engangsbeløb på 40 % af lederens løn, ikke en lønstigning', () => {
    const g = game();
    g.hiring.hireLeader('mads');
    const cash = g.company.cash, salary = salaryFor('leader', 2);
    g.advisors.giveBonus('mads'); g.advisors.giveBonus('mads');
    expect(g.company.cash).toBe(cash - Math.round(salary * 0.4));
    expect(g.payroll.salaries).toBe(salary);
    g.advisors.adviceForStatement({}, dbTask(), 0);
    g.advisors.adviceForStatement({}, dbTask(), 0);
    expect(g.staff.isWeak('mads', g.clock.now)).toBe(false);
    g.advisors.adviceForStatement({}, dbTask(), 0);
    expect(g.staff.isWeak('mads', g.clock.now)).toBe(true);
  });
});

describe('Økonomi', () => {
  it('teamet kan ikke fakturere mere, end Bilabonnement har arbejde til – overansættelse koster', () => {
    const g = game();
    for (const id of ['mads', 'rasmus', 'gustav'] as const) g.hiring.hireLeader(id);
    for (let i = 0; i < 6; i++) g.hiring.hireEmployee('database');
    const out = g.team.monthOutput();
    expect(out.capacity).toBeGreaterThan(out.demand);
    expect(out.earned).toBe(out.demand);
    expect(out.earned).toBeLessThan(g.payroll.salaries);
  });

  it('ansættelse koster en månedsløn i rekruttering, og drift trækkes også uden ansatte', () => {
    const g = game(), cash = g.company.cash;
    g.hiring.hireEmployee('database');
    expect(g.company.cash).toBe(cash - salaryFor('employee', 2));
    const g1 = game(l1), c1 = g1.company.cash;
    g1.clock.tick(3 * MINUTE);
    expect(g1.company.cash).toBe(c1 - RULES.overhead[0]);
  });
});

describe('Ledere tager tasks fra boardet', () => {
  const gameRng = (rng: () => number) => new Game(l2, repo, ok, people, undefined, { rng });

  it('lederen arbejder i 2 minutter, og firmaet får hele betalingen', () => {
    const g = gameRng(() => 0.5);   // held, og svagheden kommer først midt i levelet
    g.hiring.hireLeader('mads');
    const item = g.tasks.backlog[0], pay = g.tasks.payOf(item), cash = g.company.cash, open = g.tasks.open;
    g.tasks.delegate(item.id, 'mads');
    expect(g.tasks.working.has('mads')).toBe(true);
    expect(g.tasks.open).toBe(open);   // tasken er stadig åben, mens han arbejder
    g.clock.tick(RULES.leaderWork.time * RULES.timeFactor[1] - SECOND);
    expect(g.tasks.completed).toBe(0);
    g.clock.tick(SECOND);
    expect(g.tasks.completed).toBe(1);
    expect(g.company.cash).toBeGreaterThanOrEqual(cash + pay - 2 * g.payroll.monthly);   // intet fradrag fra betalingen
    expect(g.tasks.done.at(-1)!.correct).toBe(true);
  });

  it('en leder kan kun have én task ad gangen, og man kan ikke give til en, der ikke er ansat', () => {
    const g = gameRng(() => 0.5);
    g.hiring.hireLeader('mads');
    const [a, b, c] = g.tasks.backlog;
    g.tasks.delegate(a.id, 'mads'); g.tasks.delegate(b.id, 'mads'); g.tasks.delegate(c.id, 'gustav');
    expect(g.tasks.working.size).toBe(1);
    expect(g.tasks.backlog).toContain(b);
    expect(g.tasks.backlog).toContain(c);
  });

  it('går det galt, kommer en ny 🐞-task i TO DO', () => {
    const g = gameRng(() => 0.99);   // aldrig held
    g.hiring.hireLeader('mads');
    const open = g.tasks.open;
    g.tasks.delegate(g.tasks.backlog[0].id, 'mads');
    g.clock.tick(3 * MINUTE);
    expect(g.tasks.completed).toBe(0);
    expect(g.tasks.redone).toBe(1);
    expect(g.tasks.backlog.some(i => i.redo)).toBe(true);
    expect(g.tasks.open).toBe(open);
  });

  it('er lederens svaghed aktiv, mislykkes det altid', () => {
    const g = gameRng(() => 0.5);
    g.hiring.hireLeader('mads');
    g.tasks.delegate(g.tasks.backlog[0].id, 'mads');
    g.team.triggerWeakness('mads', 10 * MINUTE);
    g.clock.tick(3 * MINUTE);
    expect(g.tasks.completed).toBe(0);
    expect(g.tasks.redone).toBe(1);
  });
});

describe('Roller', () => {
  const as = (role: Role, level = l5) => new Game(level, repo, ok, people, undefined, { role, rng: seededRandom(7) });
  const share = (g: Game, topic: string) => {
    for (let i = 0; i < 300; i++) g.tasks.backlog.push(g.tasks['newItem']('Product Owner'));
    return g.tasks.backlog.filter(b => b.task.topic.id === topic).length / g.tasks.backlog.length;
  };

  it('Programmøren får mest kode, Projektlederen mest SU/IT, Designeren mest frontend', () => {
    expect(share(as('dev'), 'sql') + share(as('dev'), 'prog')).toBeGreaterThan(0.5);
    expect(share(as('pm'), 'su') + share(as('pm'), 'ito')).toBeGreaterThan(0.6);
    expect(share(as('design'), 'web')).toBeGreaterThan(0.4);
    expect(share(as('design'), 'web')).toBeGreaterThan(share(new Game(l5, repo, ok, people, undefined, { rng: seededRandom(7) }), 'web'));
  });

  it('Programmøren får +15 sek. på ret koden, men ikke på andre opgaver', () => {
    const g = as('dev', l2), fix = g.tasks.backlog.find(i => i.task instanceof FixTask), other = g.tasks.backlog.find(i => !(i.task instanceof FixTask));
    if (fix) { g.tasks.take(fix.id); expect(g.tasks.active!.duration).toBe(Math.round(fix.task.answerSeconds * SECOND * RULES.timeFactor[1]) + 15 * SECOND); }
    else { g.tasks.take(other!.id); expect(g.tasks.active!.duration).toBe(Math.round(other!.task.answerSeconds * SECOND * RULES.timeFactor[1])); }
  });

  it('Projektlederen kan afvise ønsker gratis, Programmøren ikke', () => {
    const rejectCost = (role: Role) => {
      const g = as(role, l2), sat = g.company.satisfaction;
      g.requests.send();
      const m = g.mails.mails.find(x => x.kind === 'request')!;
      g.requests.reject(m.id);
      return sat - g.company.satisfaction;
    };
    expect(rejectCost('pm')).toBe(0);
    expect(rejectCost('dev')).toBe(-RULES.requests.rejectSatisfaction);
  });

  it('Designeren får 50 % mere tilfredshed, men kortere tid til hackerne', () => {
    const d = as('design', l2), p = as('dev', l2);
    expect(d.bonus.satisfactionGain(10)).toBe(15);
    expect(p.bonus.satisfactionGain(10)).toBe(10);
    d.hacker.attack(); p.hacker.attack();
    expect(d.hacker.pending!.duration).toBeLessThan(p.hacker.pending!.duration);
  });
});

describe('Investorer på mail', () => {
  const l3 = repo.levels()[2];
  const offerMail = (g: Game) => g.mails.mails.find(m => m.kind === 'investor') as Extract<Game['mails']['mails'][number], { kind: 'investor' }>;

  it('Jannick skriver i level 2, men ikke i level 1', () => {
    const g1 = game(l1); g1.clock.tick(5 * MINUTE);
    expect(offerMail(g1)).toBeUndefined();
    const g = game(); g.clock.tick(2 * MINUTE);
    const m = offerMail(g);
    expect(m.investor).toBe('jannick');
    expect(m.amount).toBe(RULES.shareholders.jannick.amount);
  });

  it('Jaron skriver i level 3 med et større beløb og en større andel', () => {
    const g = game(l3); g.clock.tick(2 * MINUTE);
    const m = offerMail(g);
    expect(m.investor).toBe('jaron');
    expect(m.amount).toBeGreaterThan(RULES.shareholders.jannick.amount);
    expect(m.share).toBeGreaterThan(RULES.shareholders.jannick.share);
  });

  it('accepterer man, kommer pengene ind, og investoren tager en andel af månedens overskud', () => {
    const g = new Game(l2, repo, ok, people, undefined, { rng: seededRandom(3) }); g.clock.tick(2 * MINUTE);
    const m = offerMail(g), cash = g.company.cash;
    g.shareholders.accept(m.id);
    expect(g.company.cash).toBe(cash + m.amount);
    expect(g.company.investorShare).toBe(m.share);
    // en måned med 200.000 kr i indtægt og kun driften som udgift
    g.company.closeMonth();
    g.company.earn(200_000);
    const before = g.company.cash, drift = g.payroll.monthly;
    g.clock.tick(g.payroll.nextPayday - g.clock.now);
    const dividend = Math.round((200_000 - drift) * m.share);
    expect(g.payroll.lastDividend).toBe(dividend);
    expect(g.company.cash).toBe(before - drift - dividend);
  });

  it('afviser man, sker der ingenting, og tilbuddet kommer ikke igen', () => {
    const g = game(); g.clock.tick(2 * MINUTE);
    const m = offerMail(g), cash = g.company.cash;
    g.shareholders.decline(m.id);
    expect(g.company.cash).toBe(cash);
    expect(g.company.investorShare).toBe(0);
    g.clock.tick(5 * MINUTE);
    expect(g.mails.mails.filter(x => x.kind === 'investor').length).toBe(1);
  });

  it('en indbetaling tæller ikke som overskud, og et underskud giver intet udbytte', () => {
    const g = game(); g.clock.tick(2 * MINUTE);
    g.shareholders.accept(offerMail(g).id);
    g.company.closeMonth();
    (g.payroll as any).payday();   // måneden har kun udgifter
    expect(g.payroll.lastDividend).toBe(0);
  });
});

describe('Investorernes hints', () => {
  const first = (topicId: string) => repo.statements({ topicId })[0];
  it('uden andel får man ingen hjælp', () => {
    expect(game().investorHints.investorFor(first('prog'))).toBeUndefined();
  });
  it('Jannick hjælper med programmering, Jaron med su og ito, én gang pr. opgave, uden at røbe svaret', () => {
    const g = game();
    g.company.stakes = { jannick: 0.1, jaron: 0.25 };
    const prog = first('prog'), su = first('su'), ito = first('ito');
    expect(g.investorHints.investorFor(prog)).toBe('jannick');
    expect(g.investorHints.investorFor(su)).toBe('jaron');
    expect(g.investorHints.investorFor(ito)).toBe('jaron');
    expect(g.investorHints.investorFor(first('web'))).toBeUndefined();
    expect(g.investorHints.investorFor(first('sql'))).toBeUndefined();
    const on = {}, h = g.investorHints.hint(on, prog)!;
    expect(h.who).toBe('jannick'); expect(h.text.length).toBeGreaterThan(10);
    expect(h.text).not.toContain(prog.claim(0));
    expect(g.investorHints.hint(on, prog)).toBeNull();
    expect(g.investorHints.canHelp(on, prog)).toBe(false);
  });
  it('Jannick kan hjælpe med Java-rettelser, men ikke HTML eller SQL', () => {
    const g = game();
    g.company.stakes = { jannick: 0.1 };
    const fixes = repo.fixTasks();
    const helped = fixes.filter(f => g.investorHints.investorFor(f));
    expect(helped.length).toBeGreaterThan(8);
    expect(helped.every(f => f.data.lang === 'java')).toBe(true);
    const f = fixes.find(x => x.id === 'fix-01')!;
    expect(g.investorHints.hint({}, f)!.text).toContain('==');
  });
  it('alle emner har hints til alle titler', () => {
    const g = game();
    g.company.stakes = { jannick: 0.1, jaron: 0.25 };
    for (const t of repo.statements()) {
      const who = g.investorHints.investorFor(t);
      if (who) expect(g.investorHints.hint({}, t)!.text).toBeTruthy();
    }
  });
});

describe('Medarbejdernes navne', () => {
  it('har fornavne, ingen ledernavne, og ingen dubletter blandt de første ansatte', () => {
    const g = game();
    for (const d of ['analysis', 'database', 'backend', 'frontend']) { g.staff.employees.set(d, 5); }
    const all = ['analysis', 'database', 'backend', 'frontend'].flatMap(d => g.staff.employeeNames(d));
    expect(all).toHaveLength(20);
    expect(new Set(all).size).toBe(20);
    for (const n of ['Mads', 'Julius', 'Gustav', 'Rasmus']) expect(all).not.toContain(n);
    g.staff.employees.set('database', 1);
    expect(g.staff.employeeNames('database')).toEqual([all[5]]);
  });
});

describe('Præsentation af dem, man kan ansætte', () => {
  const cards = (level: number) => cast(level, game(repo.levels()[level - 1]).staff);
  it('viser Rasmus, Mads og Gustav fra level 2, aL fra level 3 og Jakob først før level 5', () => {
    expect(cards(1)).not.toContain('cast-card');
    expect(cards(2)).toContain('Rasmus');
    expect(cards(2)).not.toContain('aL ·');
    expect(cards(3)).toContain('aL ·');
    expect(cards(4)).not.toContain('Jakob');
    expect(cards(5)).toContain('aL ·');
    expect(cards(5)).toContain('Jakob · CTO');
  });
});
