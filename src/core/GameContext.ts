import type { NewsItem } from '../model/types';
import type { SprintReview } from '../systems/SprintSystem';
import type { EventBus } from './EventBus';
import type { GameClock } from './GameClock';
import type { Company } from '../model/Company';
import type { LeaderId, Staff } from '../model/Staff';
import type { Bonuses } from '../model/Bonuses';
import type { Score } from '../model/Score';
import type { LevelConfig } from '../model/types';
import type { TaskPicker } from '../systems/TaskPicker';

/** det, resultatskærmen viser om et svar; code: svarene er kode, sql: facit er SQL */
export interface AnswerLog { question?: string; yours?: string; right?: string; code?: boolean; sql?: boolean; }

export type GameEvents = {
  /** noget i spillet har ændret sig, så UI'et skal tegne igen */
  changed: void;
  /** resultat af et svar, som UI'et viser som besked */
  result: { correct: boolean; title: string; text: string; amount?: number; quiet?: boolean;
    /** spillerens svar og facit, så man kan lære af det */ answer?: AnswerLog };
  mailReceived: { id: number };
  /** en opgave, et opkald eller en mail er afsluttet */
  taskFinished: { on: object };
  /** fired: tilfredsheden ramte 0 %, og man blev fyret (game over) */
  levelEnded: { won: boolean; reason: string; fired?: boolean };
  /** alle tasks på boardet er løst: sprint review og retrospective */
  sprintDone: SprintReview;
  /** en ny artikel i avisen: vises som en stor avisside med overskrift og historie */
  news: { item: NewsItem; effect: string; gain: string };
  /** tilfredsheden er faldet under krisegrænsen */
  crisis: undefined;
  /** en leders svaghed slår til; UI'et viser hans B-billede */
  weakness: { who: LeaderId; minutes: number; why: string };
};

/** Det, alle systemer deler. Gives videre i konstruktøren (dependency injection). */
export interface GameContext {
  clock: GameClock;
  bus: EventBus<GameEvents>;
  company: Company;
  staff: Staff;
  bonus: Bonuses;
  score: Score;
  level: LevelConfig;
  picker: TaskPicker;
  /** kaldes, når spilleren har svaret rigtigt, så Game kan tælle mod levelets mål */
  scoreCorrect(): void;
  /** antal rigtige svar i levelet indtil nu */
  correct(): number;
  /** true, mens der er en opgave eller et opkald åbent på skærmen */
  screenBusy(): boolean;
}
