import { FixTask } from '../model/tasks/FixTask';
import type { StatementTask } from '../model/tasks/StatementTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import type { ChoiceTask } from '../model/tasks/ChoiceTask';
import { L } from '../i18n';

/** Det, Jakob eller en leder siger, når man spørger om hjælp. */
export const statementAdvice = (task: StatementTask | FixTask, _option?: number, _choices?: number[]) => task instanceof FixTask
  ? L(`Ret linjen til: ${task.solution}`, `Change the line to: ${task.solution}`)
  : L(`Det rigtige svar er: ${task.claim(0)}`, `The right answer is: ${task.claim(0)}`);
export const sqlAdvice = (task: SqlTask) => L(`Prøv med: ${task.solution}`, `Try: ${task.solution}`);

export const choiceAdvice = (task: ChoiceTask) => L(`Det rigtige er: ${task.correctOption}`, `The right one is: ${task.correctOption}`);
