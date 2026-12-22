import { FixTask } from '../model/tasks/FixTask';
import type { StatementTask } from '../model/tasks/StatementTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { ChoiceTask } from '../model/tasks/ChoiceTask';

/** Det, Jakob eller en leder siger, når man spørger om hjælp. */
export const statementAdvice = (task: StatementTask | FixTask, _option?: number, _choices?: number[]) => task instanceof FixTask
  ? `Ret linjen til: ${task.solution}`
  : `Det rigtige svar er: ${task.claim(0)}`;
export const sqlAdvice = (task: SqlTask) => `Prøv med: ${task.solution}`;

export const choiceAdvice = (task: ChoiceTask) => `Det rigtige er: ${task.correctOption}`;
