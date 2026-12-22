import type { RequestData } from '../systems/RequestSystem';
import type { FixTask } from '../model/tasks/FixTask';
import type { StatementTask } from '../model/tasks/StatementTask';
import type { SqlTask, SqlTaskSource } from '../model/tasks/SqlTask';
import type { ChoiceTask } from '../model/tasks/ChoiceTask';
import type { Department, DifficultyId, LevelConfig, NewsItem, Topic } from '../model/types';

/**
 * Al data hentes gennem dette interface. Nu kommer den fra JSON-filer,
 * senere kan en ApiTaskRepository hente den fra Spring Boot + MySQL.
 */
export interface TaskRepository {
  departments(): Department[];
  topics(): Topic[];
  levels(): LevelConfig[];
  /** uden authority: kun almindelige spørgsmål; med authority: kun den myndigheds spørgsmål */
  statements(filter?: { topicId?: string; difficultyId?: DifficultyId; authority?: 'datatilsynet' | 'skat' }): StatementTask[];
  sqlTasks(filter?: { source?: SqlTaskSource; difficultyId?: DifficultyId }): SqlTask[];
  /** sikkerhedshuller, man skal lukke under et hackerangreb */
  hackTasks(): ChoiceTask[];
  /** ret-koden-opgaver til SCRUM-boardet */
  fixTasks(filter?: { difficultyId?: DifficultyId }): FixTask[];
  /** AI-krakket: trinene i rækkefølge, hvert med et par varianter */
  crashSteps(): (ChoiceTask | SqlTask)[][];
  news(level: number): NewsItem[];
  /** tekster til ønsker om nye tasks fra Product Owner og lederne */
  requests(): RequestData;
}
