import { RULES } from '../config/rules';
import type { TaskRepository } from '../repository/TaskRepository';
import type { StatementTask } from '../model/tasks/StatementTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { FixTask } from '../model/tasks/FixTask';
import type { DifficultyId, LevelConfig } from '../model/types';
import { ROLES, type Role } from '../model/Role';

/** Vælger opgaver efter levelets sværhedsgrad og undgår at gentage dem. */
export class TaskPicker {
  private used = new Set<string>();

  constructor(private repo: TaskRepository, private level: LevelConfig, private rng: () => number = Math.random, private role?: Role) {}

  /** vælger et emne ud fra rollens vægte og returnerer kun opgaver fra det emne */
  private byRole<T extends { topic: { id: string } }>(pool: T[]): T[] {
    if (!this.role) return pool;
    const w = ROLES[this.role].topics, ids = [...new Set(pool.map(t => t.topic.id))];
    let r = this.rng() * ids.reduce((sum, id) => sum + (w[id] ?? 1), 0);
    const pick = ids.find(id => (r -= w[id] ?? 1) < 0) ?? ids[0];
    return pool.filter(t => t.topic.id === pick);
  }

  difficulty(): DifficultyId {
    let r = this.rng();
    for (const d of [0, 1, 2] as const) { r -= this.level.difficultyMix[d]; if (r < 0) return d; }
    return 0;
  }

  /** departmentId: kun opgaver fra den afdeling (en leders ønske); authority: et spørgsmål fra myndighederne */
  statement(opts: { departmentId?: string; authority?: 'datatilsynet' | 'skat' } = {}): { task: StatementTask; option: number } {
    const all = opts.authority ? this.repo.statements({ authority: opts.authority }) : this.repo.statements({ difficultyId: this.difficulty() });
    const pool = opts.departmentId ? all.filter(t => t.topic.departmentId === opts.departmentId) : all;
    const task = this.fresh(this.byRole(pool.length ? pool : all));
    return { task, option: Math.floor(this.rng() * task.optionCount) };
  }

  /** Alle udsagn er multiple choice med 3 svar i tilfældig rækkefølge. Der er ingen sandt/falsk. */
  choices(task: StatementTask): number[] {
    const order = Array.from({ length: task.optionCount }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return order;
  }

  /** en ret-koden-opgave, eller undefined hvis denne plads skal være en almindelig opgave */
  fix(departmentId?: string): FixTask | undefined {
    if (this.rng() >= (this.role ? ROLES[this.role].fixShare : RULES.fixShare)) return undefined;
    const d = this.difficulty(), all = this.byRole(this.repo.fixTasks().filter(t => !departmentId || t.topic.departmentId === departmentId));
    if (!all.length) return undefined;
    const same = all.filter(t => t.difficulty.id === d);
    return this.fresh(same.length ? same : all);
  }

  callTask(): SqlTask {
    const d = this.difficulty();
    const calls = this.repo.sqlTasks({ source: 'call' });
    return this.fresh(calls.filter(t => t.difficulty.id === d).length ? calls.filter(t => t.difficulty.id === d) : calls);
  }

  private fresh<T extends { id: string }>(pool: T[]): T {
    let left = pool.filter(t => !this.used.has(t.id));
    if (!left.length) { pool.forEach(t => this.used.delete(t.id)); left = pool; }
    const t = left[Math.floor(this.rng() * left.length)];
    this.used.add(t.id);
    return t;
  }
}
