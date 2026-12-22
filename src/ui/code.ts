// Kodeeksempler i terminal-stil med IntelliJ (Darcula)-farver.
import { esc } from './format';
import { L } from '../i18n';

export type CodePart = [lang: 'java' | 'sql' | 'html', source: string, firstLine: number, fields: string[]];
export type CodeExample = [fileName: string, parts: CodePart[]];

const JAVA_KW = new Set('abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws true false try var void while'.split(' '));
const SQL_KW = new Set('ADD ALL AND AS ASC AUTO_INCREMENT BETWEEN BOOLEAN BY CASCADE CHAR CHECK COALESCE CONSTRAINT COUNT CREATE CROSS DATE DATETIME DECIMAL DEFAULT DELETE DESC DISTINCT DROP ELSE END EXISTS FALSE FOREIGN FROM FULL GROUP HAVING IF IN INDEX INNER INSERT INT INTO IS JOIN KEY LEFT LIKE LIMIT MAX MIN NOT NULL ON OR ORDER OUTER PRIMARY REFERENCES RIGHT SELECT SET SUM AVG TABLE THEN TRUE UNION UNIQUE UPDATE USE VALUES VARCHAR WHEN WHERE'.split(' '));

/** Én regex pr. sprog; den første gruppe, der matcher, bestemmer farven. */
const RULES: Record<CodePart[0], [RegExp, string[]]> = {
  java: [/(\/\/.*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])')|(@\w+)|(\b\d+(?:\.\d+)?[LlFfDd]?\b)|(\b[a-zA-Z_]\w*(?=\s*\())|(\b[a-zA-Z_]\w*\b)/g,
    ['com', 'str', 'ann', 'num', 'fn', 'id']],
  sql: [/(--.*)|('(?:''|[^'])*')|(\b\d+(?:\.\d+)?\b)|(\b[a-zA-Z_]\w*(?=\s*\())|(\b[a-zA-Z_]\w*\b)/g,
    ['com', 'str', 'num', 'fn', 'id']],
  html: [/(<!--[\s\S]*?-->)|("[^"]*")|(<\/?[\w-]+|\/?>)|(\b(?:th|sec):[\w-]+|\b[\w-]+(?==))|(\$\{[^}]*\}|\*\{[^}]*\}|@\{[^}]*\})/g,
    ['com', 'str', 'tag', 'attr', 'expr']],
};

export function highlight(lang: CodePart[0], src: string, fields: string[] = []): string {
  const [re, kinds] = RULES[lang];
  let out = '', last = 0;
  for (const m of src.matchAll(new RegExp(re))) {
    out += esc(src.slice(last, m.index));
    const g = m.slice(1).findIndex(x => x !== undefined);
    let kind = kinds[g];
    const word = m[0];
    if (kind === 'id' || kind === 'fn') {
      if (lang === 'java' && JAVA_KW.has(word)) kind = 'kw';
      else if (lang === 'sql' && SQL_KW.has(word.toUpperCase())) kind = 'kw';
      else if (fields.includes(word)) kind = 'field';
      else if (kind === 'id') kind = /^[A-Z]/.test(word) && lang === 'java' ? 'type' : '';
    }
    out += kind ? `<span class="t-${kind}">${esc(word)}</span>` : esc(word);
    last = m.index! + word.length;
  }
  return out + esc(src.slice(last));
}

/** Et kodevindue som en IntelliJ-fane: filnavn øverst, linjenumre i venstre side. */
export function codeBlock(file: string, parts: CodePart[]): string {
  return `<div class="ide"><div class="tab">${esc(file)}</div>${parts.map(([lang, src, start, fields]) =>
    `<div class="src"><pre class="ln" aria-hidden="true">${src.split('\n').map((_, k) => start + k).join('\n')}</pre><pre><code>${highlight(lang, src, fields)}</code></pre></div>`).join('')}</div>`;
}

/** Kodevindue, hvor én linje er et tekstfelt, som spilleren skal rette. */
export function fixBlock(file: string, lang: CodePart[0], start: number, before: string[], value: string, after: string[]): string {
  const part = (lines: string[], from: number) => lines.length ? `<div class="src"><pre class="ln" aria-hidden="true">${lines.map((_, k) => from + k).join('\n')}</pre><pre><code>${highlight(lang, lines.join('\n'), [])}</code></pre></div>` : '';
  const at = start + before.length;
  return `<div class="ide"><div class="tab">${esc(file)}</div>${part(before, start)}
    <div class="src fixrow"><pre class="ln" aria-hidden="true">${at}</pre><input id="fixline" spellcheck="false" autocomplete="off" aria-label="${L(`Linje ${at}, ret koden`, `Line ${at}, fix the code`)}" value="${esc(value)}"></div>
    ${part(after, at + 1)}</div>`;
}
