import data from '../data/requesters.json';

export type RequesterKind = 'po' | 'boss' | 'normal' | 'junior';
export interface Requester {
  id: string; name: string; title: string;
  /** afdeling (se requesters.json): afgør, hvilke ønsker det giver mening, at personen har */
  dept: string; kind: RequesterKind;
  /** første level, hvor personen findes */ level: number;
  portrait: string | null;
  /** »Camilla, Kundeservice«: bruges som afsender og som nøgle til portrættet */
  label: string;
}
interface Dept { label: string; group: string; closings: string[]; }
const depts = data.depts as Record<string, Dept>;

export const ALL_REQUESTERS: Requester[] = data.people.map(p => ({ ...p, kind: p.kind as RequesterKind, label: `${p.name}, ${p.title}` }));
export const requestersFor = (level: number): Requester[] => ALL_REQUESTERS.filter(r => r.level <= level);
export const deptLabel = (dept: string) => depts[dept]?.label ?? dept;
const closing = (r: Requester, n: number) => depts[r.dept].closings[n % Math.max(1, depts[r.dept].closings.length)] ?? '';

/** vælger en afsender: kun afdelinger, der passer (Product Owner kan dog altid videreformidle), og hun vælges sjældent */
export function pickRequester(pool: Requester[], rng: () => number, depts?: string[], poWeight = 0.3): Requester {
  const fit = depts ? pool.filter(r => r.kind === 'po' || depts.includes(r.dept)) : pool;
  const list = fit.length ? fit : pool;
  const w = (r: Requester) => r.kind === 'po' ? poWeight : 1;
  let x = rng() * list.reduce((s, r) => s + w(r), 0);
  return list.find(r => (x -= w(r)) < 0) ?? list[0];
}

/** »Hej, det er Camilla fra Kundeservice. …« */
const intro = (r: Requester) => r.kind === 'po' ? '' : r.kind === 'boss' ? `${r.name} her. `
  : r.kind === 'junior' ? `Hej, jeg hedder ${r.name}, og jeg er ${r.title.toLowerCase()}. `
  : `Hej, det er ${r.name} fra ${deptLabel(r.dept)}. `;

/** et ønske om en SQL-funktion, som mail */
export function sqlMailText(r: Requester, feature: string, n = 0): string {
  if (r.kind === 'po') return `Flere afdelinger har bedt om ${feature}. Kan du tage den med i sprinten?`;
  const body = r.kind === 'junior' ? `Kan du hjælpe mig med ${feature}? Det ville gøre mit arbejde meget lettere.` : `Kan du lave ${feature}?`;
  return `${intro(r)}${body} ${r.kind === 'junior' ? '' : closing(r, n)}`.trim();
}

/** et almindeligt ønske, som mail */
export const requestMailText = (r: Requester, text: string) => `${intro(r)}${text}`.trim();

/** en haste-opgave i telefonen */
export function urgentCallText(r: Requester, feature: string): string {
  const waiting = r.kind === 'po' ? 'Flere afdelinger venter på det'
    : depts[r.dept]?.group === 'kunder' ? 'Kunderne venter i telefonen' : 'Vi kan ikke komme videre med arbejdet';
  return `${r.kind === 'junior' ? 'Undskyld, at jeg ringer, jeg er ny her. ' : ''}Det haster! Vi mangler ${feature}. ${waiting}, så jeg har brug for din hjælp med det samme.`;
}

/** hvem der stiller et spørgsmål om systemet pr. mail: afdelinger, som emnet giver mening for */
const QUESTION_DEPTS: Record<string, string[]> = {
  sql: ['data', 'oekonomi', 'flaade', 'vaerksted'], prog: ['po', 'data'], web: ['marketing', 'kundeservice', 'po'],
  su: ['po', 'ledelse', 'hr'], ito: ['ledelse', 'oekonomi', 'salg', 'hr'],
};
export const questionSender = (pool: Requester[], rng: () => number, topicId: string): Requester =>
  pickRequester(pool, rng, QUESTION_DEPTS[topicId], QUESTION_DEPTS[topicId]?.includes('po') ? 1 : 0.25);
