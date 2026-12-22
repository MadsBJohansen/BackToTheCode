import { JsonTaskRepository } from '../src/repository/JsonTaskRepository';
import people from '../src/data/people.json';

const repo = new JsonTaskRepository();

describe('JsonTaskRepository', () => {
  it('har udsagn til alle fire afdelinger', () => {
    for (const d of repo.departments()) {
      const topics = repo.topics().filter(t => t.departmentId === d.id).map(t => t.id);
      const count = repo.statements().filter(s => topics.includes(s.topic.id)).length;
      expect(count, d.name).toBeGreaterThan(10);
    }
  });

  it('har lette, mellemsvære og komplekse udsagn', () => {
    for (const id of [0, 1, 2] as const) expect(repo.statements({ difficultyId: id }).length).toBeGreaterThan(50);
  });

  it('har ingen løse fremmednøgler', () => {
    const deptIds = new Set(repo.departments().map(d => d.id));
    for (const t of repo.topics()) expect(deptIds.has(t.departmentId), t.id).toBe(true);
    const leaderIds = new Set(people.leaders.map(l => l.id));
    for (const d of repo.departments()) expect(leaderIds.has(d.leaderId), d.id).toBe(true);
  });

  it('har mindst to svarmuligheder og et entydigt id pr. udsagn', () => {
    const all = repo.statements();
    for (const s of all) expect(s.optionCount, s.id).toBe(3);   // ingen sandt/falsk
    expect(new Set(all.map(s => s.id)).size).toBe(all.length);
  });

  it('kun option 0 er sand', () => {
    const s = repo.statements()[0];
    expect(s.isTrue(0)).toBe(true);
    expect(s.isTrue(1)).toBe(false);
    expect(s.isTrue(2)).toBe(false);
  });

  it('level 1 er kortere og uden ansættelser', () => {
    const [l1, ...rest] = repo.levels();
    expect(l1.canHire).toBe(false);
    for (const l of rest) {
      expect(l.canHire).toBe(true);
      expect(l1.sprintTasks).toBeLessThan(l.sprintTasks);
    }
  });

  it('sværhedsgraden stiger fra level til level, og blandingen summerer til 1', () => {
    const avg = repo.levels().map(l => {
      expect(l.difficultyMix.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      return l.difficultyMix[1] + 2 * l.difficultyMix[2];
    });
    for (let i = 1; i < avg.length; i++) expect(avg[i]).toBeGreaterThan(avg[i - 1]);
  });

  it('svartiden bliver længere med sværhedsgraden', () => {
    const [easy, medium, hard] = [0, 1, 2].map(id => repo.statements({ difficultyId: id as 0 | 1 | 2 })[0].answerSeconds);
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
  });
});
