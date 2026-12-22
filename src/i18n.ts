/** Dansk eller engelsk. Valget huskes i browseren; siden genindlæses ved skift, så al tekst læses ind på det nye sprog. */
export type Lang = 'da' | 'en';
export const LANGS: Record<Lang, string> = { da: 'Dansk', en: 'English' };

const KEY = 'back-to-the-code.lang';
const saved = (): string | null => { try { return localStorage.getItem(KEY); } catch { return globalThis.location?.hash.slice(1) ?? null; } };

export const lang: Lang = saved() === 'en' ? 'en' : 'da';
/** til tal og datoer: 1.170 kr eller 1,170 kr */
export const locale = lang === 'en' ? 'en-US' : 'da-DK';

/** vælger den danske eller engelske udgave af en tekst (eller af en datafil) */
export const L = <T>(da: T, en: T): T => lang === 'en' ? en : da;

export function setLang(next: Lang): void {
  try { localStorage.setItem(KEY, next); } catch { location.hash = next; }   // uden browserlager står valget i adressen
  location.reload();
}
