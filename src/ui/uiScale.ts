/** hvor store kortene i siderne er (»opløsning«); huskes i browseren */
export const UI_SCALES = [0.8, 0.9, 1, 1.1, 1.2];
const KEY = 'btc-ui-scale';
export function uiScale(): number {
  try { const v = Number(localStorage.getItem(KEY)); return UI_SCALES.includes(v) ? v : 1; } catch { return 1; }
}
export function setUiScale(v: number): void { try { localStorage.setItem(KEY, String(v)); } catch { /* privat vindue */ } }
