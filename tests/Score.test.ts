import { Game } from '../src/core/Game';
import { Score } from '../src/model/Score';
import { FixTask, type FixData } from '../src/model/tasks/FixTask';
import { JsonTaskRepository } from '../src/repository/JsonTaskRepository';
import { RULES, SECOND } from '../src/config/rules';
import statements from '../src/data/statements.json';
import hacks from '../src/data/hackerTasks.json';
import fixes from '../src/data/fixTasks.json';

const repo = new JsonTaskRepository();
const [l1] = repo.levels();
const game = () => new Game(l1, repo, () => ({ correct: true, message: '' }), { senders: ['Product Owner'] }, undefined, { rng: () => 0.99 });
const fix = (id: string) => { const d = (fixes as FixData[]).find(f => f.id === id)!; return new FixTask(d, repo.fixTasks()[0].difficulty, repo.fixTasks()[0].topic); };

describe('Rigtige i træk og karakter', () => {
  it('rækken giver ekstra betaling fra det andet rigtige svar, og et forkert svar bryder den', () => {
    const s = new Score();
    s.hit(); expect(s.bonus).toBe(0);
    s.hit(); expect(s.bonus).toBeCloseTo(0.1);
    for (let i = 0; i < 20; i++) s.hit();
    expect(s.bonus).toBe(RULES.streak.max);
    s.miss('JOIN'); expect(s.bonus).toBe(0); expect(s.best).toBe(22);
  });
  it('karakteren følger andelen af rigtige, og de emner, der gik galt flest gange, skal øves', () => {
    const s = new Score();
    for (let i = 0; i < 7; i++) s.hit();
    ['JOIN', 'GRASP', 'JOIN'].forEach(t => s.miss(t));
    expect(s.grade.mark).toBe('7'); expect(s.practice).toEqual(['JOIN', 'GRASP']);
    expect(new Score().grade.mark).toBe('00');
  });
  it('den næste opgave på boardet betaler mere, når man er i gang', () => {
    const g = game();
    const pay = () => g.tasks.payOf(g.tasks.backlog.find(i => !(i.task instanceof FixTask) && i.pay === g.tasks.backlog[0].pay)!);
    const before = pay();
    g.score.hit(); g.score.hit();
    expect(pay()).toBe(Math.round(before * 1.1));
  });
});

describe('Telefonen, når man er optaget', () => {
  it('den, der ringer, venter, til opgaven er færdig, og ringer så af', () => {
    const g = game();
    g.clock.tick(RULES.calls.first);
    expect(g.calls.ringing).toBeTruthy();
    const busy = g.tasks.backlog[0]; g.tasks.take(busy.id);
    g.clock.tick(40 * SECOND);
    expect(g.calls.ringing?.onHold).toBe(true); expect(g.calls.stats.missed).toBe(0);
    while (g.tasks.active) g.clock.tick(SECOND);   // opgavens tid løber ud: nu kan telefonen tages
    g.clock.tick(5 * SECOND);
    expect(g.calls.ringing).toBeTruthy();
    g.clock.tick(RULES.calls.hold);
    expect(g.calls.ringing).toBeNull(); expect(g.calls.stats.missed).toBe(1);
  });
});

describe('Ret koden: rigtige svar bliver godkendt', () => {
  it.each([
    ['fix-177', 'box-shadow: 0 8px 24px #0006', true], ['fix-177', 'box-shadow: none;', false],
    ['fix-180', 'z-index: 42;', true], ['fix-186', 'color: #111;', true], ['fix-186', 'color: #ccc;', false],
    ['fix-188', 'outline: 3px dashed orange;', true], ['fix-188', 'outline: none;', false],
    ['fix-117', '<input name="brand" type=\'text\'>', true], ['fix-123', '<form method="post" th:action="@{/cars/save}">', true],
    ['fix-81', "WHERE brand = 'Tesla'", true], ['fix-19', 'font-size: 16px', false], ['fix-19', 'font-size: 16px;', true],
    ['fix-60', 'return brand + " " + model', false],
    ['fix-75', 'return cars.stream().filter(x -> x.getPrice() < 100000).toList();', true],
  ])('%s: %s → %s', (id, line, ok) => expect(fix(id).isCorrect(line)).toBe(ok));
});

describe('Svarmuligheder', () => {
  it('det rigtige svar kan ikke gættes på længden', () => {
    const list = [...statements.filter(s => !('optionsAreSql' in s)), ...hacks].map(s => s.options.map(o => o.length));
    const longest = list.filter(([a, b, c]) => a > 1.12 * Math.max(b, c) && a - Math.max(b, c) > 5).length;
    expect(longest / list.length).toBeLessThan(0.2);
  });
  it('de tre svar er forskellige', () => {
    expect([...statements, ...hacks].filter(s => new Set(s.options).size < 3).map(s => s.id)).toEqual([]);
  });
});
