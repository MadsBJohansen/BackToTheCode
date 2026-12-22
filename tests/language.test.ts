import { afterEach, describe, expect, it, vi } from 'vitest';

const da = import.meta.glob('../src/data/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const en = import.meta.glob('../src/data/en/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const file = (path: string) => path.split('/').pop()!;
const english = Object.fromEntries(Object.entries(en).map(([p, d]) => [file(p), d]));
/** felter med tekst, spilleren læser; alt andet (id'er, tal, kode, SQL) skal være ens på de to sprog */
const TEXT = new Set(['name', 'title', 'label', 'closings', 'text', 'headline', 'story', 'question', 'options', 'explanation', 'wrongExplanations', 'attack',
  'prompt', 'featureTitle', 'feature', 'subject', 'hint', 'table', 'strength', 'weakness', 'looks', 'hello']);

/** går de to filer igennem side om side og giver alle tekster på engelsk */
function compare(a: unknown, b: unknown, where: string, text: boolean, out: [string, string][]): void {
  if (Array.isArray(a)) {
    expect((b as unknown[])?.length, where).toBe(a.length);
    a.forEach((x, i) => compare(x, (b as unknown[])[i], `${where}[${(x as { id?: string })?.id ?? i}]`, text, out));
  } else if (a && typeof a === 'object') {
    expect(Object.keys(b as object), where).toEqual(Object.keys(a));
    const sql = 'optionsAreSql' in a;
    for (const [k, v] of Object.entries(a)) compare(v, (b as Record<string, unknown>)[k], `${where}.${k}`, (text || TEXT.has(k)) && !(sql && k === 'options'), out);
  } else if (text && typeof a === 'string') { expect(typeof b, where).toBe('string'); out.push([where, b as string]); }
  else expect(b, where).toEqual(a);
}

describe('engelsk', () => {
  const texts: [string, string][] = [];
  for (const [path, d] of Object.entries(da)) {
    const name = file(path);
    if (name === 'investorHints.json') continue;   // nøglerne er oversat, se nedenfor
    it(`${name} har samme opbygning, id'er og facit som den danske`, () => compare(d, english[name], name, false, texts));
  }

  it('har ingen danske tekster tilbage', () => {
    expect(texts.length).toBeGreaterThan(4000);
    // navne og værdier fra databasen (København, Bjørn …) og tekst i `kode` må gerne være danske
    const plain = (s: string) => s.replace(/`[^`]*`/g, '').replace(/København|Brøndby|Bjørn|Søren|BØRSEN|Børsen|"Plet på bagsæde"|Ærø/g, '');
    expect(texts.filter(([, s]) => /[æøå]|\b(og|ikke|skal|hvad|hvordan|eller|kunden|bilen)\b/i.test(plain(s)))).toEqual([]);
  });

  it('har tre forskellige svar, og det rigtige er ikke til at gætte på længden', () => {
    const list = (english['statements.json'] as { id: string; options: string[]; optionsAreSql?: boolean }[]).filter(s => !s.optionsAreSql);
    for (const s of list) expect(new Set(s.options).size, s.id).toBe(3);
    const longest = list.map(s => s.options.map(o => o.length)).filter(([a, b, c]) => a > 1.12 * Math.max(b, c) && a - Math.max(b, c) > 5);
    expect(longest.length / list.length).toBeLessThan(0.2);
  });

  it('har hints fra investorerne til de samme emner', () => {
    type Book = Record<string, { fallback: string[]; concepts: Record<string, string[]>; tasks?: Record<string, string> }>;
    const a = da['../src/data/investorHints.json'] as Book, b = english['investorHints.json'] as Book;
    const titles = new Set((english['statements.json'] as { title: string }[]).map(s => s.title));
    const daTitles = new Set((da['../src/data/statements.json'] as { title: string }[]).map(s => s.title));
    for (const who of Object.keys(a)) {
      expect(Object.values(b[who].concepts).map(x => x.length)).toEqual(Object.values(a[who].concepts).map(x => x.length));
      expect(Object.keys(b[who].tasks ?? {})).toEqual(Object.keys(a[who].tasks ?? {}));
      Object.keys(a[who].concepts).forEach((k, i) => expect(titles.has(Object.keys(b[who].concepts)[i]), k).toBe(daTitles.has(k)));
    }
  });
});

describe('sprogvalg', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  const load = async (value: string | null) => {
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: () => value, setItem: () => {} });
    return { i18n: await import('../src/i18n'), format: await import('../src/ui/format'), repo: new (await import('../src/repository/JsonTaskRepository')).JsonTaskRepository() };
  };

  it('starter på dansk', async () => {
    const { i18n, format, repo } = await load(null);
    expect([i18n.lang, i18n.L('ja', 'yes'), format.kr(1170), repo.levels()[0].name]).toEqual(['da', 'ja', '1.170 kr', 'Garagen']);
  });

  it('husker engelsk: tekster, tal og opgaver skifter, men facit er det samme', async () => {
    const { i18n, format, repo } = await load('en');
    expect([i18n.lang, i18n.L('ja', 'yes'), format.kr(1170), repo.levels()[0].name]).toEqual(['en', 'yes', '1,170 kr', 'The Garage']);
    expect(repo.sqlTasks()[0].solution).toBe((da['../src/data/sqlTasks.json'] as { solution: string }[])[0].solution);
  });
});
