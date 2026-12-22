import { Task } from './Task';
import type { Difficulty, Topic } from '../types';

export interface FixData {
  id: string; topicId: string; difficultyId: number; title: string; question: string;
  file: string; lang: 'java' | 'sql' | 'html'; startLine: number;
  /** koden før og efter den linje, der skal rettes */
  before: string[]; after: string[];
  /** den forkerte linje, som spilleren skal rette */
  line: string;
  /** rigtige versioner af linjen; mellemrum tæller ikke */
  accept: string[];
  explanation: string;
  /** når flere værdier er rigtige (fx en skygge): regex mod linjen uden mellemrum og afsluttende semikolon */
  pattern?: string;
  /** SQL: store og små bogstaver er ligegyldige */
  ignoreCase?: boolean;
  /** fix: én linje er forkert og skal rettes (standard). write: linjen mangler, og man skriver den selv */
  mode?: 'fix' | 'write';
}

/** Ret koden: én linje er forkert, og spilleren skriver den rigtige. */
export class FixTask extends Task {
  readonly kind = 'fix';

  constructor(readonly data: FixData, difficulty: Difficulty, readonly topic: Topic) { super(data.id, difficulty, data.title); }

  get question(): string { return this.data.question; }
  get solution(): string { return this.data.accept[0]; }
  /** det tager længere tid at skrive kode end at vælge et svar */
  override get answerSeconds(): number { return this.difficulty.answerSeconds + 30; }

  isCorrect(line: string): boolean {
    const { lang, file, accept, pattern, ignoreCase } = this.data, loose = lang === 'sql' || file.endsWith('.css');
    // attributternes rækkefølge er ligegyldig i HTML
    const attrs = (s: string) => s.replace(/<([\w:]+)((?:\s+[\w:-]+(?:\s*=\s*"[^"]*")?)+)\s*\/?>/g, (_, tag, list) =>
      `<${tag} ${list.match(/[\w:-]+(?:\s*=\s*"[^"]*")?/g).sort().join(' ')}>`);
    const strip = (s: string) => { const t = (lang === 'html' ? attrs(s.replace(/'/g, '"')) : s).replace(/\s+/g, ''); return ignoreCase ? t.toUpperCase() : t; };
    if (strip(line) === strip(this.data.line)) return false;   // intet er rettet
    const norm = (s: string) => loose ? strip(s).replace(/;$/, '') : strip(s);   // SQL og CSS virker også uden det sidste semikolon
    return accept.some(a => norm(a) === norm(line)) || (!!pattern && new RegExp(pattern, 'i').test(norm(line)));
  }
}
