import departments from '../data/departments.json';
import topics from '../data/topics.json';
import difficulties from '../data/difficulties.json';
import levels from '../data/levels.json';
import statementData from '../data/statements.json';
import sqlTaskData from '../data/sqlTasks.json';
import hackData from '../data/hackerTasks.json';
import fixData from '../data/fixTasks.json';
import { FixTask, type FixData } from '../model/tasks/FixTask';
import crashData from '../data/crash.json';
import newsData from '../data/news.json';
import requestData from '../data/requests.json';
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
    this.allStatements = (statementData as StatementData[]).map(
      d => new StatementTask(d, this.difficulty(d.difficultyId), this.topic(d.topicId)));
    this.allSqlTasks = (sqlTaskData as SqlTaskData[]).map(d => new SqlTask(d, this.difficulty(d.difficultyId)));
    this.fixes = (fixData as FixData[]).map(d => new FixTask(d, this.difficulty(d.difficultyId), this.topic(d.topicId)));
    this.hacks = (hackData as ChoiceData[]).map(d => new ChoiceTask(d, this.difficulty(d.difficultyId)));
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
    return (crashData.steps as (ChoiceData | { sql: string })[][]).map(variants => variants.map(v => 'sql' in v
      ? this.allSqlTasks.find(t => t.id === v.sql) ?? (() => { throw new Error(`Ukendt SQL-opgave: ${v.sql}`); })()
      : new ChoiceTask(v, this.difficulty(v.difficultyId))));
  }

  requests(): RequestData { return requestData; }

  news(level: number): NewsItem[] { return (newsData as NewsItem[]).filter(n => n.level === level); }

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
