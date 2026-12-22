import { RULES, salaryFor } from '../config/rules';

export type LeaderId = 'mads' | 'rasmus' | 'gustav' | 'al';
export const LEADERS: { id: LeaderId; name: string; departmentId: string }[] = [
  { id: 'rasmus', name: 'Rasmus', departmentId: 'analysis' },
  { id: 'mads', name: 'Mads', departmentId: 'database' },
  { id: 'gustav', name: 'Gustav', departmentId: 'backend' },
  { id: 'al', name: 'aL', departmentId: 'frontend' },
];

/** Hvem der er ansat. Følger med firmaet fra level til level. */
/** fornavne på de ordinære medarbejdere (ikke ledernes navne) */
export const EMPLOYEE_NAMES = ['Nadine', 'Oscar', 'Mikkel', 'Aliza', 'Tor', 'Jasser', 'Emma', 'Nicklas', 'Mateusz', 'Ava', 'Patrick',
  'Johan', 'Valdemar', 'Mattie', 'Philip', 'Christian', 'Nico', 'Marcus', 'Owen', 'Mike', 'William', 'Jesper'];

export class Staff {
  readonly leaders = new Set<LeaderId>();
  /** antal almindelige medarbejdere pr. afdeling */
  readonly employees = new Map<string, number>();
  outsourced = 0;
  cto = false;
  /** hvornår en leders svaghed slog til; bruges til humør og effekter */
  readonly weakUntil = new Map<LeaderId, number>();

  get headcount(): number {
    return this.leaders.size + [...this.employees.values()].reduce((a, b) => a + b, 0) + (this.cto ? 1 : 0);
  }
  get isEmpty(): boolean { return this.headcount === 0 && this.outsourced === 0; }
  get fullTeam(): boolean { return this.leaders.size === LEADERS.length; }

  has(id: LeaderId): boolean { return this.leaders.has(id); }
  employeesIn(dept: string): number { return this.employees.get(dept) ?? 0; }
  /** navnene følger af antallet, så de også passer med gemte spil; den sidst ansatte fyres først */
  employeeNames(dept: string): string[] {
    const d = Math.max(0, LEADERS.findIndex(l => l.departmentId === dept));
    return Array.from({ length: this.employeesIn(dept) }, (_, k) => EMPLOYEE_NAMES[(d + LEADERS.length * k) % EMPLOYEE_NAMES.length]);
  }
  leaderOf(dept: string): LeaderId | undefined { return LEADERS.find(l => l.departmentId === dept && this.has(l.id))?.id; }
  isWeak(id: LeaderId, now: number): boolean { return now < (this.weakUntil.get(id) ?? 0); }

  leaderSalary(id: LeaderId, level: number): number {
    return salaryFor('leader', level);
  }

  payroll(level: number): number {
    const employees = [...this.employees.values()].reduce((a, b) => a + b, 0);
    const leaders = [...this.leaders].reduce((sum, id) => sum + this.leaderSalary(id, level), 0);
    return leaders + employees * salaryFor('employee', level)
      + this.outsourced * salaryFor('outsourced', level) + (this.cto ? RULES.cto.salaryPerMonth : 0);
  }
}
