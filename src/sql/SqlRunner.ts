import initSqlJs from 'sql.js/dist/sql-wasm-inline.js';
import type { Database, QueryExecResult, SqlJsStatic } from 'sql.js';
import schema from '../data/sql/schema.sql?raw';
import seed from '../data/sql/seed.sql?raw';
import type { SqlTask } from '../model/tasks/SqlTask';
import { L } from '../i18n';

export interface ResultTable { columns: string[]; values: unknown[][]; }

export type Cardinality = 'one' | 'zeroOne' | 'zeroMany';
export interface ErdColumn { name: string; type: string; pk: boolean; fk: boolean; unique: boolean; nullable: boolean; }
export interface ErdTable { name: string; columns: ErdColumn[]; }
/** child.col → parent.to. childSym står ved child-tabellen, parentSym ved parent-tabellen. */
export interface ErdRelation { child: string; col: string; parent: string; to: string; childSym: Cardinality; parentSym: Cardinality; }
export interface GradeResult {
  correct: boolean;
  /** forklaring til spilleren, tom når svaret er rigtigt */
  message: string;
  mine?: ResultTable;
  want?: ResultTable;
  error?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const EMPTY: ResultTable = { columns: [], values: [] };
const last = (r: QueryExecResult[]): ResultTable => r.length ? r[r.length - 1] : EMPTY;
const norm = (v: unknown) => v === null ? '∅'
  : (typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(String(v))) ? String(Math.round(+String(v) * 100) / 100) : String(v);

/** Gør Bilabonnements MySQL-script spiseligt for SQLite (sql.js). */
export function toSqlite(sql: string): string {
  const vars: Record<string, string> = {};
  return sql
    .replace(/^\s*(DROP|CREATE)\s+DATABASE[^;]*;|^\s*USE\s+\w+\s*;/gim, '')
    .replace(/SET\s+@(\w+)\s*=\s*('[^']*')\s*;/g, (_m, k, v) => { vars[k] = v; return ''; })
    .replace(/@(\w+)/g, (m, k) => vars[k] ?? m)
    .replace(/\bINT\s+AUTO_INCREMENT\s+PRIMARY\s+KEY/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/\sYEAR(\s)/g, ' INTEGER$1');
}

/** Oversætter de MySQL-funktioner, spillerne typisk skriver, til SQLite. */
export function prep(sql: string): string {
  const unit: Record<string, string> = { DAY: 'days', MONTH: 'months', YEAR: 'years' };
  return sql
    .replace(/^\s*USE\s+\w+\s*;/gim, '')
    .replace(/\bFOR\s+UPDATE\b/gi, '')
    .replace(/LAST_INSERT_ID\(\s*\)/gi, 'last_insert_rowid()')
    .replace(/DATE_(ADD|SUB)\(\s*([^,()]+(?:\([^()]*\))?)\s*,\s*INTERVAL\s+([^()]+?|\([^()]*\))\s+(DAY|MONTH|YEAR)\s*\)/gi,
      (_m, op, x, n, u) => `date(${x}, '${op.toUpperCase() === 'ADD' ? '+' : '-'}' || (${n}) || ' ${unit[u.toUpperCase()]}')`);
}

export function compare(mine: ResultTable, want: ResultTable, ordered: boolean): string {
  if (mine.columns.length !== want.columns.length) return L(`Forventet ${want.columns.length} kolonne(r), du har ${mine.columns.length}.`, `Expected ${want.columns.length} column(s), you have ${mine.columns.length}.`);
  if (mine.values.length !== want.values.length) return L(`Forventet ${want.values.length} række(r), du har ${mine.values.length}.`, `Expected ${want.values.length} row(s), you have ${mine.values.length}.`);
  const a = mine.values.map(r => r.map(norm).join('\u0001'));
  const b = want.values.map(r => r.map(norm).join('\u0001'));
  if (!ordered) { a.sort(); b.sort(); }
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) {
    if (ordered && [...a].sort().join() === [...b].sort().join()) return L('Rigtige rækker, men forkert rækkefølge. Tjek ORDER BY.', 'The right rows, but in the wrong order. Check ORDER BY.');
    return L('Rækkerne indeholder andre værdier end forventet.', 'The rows contain other values than expected.');
  }
  return '';
}

/** Kører spillerens SQL og facit i hver sin friske database og sammenligner resultaterne. */
export class SqlRunner {
  private constructor(private readonly SQL: SqlJsStatic) {}

