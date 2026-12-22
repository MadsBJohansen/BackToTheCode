import { Game } from '../src/core/Game';
import { FixTask } from '../src/model/tasks/FixTask';
import { answerRight, clearBoard } from './helpers';
import { JsonTaskRepository } from '../src/repository/JsonTaskRepository';
import { GameClock } from '../src/core/GameClock';
import { JakobSystem } from '../src/systems/JakobSystem';
import { MINUTE, SECOND, RULES } from '../src/config/rules';
import { ALL_REQUESTERS } from '../src/model/Requester';

const repo = new JsonTaskRepository();
const level1 = repo.levels()[0];
const people = { callers: ['Product Owner'], senders: ['Dataregistrering'] };
const alwaysRight = () => ({ correct: true, message: '' });
const newGame = () => new Game(level1, repo, alwaysRight, people);

describe('Multiple choice', () => {
  it('alle opgaver er multiple choice med 3 svar eller kode: ingen sandt/falsk, og kun det rigtige svar tæller', () => {
    const g = newGame();
    for (const b of g.tasks.backlog) if (!(b.task instanceof FixTask)) { expect(b.choices).toHaveLength(3); expect(b.task.optionCount).toBe(3); }
    const item = g.tasks.backlog.find(b => b.choices)!;
    g.tasks.take(item.id); g.tasks.answerChoice(1);
    expect(g.correct).toBe(0);
    const g2 = newGame(), item2 = g2.tasks.backlog.find(b => b.choices)!;
    g2.tasks.take(item2.id); g2.tasks.answerChoice(0);
    expect(g2.correct).toBe(1);
  });
});

describe('GameClock', () => {
  it('kører timere i rækkefølge og kan sættes på pause', () => {
    const c = new GameClock(), log: string[] = [];
    c.every(1000, () => log.push('e' + c.now));
    c.after(1500, () => log.push('a' + c.now));
    c.tick(3000);
    expect(log).toEqual(['e1000', 'a1500', 'e2000', 'e3000']);
    c.paused = true; c.tick(5000);
    expect(c.now).toBe(3000);
  });
});

