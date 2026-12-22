import { L, locale } from '../i18n';

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/** `kode` i tekster bliver til <code> */
export const fmt = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
/** citat med det valgte sprogs anførselstegn */
export const quote = (s: string) => L(`»${s}«`, `"${s}"`);
/** 60 % på dansk, 60% på engelsk */
export const pct = (n: number) => L(`${n} %`, `${n}%`);
export const kr = (n: number) => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString(locale) + ' kr';
export const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
