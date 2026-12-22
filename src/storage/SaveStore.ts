import type { Carry } from '../core/Game';
import type { Improvement, Mode } from '../config/rules';
import type { Role } from '../model/Role';
import { Company } from '../model/Company';
import { Staff, type LeaderId } from '../model/Staff';

/** et klik i spillet med spillets tid, så et gemt level kan spilles frem igen */
export interface PlayerAction { t: number; a: string; id?: number; val?: string; key?: string; sql?: string; }

/** Et gemt spil: firmaet og teamet, som de var, da levelet startede, og evt. hvor langt man var nået i levelet. */
export interface SaveGame {
  id: string;
  name: string;
  savedAt: number;
  levelId: number;
  mode: Mode;
  /** spillerens rolle; ældre gemte spil har ingen */
  role?: Role;
  company: { cash: number; linesShipped: number; stakes?: Record<string, number>; offered?: string[] };
  staff: { leaders: LeaderId[]; employees: [string, number][]; outsourced: number; cto: boolean };
  /** forbedringen fra sidste retrospective */
  improvement?: Improvement;
  /** gemt midt i et level: seed og spillerens klik, så levelet kan spilles frem til `now` (spillets tid) */
  resume?: { seed: number; now: number; actions: PlayerAction[]; crashOnly?: boolean };
}

/** Hvor spillene gemmes. Browser-versionen bruger localStorage; en database-version kan gemme via et REST-API. */
export interface SaveStore {
  list(): SaveGame[];
  put(save: SaveGame): void;
  remove(id: string): void;
}

export function toSave(id: string, name: string, levelId: number, mode: Mode, carry: Carry, now = Date.now(), role?: Role): SaveGame {
  const { company: c, staff: s } = carry;
  return { id, name, savedAt: now, levelId, mode, role, improvement: carry.improvement,
    company: { cash: c.cash, linesShipped: c.linesShipped, stakes: c.stakes, offered: c.offered },
    staff: { leaders: [...s.leaders], employees: [...s.employees], outsourced: s.outsourced, cto: s.cto } };
}

export function fromSave(save: SaveGame): Carry {
  const company = new Company(), staff = new Staff();
  Object.assign(company, save.company);
  save.staff.leaders.forEach(l => staff.leaders.add(l));
  save.staff.employees.forEach(([d, n]) => staff.employees.set(d, n));
  staff.outsourced = save.staff.outsourced;
  staff.cto = save.staff.cto;
  return { company, staff, improvement: save.improvement };
}

/** localStorage kan være slået fra eller tom; så gemmes der kun, så længe siden er åben. */
export class LocalSaveStore implements SaveStore {
  private memory: SaveGame[] = [];
  constructor(private key = 'back-to-the-code.saves') {}

  list(): SaveGame[] {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) this.memory = JSON.parse(raw) as SaveGame[];
    } catch { /* ingen adgang til localStorage: brug kopien i hukommelsen */ }
    return [...this.memory].sort((a, b) => b.savedAt - a.savedAt);
  }

  put(save: SaveGame): void { this.write([...this.list().filter(s => s.id !== save.id), save]); }
  remove(id: string): void { this.write(this.list().filter(s => s.id !== id)); }

  private write(saves: SaveGame[]): void {
    this.memory = saves;
    try { localStorage.setItem(this.key, JSON.stringify(saves)); } catch { /* se list() */ }
  }
}
