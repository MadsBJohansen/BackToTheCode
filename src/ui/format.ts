export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/** `kode` i tekster bliver til <code> */
export const fmt = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
export const kr = (n: number) => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('da-DK') + ' kr';
export const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