  static async create(): Promise<SqlRunner> {
    return new SqlRunner(await initSqlJs());
  }

  freshDatabase(): Database {
    const db = new this.SQL.Database();
    const f = (name: string, fn: (...a: any[]) => unknown) => db.create_function(name, fn as never);
    f('CHAR_LENGTH', (s: unknown) => s == null ? null : [...String(s)].length);
    f('CURDATE', () => today());
    f('NOW', () => { const d = new Date(); return `${today()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; });
    f('YEAR', (d: unknown) => d == null ? null : +String(d).slice(0, 4));
    f('MONTH', (d: unknown) => d == null ? null : +String(d).slice(5, 7));
    f('DATEDIFF', (a: unknown, b: unknown) => a == null || b == null ? null
      : Math.round((Date.parse(String(a).slice(0, 10)) - Date.parse(String(b).slice(0, 10))) / 864e5));
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(toSqlite(schema));
    db.exec(toSqlite(seed));
    return db;
  }

  /** Læser tabeller, nøgler og relationer direkte fra databasen, så ERD'et altid passer til skemaet. */
  schema(): { tables: ErdTable[]; relations: ErdRelation[] } {
    const db = this.freshDatabase();
    const q = (sql: string) => (db.exec(sql)[0]?.values ?? []) as any[][];
    const relations: ErdRelation[] = [];
    const tables = q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map(([t]) => {
      const cols = q(`PRAGMA table_info(${t})`);
      const notNull = Object.fromEntries(cols.map(c => [c[1], !!c[3]]));
      const unique = new Set(q(`PRAGMA index_list(${t})`).filter(i => i[2]).map(i => q(`PRAGMA index_info(${i[1]})`))
        .filter(c => c.length === 1).map(c => c[0][2]));
      const fks = new Set<string>();
      for (const [, , parent, from, to] of q(`PRAGMA foreign_key_list(${t})`)) {
        fks.add(from);
        relations.push({ child: t, col: from, parent, to, childSym: unique.has(from) ? 'zeroOne' : 'zeroMany', parentSym: notNull[from] ? 'one' : 'zeroOne' });
      }
      return { name: t, columns: cols.map(c => ({
        name: c[1], type: c[1] === 'year' ? 'YEAR' : String(c[2]).replace('INTEGER', 'INT'),
        pk: !!c[5], fk: fks.has(c[1]), unique: unique.has(c[1]), nullable: !c[3] && !c[5] })) };
    });
    db.close();
    return { tables, relations };
  }

  grade(task: SqlTask, playerSql: string): GradeResult {
    const mineDb = this.freshDatabase(), wantDb = this.freshDatabase();
    try {
      let mineRes: QueryExecResult[];
      try { mineRes = mineDb.exec(prep(playerSql)); }
      catch (e) { return { correct: false, message: L('SQL-fejl: ', 'SQL error: ') + (e as Error).message, error: (e as Error).message }; }
      const wantRes = wantDb.exec(prep(task.solution));
      let mine = last(mineRes), want = last(wantRes);
      if (task.checkQuery) { mine = last(mineDb.exec(task.checkQuery)); want = last(wantDb.exec(task.checkQuery)); }
      const message = compare(mine, want, task.rowOrderMatters);
      return { correct: message === '', message, mine, want };
    } finally {
      mineDb.close(); wantDb.close();
    }
  }
}