describe('Level 1', () => {
  it('kun lette opgaver i backloggen', () => {
    const g = newGame();
    expect(g.tasks.backlog.every(i => i.task.difficulty.id === 0)).toBe(true);
  });

  it('rigtigt svar giver penge, kodelinjer og tilfredshed', () => {
    const g = newGame();
    g.tasks.take(g.tasks.backlog[0].id);
    const pay = g.tasks.active!.item.pay;
    answerRight(g);
    expect(g.company.cash).toBe(RULES.startCash + pay);
    expect(g.company.linesShipped).toBeGreaterThan(0);
    expect(g.company.satisfaction).toBe(RULES.satisfaction.start + RULES.satisfaction.taskCorrect);
    expect(g.correct).toBe(1);
  });

  it('for lang betænkningstid koster tilfredshed', () => {
    const g = newGame();
    g.tasks.take(g.tasks.backlog.find(b => !(b.task instanceof FixTask))!.id);   // en ret-koden-opgave varer så længe, at telefonen når at ringe
    g.clock.tick(g.tasks.active!.duration);
    expect(g.tasks.active).toBeNull();
    expect(g.company.satisfaction).toBe(RULES.satisfaction.start + RULES.satisfaction.taskTimeout);
  });

  it('telefonen ringer første gang efter 45 sek., og et ubesvaret opkald koster tilfredshed', () => {
    const g = newGame();
    g.clock.tick(RULES.calls.first - 1);
    expect(g.calls.ringing).toBeNull();
    g.clock.tick(1);
    expect(g.calls.ringing).not.toBeNull();
    g.clock.tick(RULES.calls.ringFor);
    expect(g.calls.ringing).toBeNull();
    expect(g.company.satisfaction).toBe(RULES.satisfaction.start + RULES.satisfaction.callMissed);
  });

  it('man kan ikke tage telefonen, mens en opgave er åben', () => {
    const g = newGame();
    g.tasks.take(g.tasks.backlog[0].id);
    g.clock.tick(RULES.calls.first);
    g.calls.accept();
    expect(g.calls.active).toBeNull();
  });

  it('en løst SQL-opgave i telefonen tæller som rigtigt svar', () => {
    const g = newGame();
    g.clock.tick(RULES.calls.first);
    g.calls.accept();
    g.calls.submit('SELECT 1');
    expect(g.correct).toBe(1);
    expect(g.calls.active).toBeNull();
  });

  it('mails kommer midt mellem to opkald', () => {
    const g = newGame(), half = RULES.calls.every / 2;
    g.clock.tick(RULES.calls.first + half - 1);
    const questions = () => g.mails.mails.filter(m => m.kind === 'question');
    expect(questions()).toHaveLength(0);
    g.clock.tick(1);
    expect(questions()).toHaveLength(1);
  });

  it('man får mere tid til opgaver og opkald, jo højere level', () => {
    const [l1, , , , l5] = repo.levels();
    const g1 = new Game(l1, repo, alwaysRight, people), g5 = new Game(l5, repo, alwaysRight, people);
    const take = (g: Game) => { g.tasks.take(g.tasks.backlog[0].id); return g.tasks.active!.duration / g.tasks.active!.item.task.answerSeconds; };
    expect(take(g5)).toBeGreaterThan(take(g1));
    for (const g of [g1, g5]) { answerRight(g); g.clock.tick(RULES.calls.first); g.calls.accept(); }
    expect(g5.calls.active!.duration!).toBeGreaterThan(g1.calls.active!.duration!);
  });

  it('sprinten har flere tasks for hvert level: 6, 7, 8, 9, 10', () => {
    expect(repo.levels().map(l => l.sprintTasks)).toEqual([6, 7, 8, 9, 10]);
    expect(newGame().tasks.backlog).toHaveLength(6);
  });

  it('det koster lidt tilfredshed at spørge Jakob', () => {
    const g = newGame(), t = repo.statements()[0], before = g.company.satisfaction;
    expect(g.jakob.adviceForStatement({}, t, 0)).not.toBeNull();
    expect(g.company.satisfaction).toBe(before + RULES.satisfaction.askJakob);
  });

  it('Jakob som CTO: ubegrænset, men stresset i 7 min efter 3 opgaver i træk', () => {
    let now = 0;
    const j = new JakobSystem(5, () => now), t = repo.statements()[0];
    j.isCto = true;
    const ask = () => { const on = {}; const a = j.adviceForStatement(on, t, 0); j.taskFinished(on); return a; };
    const selfSolved = () => j.taskFinished({});
    ask(); ask(); selfSolved();                 // klarer en selv: tælleren nulstilles
    ask(); ask();
    expect(ask()).toMatch(/stress/);            // 3. gang i træk
    expect(ask()).toBeNull();
    now += 7 * MINUTE;
    expect(ask()).not.toBeNull();
  });

  it('level 1 varer 12 minutter, og hvert level derefter får lidt mere tid', () => {
    const minutes = repo.levels().map(l => l.durationMinutes);
    expect(minutes[0]).toBe(12);
    for (let i = 1; i < minutes.length; i++) expect(minutes[i]).toBeGreaterThan(minutes[i - 1]);
  });

  it('Jakob kan bruges 1 gang i level 1 og højst én gang pr. opgave', () => {
    const g = newGame(), a = {}, b = {};
    const t = repo.statements()[0];
    expect(g.jakob.adviceForStatement(a, t, 0)).toMatch(/rigtige svar/);
    expect(g.jakob.adviceForStatement(a, t, 0)).toBeNull();
    expect(g.jakob.adviceForStatement(b, t, 1)).toBeNull();
  });

  it('Jakob: 1, 1, 2, 2 og 3 gange i level 1–5', () => {
    expect([1, 2, 3, 4, 5].map(l => new JakobSystem(l).left)).toEqual([1, 1, 2, 2, 3]);
  });

  it('levelet er klaret, når alle tasks på boardet er løst og retrospective er overstået', () => {
    const g = newGame();
    let ended: boolean | undefined, review = false;
    g.bus.on('levelEnded', e => { ended = e.won; });
    g.bus.on('sprintDone', () => { review = true; });
    clearBoard(g);
    expect(review).toBe(true);
    expect(g.state).toBe('playing');   // venter på retrospective
    const cash = g.company.cash;
    g.finishSprint('focus');
    expect(ended).toBe(true);
    expect(g.company.cash).toBe(cash + g.sprintReview!.bonus);
    expect(g.carry.improvement).toBe('focus');
  });

  it('en task, der går galt, kommer tilbage i TO DO og skal laves om', () => {
    const g = newGame();
    g.tasks.take(g.tasks.backlog[0].id);
    const item = g.tasks.active!.item;
    if (item.task instanceof FixTask) g.tasks.answerFix('forkert'); else g.tasks.answerChoice(1);
    expect(g.tasks.backlog).toHaveLength(6);
    expect(g.tasks.backlog.some(b => b.redo)).toBe(true);
    expect(g.tasks.completed).toBe(0);
  });

  it('levelet har ingen tidsgrænse: tiden alene taber ikke spillet', () => {
    const g = newGame();
    for (let i = 0; i < level1.durationMinutes * 3 * 60; i++) { g.clock.tick(SECOND); g.company.satisfaction = 100; g.company.cash = 1_000_000; }
    expect(g.state).toBe('playing');
  });
});

describe('Myndighederne', () => {
  it('Datatilsynet spørger om GDPR og SKAT om skat; deres spørgsmål kommer ikke på boardet', () => {
    const g = newGame();
    g.mails.receive('Datatilsynet'); g.mails.receive('SKAT');
    const [skat, dt] = g.mails.mails;
    expect(dt.kind === 'question' && dt.task.authority).toBe('datatilsynet');
    expect(skat.kind === 'question' && skat.task.authority).toBe('skat');
    expect(repo.statements().some(s => s.authority)).toBe(false);
  });
});

