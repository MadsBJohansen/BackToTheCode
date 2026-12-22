import { crash, departments, difficulties, fixTasks, hackerTasks, levels, news, requests, sqlTasks, statements, topics } from '../data';
import { FixTask, type FixData } from '../model/tasks/FixTask';
import type { RequestData } from '../systems/RequestSystem';
import { ChoiceTask, type ChoiceData } from '../model/tasks/ChoiceTask';
import { StatementTask, type StatementData } from '../model/tasks/StatementTask';
import { SqlTask, type SqlTaskData } from '../model/tasks/SqlTask';
import type { Department, Difficulty, DifficultyId, LevelConfig, NewsItem, Topic } from '../model/types';
import type { TaskRepository } from './TaskRepository';

export class JsonTaskRepository implements TaskRepository {
  private readonly difficultyById = new Map((difficulties as Difficulty[]).map(d => [d.id, d]));
  private readonly topicById = new Map((topics as Topic[]).map(t => [t.id, t]));
  private readonly allStatements: StatementTask[];
  private readonly allSqlTasks: SqlTask[];
  private readonly hacks: ChoiceTask[];
  private readonly fixes: FixTask[];

  constructor() {
    this.allStatements = (statements as StatementData[]).map(
      d => new StatementTask(d, this.difficulty(d.difficultyId), this.topic(d.topicId)));
    this.allSqlTasks = (sqlTasks as SqlTaskData[]).map(d => new SqlTask(d, this.difficulty(d.difficultyId)));
    this.fixes = (fixTasks as FixData[]).map(d => new FixTask(d, this.difficulty(d.difficultyId), this.topic(d.topicId)));
    this.hacks = (hackerTasks as ChoiceData[]).map(d => new ChoiceTask(d, this.difficulty(d.difficultyId)));
  }

  departments(): Department[] { return departments; }
  topics(): Topic[] { return topics; }
  levels(): LevelConfig[] { return levels as LevelConfig[]; }

  statements(filter: { topicId?: string; difficultyId?: DifficultyId; authority?: 'datatilsynet' | 'skat' } = {}): StatementTask[] {
    return this.allStatements.filter(s => s.authority === filter.authority &&
      (filter.topicId === undefined || s.topic.id === filter.topicId) &&
      (filter.difficultyId === undefined || s.difficulty.id === filter.difficultyId));
  }

  sqlTasks(filter: { source?: SqlTaskData['source']; difficultyId?: DifficultyId } = {}): SqlTask[] {
    return this.allSqlTasks.filter(t =>
      (filter.source === undefined || t.source === filter.source) &&
      (filter.difficultyId === undefined || t.difficulty.id === filter.difficultyId));
  }

  hackTasks(): ChoiceTask[] { return this.hacks; }

  fixTasks(filter: { difficultyId?: DifficultyId } = {}): FixTask[] {
    return this.fixes.filter(t => filter.difficultyId === undefined || t.difficulty.id === filter.difficultyId);
  }

  crashSteps(): (ChoiceTask | SqlTask)[][] {
    return (crash.steps as (ChoiceData | { sql: string })[][]).map(variants => variants.map(v => 'sql' in v
      ? this.allSqlTasks.find(t => t.id === v.sql) ?? (() => { throw new Error(`Ukendt SQL-opgave: ${v.sql}`); })()
      : new ChoiceTask(v, this.difficulty(v.difficultyId))));
  }

  requests(): RequestData { return requests; }

  news(level: number): NewsItem[] { return (news as NewsItem[]).filter(n => n.level === level); }

  private difficulty(id: number): Difficulty {
    const d = this.difficultyById.get(id as DifficultyId);
    if (!d) throw new Error(`Ukendt sværhedsgrad: ${id}`);
    return d;
  }

  private topic(id: string): Topic {
    const t = this.topicById.get(id);
    if (!t) throw new Error(`Ukendt emne: ${id}`);
    return t;
  }
}
