import { Task } from './Task';
import type { Difficulty } from '../types';
import { L } from '../../i18n';

export type SqlTaskSource = 'call' | 'rescue' | 'trainer' | 'investor' | 'crash';

export interface SqlTaskData {
  id: string; difficultyId: number; source: SqlTaskSource; prompt: string; tables: string[];
  solution: string; ordered: boolean; columns?: string; subject?: string; title?: string;
  hint?: string; check?: string; noErd?: boolean;
  /** opkaldsopgaver: den samme opgave som en ny funktion, Product Owner vil have tilføjet (kort titel og "en funktion, der …") */
  feature?: string; featureTitle?: string;
  /** hvilke tabeller og kolonner løsningen bruger (vises som hjælp) */
  use?: { table: string; columns: string[] }[];
  /** hvilke slags medarbejdere der ville bede om den (se requesters.json) */
  depts?: string[];
}

/** En opgave, hvor man skriver SQL mod Bilabonnements database. */
export class SqlTask extends Task {
  readonly kind = 'sql';

  constructor(readonly data: SqlTaskData, difficulty: Difficulty) {
    super(data.id, difficulty, data.title ?? data.subject ?? data.prompt.slice(0, 40));
  }

  /** »Brug tabellen `car` og kolonnerne `brand`, `model`.« */
  get useText(): string {
    const u = this.data.use ?? this.data.tables.map(table => ({ table, columns: [] as string[] }));
    const cols = (c: string[]) => c.map(x => `\`${x}\``).join(', ');
    return u.length === 1
      ? `${L('Brug tabellen', 'Use the table')} \`${u[0].table}\`${u[0].columns.length ? ` ${L('og kolonnerne', 'and the columns')} ${cols(u[0].columns)}` : ''}.`
      : `${L('Brug tabellerne', 'Use the tables')} ${u.map(x => `\`${x.table}\`${x.columns.length ? ` (${cols(x.columns)})` : ''}`).join(', ')}.`;
  }
  get depts(): string[] { return this.data.depts ?? []; }
  get feature(): string { return this.data.feature ?? this.data.prompt; }
  get featureTitle(): string { return this.data.featureTitle ?? this.title; }
  get source(): SqlTaskSource { return this.data.source; }
  get prompt(): string { return this.data.prompt; }
  get tables(): string[] { return this.data.tables; }
  get solution(): string { return this.data.solution; }
  get rowOrderMatters(): boolean { return this.data.ordered; }
  /** Bruges til INSERT/UPDATE/DELETE: forespørgslen, der viser om ændringen er rigtig. */
  get checkQuery(): string | undefined { return this.data.check; }
}