describe('Spørgsmål pr. mail', () => {
  it('kommer fra en person, hvis afdeling passer til emnet, eller fra SKAT/Datatilsynet med deres egne spørgsmål', () => {
    const g = new Game(repo.levels()[3], repo, alwaysRight, people);
    for (let i = 0; i < 30; i++) g.mails.receive();
    g.mails.receive('SKAT');
    const q = g.mails.mails.filter(m => m.kind === 'question') as any[];
    const fits: Record<string, string[]> = { sql: ['data', 'oekonomi', 'flaade', 'vaerksted'], prog: ['po', 'data'], web: ['marketing', 'kundeservice', 'po'], su: ['po', 'ledelse', 'hr'], ito: ['ledelse', 'oekonomi', 'salg', 'hr'] };
    for (const m of q.filter(m => m.from !== 'SKAT' && m.from !== 'Datatilsynet')) {
      const r = ALL_REQUESTERS.find(r => r.label === m.from)!;
      expect(r, m.from).toBeTruthy();
      expect(r.kind === 'po' || fits[m.task.topic.id].includes(r.dept), `${m.from} → ${m.task.topic.id}`).toBe(true);
    }
    expect(q[0].from).toBe('SKAT');
  });
});

describe('Afsendere af mails og opkald', () => {
  const level5 = repo.levels()[4];
  const find = (label: string) => ALL_REQUESTERS.find(r => r.label === label)!;
  const sqlMail = (g: Game) => { for (let i = 0; i < 400; i++) { g.requests.send(); const m = g.mails.mails[0]; if (m?.kind === 'request' && m.sql) return m; } throw new Error('ingen SQL-mail'); };

  it('SQL-ønsker kommer fra en afdeling, der passer til funktionen, og kommer først på boardet, når man siger ja', () => {
    const g = new Game(level5, repo, alwaysRight, people);
    for (let n = 0; n < 60; n++) {
      const m = sqlMail(g), who = find(m.from);
      expect(who.kind === 'po' || m.sql!.depts.includes(who.dept), `${m.from}: ${m.sql!.featureTitle}`).toBe(true);
      expect(m.text).toContain('en funktion, der ');
    }
    clearBoard(g);
    expect(g.tasks.sqlBacklog.length).toBe(0);
    g.requests.accept(sqlMail(g).id);
    expect(g.tasks.sqlBacklog.length).toBe(1);
  });

  it('løses funktionen, tæller den som færdig; fejler den, kommer en ny i TO DO', () => {
    const g = newGame(); clearBoard(g);
    g.requests.accept(sqlMail(g).id);
    const item = g.tasks.sqlBacklog[0];
    g.tasks.takeSql(item.id);
    expect(g.calls.active?.board).toBe(item);
    const before = g.tasks.completed;
    g.calls.submit(item.task.solution);
    expect(g.tasks.completed).toBe(before + 1);
    g.requests.accept(sqlMail(g).id);
    g.tasks.takeSql(g.tasks.sqlBacklog[0].id);
    g.calls.hangUp();
    expect(g.tasks.sqlBacklog.length).toBe(1);
    expect(g.tasks.sqlBacklog[0].redo).toBe(true);
  });

  it('opkald kommer sjældent fra Product Owner, passer til afdelingen og haster', () => {
    const g = new Game(level5, repo, alwaysRight, people);
    let po = 0;
    for (let n = 0; n < 300; n++) {
      g.calls.ringing = null; g.calls.ring();
      const c = g.calls.ringing!, who = find(c.from);
      if (who.kind === 'po') po++; else expect(c.task.depts).toContain(who.dept);
      expect(c.text).toMatch(/^(Undskyld.*)?Det haster! Vi mangler en funktion.*med det samme\.$/);
    }
    expect(po / 300).toBeLessThan(0.12);
  });

  it('i level 1 findes kun de første afsendere', () => {
    const g = newGame();
    for (let n = 0; n < 100; n++) { g.requests.send(); expect(find(g.mails.mails[0].from).level).toBe(1); }
  });

  it('Designeren får næsten kun HTML/CSS-ønsker, og få SQL-funktioner', () => {
    const g = new Game(level5, repo, alwaysRight, people, undefined, { role: 'design' });
    let sql = 0, web = 0, other = 0;
    for (let n = 0; n < 300; n++) {
      g.requests.send();
      const m = g.mails.mails[0];
      if (m.kind !== 'request' || m.leader) continue;
      if (m.sql) sql++; else if (m.departmentId === 'frontend') web++; else other++;
    }
    expect(web).toBeGreaterThan(5 * other);
    expect(sql).toBeLessThan(web / 4);
  });
});

describe('Mails', () => {
  it('en ulæst mail kan vente flere minutter, før den koster tilfredshed', () => {
    const g = newGame();
    g.mails.receive();
    g.clock.tick(3 * MINUTE);
    expect(g.mails.stats.late).toBe(0);
    g.clock.tick(6 * MINUTE);
    expect(g.mails.stats.late).toBeGreaterThan(0);
  });
});
