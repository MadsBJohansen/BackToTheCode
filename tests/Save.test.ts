import { Game } from '../src/core/Game';
import { JsonTaskRepository } from '../src/repository/JsonTaskRepository';
import { LocalSaveStore, fromSave, toSave } from '../src/storage/SaveStore';
import { RULES, SECOND, levelTime } from '../src/config/rules';
import { seededRandom } from '../src/core/random';

const repo = new JsonTaskRepository();
const [, l2] = repo.levels();
const people = { callers: ['Product Owner'], senders: ['Product Owner'] };
const ok = () => ({ correct: true, message: '' });

describe('Easy, Medium og Hard', () => {
  it.each([['easy', 1.5, 4], ['medium', 1, 3], ['hard', 0.5, 2]] as const)('%s ganger al tid med %f, og en måned varer %i minutter', (mode, f, month) => {
    const g = new Game(l2, repo, ok, people, undefined, { mode });
    expect(g.level.durationMinutes).toBe(l2.durationMinutes * f);
    expect(g.timeLeft).toBe(0);   // ingen tidsgrænse på levelet
    expect(g.payroll.month).toBe(month * 60_000);
    g.tasks.take(g.tasks.backlog[0].id);
    const a = g.tasks.active!;
    expect(a.duration).toBe(levelTime(a.item.task.answerSeconds * SECOND, { ...l2, timeScale: f }));
    expect(levelTime(RULES.calls.solveWithin, g.level)).toBe(Math.round(RULES.calls.solveWithin * RULES.timeFactor[1] * f));
  });
});

describe('Gemte spil', () => {
  it('firma og team kommer tilbage, som de var', () => {
    const g = new Game(l2, repo, ok, people);
    g.hiring.hireLeader('mads'); g.hiring.hireEmployee('database'); g.hiring.hireOutsourced();
    g.company.cash = 123_456;
    const loaded = fromSave(JSON.parse(JSON.stringify(toSave('a', 'Spil 1', 2, 'easy', g.carry))));
    expect(loaded.company.cash).toBe(123_456);
    expect([...loaded.staff.leaders]).toEqual(['mads']);
    expect(loaded.staff.employeesIn('database')).toBe(1);
    expect(loaded.staff.outsourced).toBe(1);
  });

  it('man kan have flere spil gemt og slette dem', () => {
    const store = new LocalSaveStore('test'), g = new Game(l2, repo, ok, people);
    store.put(toSave('a', 'Spil 1', 1, 'easy', g.carry, 1));
    store.put(toSave('b', 'Spil 2', 3, 'hard', g.carry, 2));
    store.put(toSave('a', 'Spil 1', 2, 'easy', g.carry, 3));   // samme id overskriver
    expect(store.list().map(s => [s.id, s.levelId])).toEqual([['a', 2], ['b', 3]]);
    store.remove('a');
    expect(store.list().map(s => s.id)).toEqual(['b']);
  });
});

describe('Gem midt i et level', () => {
  it('samme seed og samme handlinger giver præcis samme spil', () => {
    const run = () => {
      const g = new Game(l2, repo, ok, people, undefined, { rng: seededRandom(42) });
      g.clock.tick(50_000); g.tasks.take(g.tasks.backlog[2].id); g.tasks.answerChoice(0);
      g.hiring.hireLeader('mads'); g.clock.tick(4 * 60_000);
      return JSON.stringify([g.company, g.correct, g.tasks.backlog.map(b => b.task.id), g.mails.mails.map(m => [m.from, m.kind === 'question' ? m.task.id : m.kind === 'request' ? m.title : m.investor]), g.calls.ringing?.task.id]);
    };
    expect(run()).toBe(run());
  });
});
