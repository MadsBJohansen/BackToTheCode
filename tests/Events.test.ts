import { Game } from '../src/core/Game';
import { JsonTaskRepository } from '../src/repository/JsonTaskRepository';
import { ChoiceTask } from '../src/model/tasks/ChoiceTask';
import { clearBoard } from './helpers';
import { MINUTE, RULES, SECOND, levelTime } from '../src/config/rules';

const repo = new JsonTaskRepository();
const [l1, l2, , , l5] = repo.levels();
const people = { callers: ['Product Owner'], senders: ['Product Owner'] };
const ok = () => ({ correct: true, message: '' });
// fast rng: hackerangreb og avisartikler kommer sent i levelet, så de ikke forstyrrer de enkelte tests
const rng = () => 0.99;
const game = (level = l2, opts = {}) => new Game(level, repo, ok, people, undefined, { rng, ...opts });

describe('Hackerangreb', () => {
  it.each([[1, 0], [2, 0], [3, 1], [4, 2], [5, 3]])('level %i har %i angreb', (id, n) => {
    const level = repo.levels()[id - 1], g = game(level);
    g.company.cash = 1e9;
    g.bus.on('result', r => { if (r.title.includes('HACKERANGREB')) { g.hacker.open(); g.hacker.answer(0); } });
    for (let t = 0; t < level.durationMinutes * 60 && g.state === 'playing'; t++) { g.clock.tick(SECOND); g.company.satisfaction = 100; g.correct = 0; }
    expect(g.hacker.count).toBe(n);
  });

  it('stopper man angrebet, får man penge og et rigtigt svar', () => {
    const g = game(), cash = g.company.cash;
    g.hacker.attack(); g.hacker.open();
    const pay = g.hacker.pay;
    g.hacker.answer(0);
    expect(g.company.cash).toBe(cash + pay);
    expect(g.correct).toBe(1);
    expect(g.hacker.pending).toBeNull();
  });

  it('når man ikke at lukke hullet, koster det dyrt', () => {
    const g = game(), cash = g.company.cash, sat = g.company.satisfaction;
    g.hacker.attack();
    const cost = g.hacker.cost;
    g.clock.tick(levelTime(RULES.hacker.fixWithin, l2));
    expect(g.company.cash).toBeLessThanOrEqual(cash - cost);   // desuden løn og drift i mellemtiden
    expect(g.company.satisfaction).toBeLessThanOrEqual(sat + RULES.hacker.satisfactionFail);   // et ubesvaret opkald kan også trække
  });

  it('en forkert rettelse lader hackerne komme ind', () => {
    const g = game(), cash = g.company.cash;
    g.hacker.attack(); g.hacker.open(); g.hacker.answer(1);
    expect(g.company.cash).toBeLessThan(cash);
    expect(g.correct).toBe(0);
  });

  it('kan ikke åbnes, mens man arbejder på en anden opgave', () => {
    const g = game();
    g.tasks.take(g.tasks.backlog[0].id);
    g.hacker.attack(); g.hacker.open();
    expect(g.hacker.busy).toBe(false);
  });

  it('alle sikkerhedshuller har en angrebstekst, kode og 3 svarmuligheder', () => {
    const hacks = repo.hackTasks();
    expect(hacks.length).toBeGreaterThanOrEqual(15);
    for (const h of hacks) {
      expect(h.data.attack).toBeTruthy();
      expect(h.data.code).toBeTruthy();
      expect(h.options).toHaveLength(3);
    }
  });
});

describe('Avis-boost', () => {
  it('2 artikler pr. level', () => {
    const g = game();
    g.company.cash = 1e9;
    let n = 0;
    g.bus.on('news', () => n++);
    for (let t = 0; t < l2.durationMinutes * 60; t++) { g.clock.tick(SECOND); g.company.satisfaction = 100; }
    expect(n).toBe(RULES.news.perLevel);
  });

  it('eufori efter en stor forside: tilfredshed tæller 50 % eller 100 % mere i 2 min, og avisen giver aldrig penge', () => {
    const g = game(repo.levels()[2]), cash = g.company.cash, gain = g.bonus.satisfactionGain(10);
    do g.news.publish(); while (g.news.current && g.news.current.effect !== 'euphoria');
    const f = g.news.current!.factor ?? 1.5;
    expect([1.5, 2]).toContain(f);
    expect(g.bonus.satisfactionGain(10)).toBeCloseTo(gain * f);
    expect(g.company.cash).toBe(cash);
    g.clock.tick(RULES.news.boostFor + SECOND);
    expect(g.bonus.satisfactionGain(10)).toBeCloseTo(gain);
  });

  it('et boost hæver betalingen for opgaver i et stykke tid', () => {
    const g = game(l1), item = g.tasks.backlog[0], normal = g.tasks.payOf(item);
    do g.news.publish(); while (g.news.current?.effect !== 'boost');
    expect(g.tasks.payOf(item)).toBe(Math.round(normal * RULES.news.boostFactor));
    g.clock.tick(RULES.news.boostFor);
    expect(g.tasks.payOf(item)).toBe(normal);
  });
});

