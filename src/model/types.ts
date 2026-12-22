// Rene datatyper. De svarer til tabellerne i en senere MySQL-version.

export interface Department { id: string; name: string; leaderId: string; }
export interface Topic { id: string; name: string; departmentId: string; }
export interface Difficulty { id: DifficultyId; name: string; answerSeconds: number; }
export type DifficultyId = 0 | 1 | 2;

export interface LevelConfig {
  id: number;
  name: string;
  year: number;
  /** antal tasks, Product Owner lægger på SCRUM-boardet ved sprintens start; levelet er klaret, når boardet er tomt */
  sprintTasks: number;
  /** bruges kun til at placere events (hackere, aviser, svagheder) i levelet; levelet slutter ikke, når tiden er gået */
  durationMinutes: number;
  /** andel af opgaverne pr. sværhedsgrad: [let, middel, kompleks] */
  difficultyMix: [number, number, number];
  canHire: boolean;
  /** Easy 1,5 · Medium 1 · Hard 0,5; ganges på al tid i levelet */
  timeScale?: number;
  /** en måned i ms (Easy 4 min · Medium 3 min · Hard 2 min); løn og drift betales hver måned */
  monthMs?: number;
}

/** en avisartikel, der giver et boost i levelet */
/** en avisforside: giver ekstra tilfredshed (oftest) eller ekstra indtjening i en periode, aldrig penge direkte.
 *  Billedet ligger i assets/news/<id>.jpg, når det er lavet. */
export interface NewsItem { id: string; level: number; paper: string; headline: string; story?: string;
  /** satisfaction: +10 % én gang; euphoria: al tilfredshed ganges med factor (1,5 eller 2) i 2 min; boost: ekstra indtjening i 2 min */
  effect: 'satisfaction' | 'euphoria' | 'boost'; factor?: number; }
