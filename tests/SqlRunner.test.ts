import { SqlRunner, toSqlite } from '../src/sql/SqlRunner';
import { JsonTaskRepository } from '../src/repository/JsonTaskRepository';

const repo = new JsonTaskRepository();
let runner: SqlRunner;
beforeAll(async () => { runner = await SqlRunner.create(); });

describe('SqlRunner', () => {
  it('kan bygge Bilabonnements database', () => {
    const db = runner.freshDatabase();
    const [{ values }] = db.exec('SELECT COUNT(*) FROM car');
    db.close();
    expect(Number(values[0][0])).toBeGreaterThan(5);
  });

  it('godkender facit for hver eneste SQL-opgave', () => {
    const failed = repo.sqlTasks()
      .map(t => ({ id: t.id, r: runner.grade(t, t.solution) }))
      .filter(x => !x.r.correct)
      .map(x => `${x.id}: ${x.r.message}`);
    expect(failed).toEqual([]);
  });

  it('afviser et forkert svar med en forklaring', () => {
    const task = repo.sqlTasks().find(t => t.id === 'call-1-01')!;
    const r = runner.grade(task, 'SELECT brand, model, license_plate FROM car;');
    expect(r.correct).toBe(false);
    expect(r.message).toMatch(/række/);
  });

  it('melder SQL-fejl i stedet for at gå ned', () => {
    const r = runner.grade(repo.sqlTasks()[0], 'SELEC * FORM car');
    expect(r.correct).toBe(false);
    expect(r.error).toBeTruthy();
  });

  it('opdager forkert rækkefølge, når ORDER BY er krævet', () => {
    const task = repo.sqlTasks().find(t => t.rowOrderMatters && /ORDER BY [\w.]+ DESC/i.test(t.solution) && !/LIMIT/i.test(t.solution))!;
    const wrongOrder = task.solution.replace(/ DESC/i, ' ASC');
    expect(runner.grade(task, wrongOrder).message).toMatch(/rækkefølge/);
  });
});

describe('SqlRunner.schema', () => {
  it('finder Bilabonnements tabeller og fremmednøgler til ERD', () => {
    const { tables, relations } = runner.schema();
    const names = tables.map(t => t.name);
    for (const t of ['customer', 'car', 'contract', 'zip_code']) expect(names).toContain(t);
    expect(relations).toContainEqual(expect.objectContaining({ child: 'contract', col: 'customer_id', parent: 'customer' }));
    expect(tables.find(t => t.name === 'car')!.columns.find(c => c.name === 'id')!.pk).toBe(true);
  });
});

describe('SQL-opgaver i ret/skriv-koden', () => {
  it('alle godkendte linjer giver en sætning, der kan køres på databasen', async () => {
    const { default: fixes } = await import('../src/data/fixTasks.json');
    for (const t of fixes.filter(f => f.lang === 'sql')) for (const a of t.accept) {
      const db = runner.freshDatabase();
      const sql = [...t.before, a, ...t.after].join('\n');
      expect(() => db.exec(toSqlite(sql)), `${t.id}: ${sql}`).not.toThrow();
      db.close();
    }
  });
});
