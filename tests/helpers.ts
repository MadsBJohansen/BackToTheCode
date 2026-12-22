import type { Game } from '../src/core/Game';
import { FixTask } from '../src/model/tasks/FixTask';

/** svarer rigtigt på den aktive task, uanset om den er sandt/falsk, multiple choice eller ret koden */
export const answerRight = (g: Game) => {
  const a = g.tasks.active!, t = a.item.task;
  if (t instanceof FixTask) g.tasks.answerFix(t.solution);
  else g.tasks.answerChoice(0);
};

/** løser alle tasks på SCRUM-boardet */
export const clearBoard = (g: Game) => { while (g.tasks.backlog.length) { g.tasks.take(g.tasks.backlog[0].id); answerRight(g); } };