describe('Jaron og Jannick', () => {
  it('tilbyder at investere, når kassen er i minus, og redder firmaet', () => {
    const g = game();
    g.company.cash = -10_000; g.payroll.negativePaydays = 1;
    g.clock.tick(SECOND);
    expect(g.investors.waiting).toBe(true);
    const amount = g.investors.offer!.amount;
    g.investors.accept();
    g.investors.submit('SELECT 1');
    expect(g.company.cash).toBe(-10_000 + amount);
    expect(g.company.cash).toBeGreaterThan(0);
    expect(g.payroll.negativePaydays).toBe(0);
  });

  it('kommer kun én gang pr. level', () => {
    const g = game();
    g.company.cash = -10_000;
    g.clock.tick(SECOND);
    g.investors.decline();
    g.clock.tick(5 * SECOND);
    expect(g.investors.offer).toBeNull();
  });

  it('løber tiden ud, får man ingen penge', () => {
    const g = game();
    g.company.cash = -10_000;
    g.clock.tick(SECOND);
    g.investors.accept();
    g.clock.tick(levelTime(RULES.investors.solveWithin, l2));
    expect(g.company.cash).toBeLessThan(0);
    expect(g.investors.offer).toBeNull();
  });
});

describe('.com-krakket', () => {
  const solve = (g: Game, right: boolean[]) => right.forEach(r => {
    const s = g.crash!.current!;
    if (!r) g.crash!.skip();
    else if (s.task instanceof ChoiceTask) g.crash!.answerChoice(0);
    else g.crash!.submitSql('SELECT 1');
    g.crash!.next();
  });

  it('starter i stedet for sejren, når level 5-sprinten er i mål', () => {
    const g = game(l5);
    clearBoard(g); g.finishSprint('coffee');
    expect(g.state).toBe('playing');
    expect(g.crash!.active).toBe(true);
    g.clock.tick(3 * MINUTE);
    expect(g.calls.ringing).toBeNull();
  });

  it('findes kun i level 5', () => {
    const g = game(l2);
    clearBoard(g); g.finishSprint('coffee');
    expect(g.crash).toBeNull();
    expect(g.state).toBe('won');
  });

  it('har 4 trin, og 3 rigtige er nok til at vinde spillet', () => {
    const g = game(l5, { crashOnly: true });
    expect(g.crash!.steps).toHaveLength(4);
    solve(g, [true, false, true, true]);
    expect(g.state).toBe('won');
  });

  it('2 forkerte, og Bilabonnement går ned med krakket', () => {
    const g = game(l5, { crashOnly: true }), cash = g.company.cash;
    solve(g, [false, true, false, true]);
    expect(g.state).toBe('lost');
    expect(g.company.cash).toBe(cash - 2 * g.crash!.wrongCost);
  });

  it('løber tiden ud, er det tabt', () => {
    const g = game(l5, { crashOnly: true });
    g.clock.tick(RULES.crash.time);
    expect(g.state).toBe('lost');
  });

  it('SQL-trinet giver 3 forsøg', () => {
    const wrong = () => ({ correct: false, message: 'nej' });
    const g = new Game(l5, repo, wrong as never, people, undefined, { crashOnly: true });
    while (g.crash!.current!.task instanceof ChoiceTask) { g.crash!.answerChoice(0); g.crash!.next(); }
    for (let i = 0; i < RULES.crash.sqlAttempts - 1; i++) g.crash!.submitSql('x');
    expect(g.crash!.feedback).toBeNull();
    g.crash!.submitSql('x');
    expect(g.crash!.feedback?.correct).toBe(false);
  });
});

describe('Tilfredshed, krise og game over', () => {
  it('under 10 % er der krise (én advarsel), og ved 0 % er man fyret', () => {
    const g = game(l2);
    let crises = 0, fired: boolean | undefined;
    g.bus.on('crisis', () => crises++);
    g.bus.on('levelEnded', e => { fired = e.fired; });
    g.company.satisfaction = 8; g.bus.emit('changed', undefined); g.bus.emit('changed', undefined);
    expect(crises).toBe(1);
    g.company.satisfaction = 0; g.bus.emit('changed', undefined);
    expect(g.state).toBe('lost');
    expect(fired).toBe(true);
  });

  it('at lægge på koster mere tilfredshed end et forkert opkald', () => {
    const g = game(l2);
    g.clock.tick(RULES.calls.first); g.calls.accept();
    const before = g.company.satisfaction;
    g.calls.hangUp();
    expect(g.company.satisfaction).toBe(before + RULES.satisfaction.callHungUp);
    expect(RULES.satisfaction.callHungUp).toBeLessThan(RULES.satisfaction.callFailed);
  });
});

describe('Ret koden', () => {
  it('den forkerte linje er forkert, og de rigtige linjer godkendes uanset mellemrum', () => {
    for (const t of repo.fixTasks()) {
      expect(t.isCorrect(t.data.line), t.id).toBe(false);
      for (const a of t.data.accept) expect(t.isCorrect(`  ${a.replace(/ /g, '   ')} `), t.id).toBe(true);
    }
  });

  it('en ret-koden-opgave kan løses fra SCRUM-boardet og ses bagefter i løste opgaver', () => {
    for (let n = 0; n < 200; n++) {
      const g = new Game(l2, repo, ok, people, undefined, { rng: Math.random });
      const item = g.tasks.backlog.find(b => 'accept' in (b.task as unknown as { data: object }).data);
      if (!item) continue;
      const t = item.task as import('../src/model/tasks/FixTask').FixTask;
      g.tasks.take(item.id); g.tasks.answerFix(t.solution);
      expect(g.correct).toBe(1);
      expect(g.tasks.done[0]).toMatchObject({ title: t.title, correct: true, yours: t.solution });
      return;
    }
    throw new Error('fandt ingen ret-koden-opgave');
  });
});
