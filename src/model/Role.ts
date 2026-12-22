/** Spillerens rolle, valgt før spillet starter. Den ændrer, hvilke opgaver man får, og giver en fordel og en ulempe. */
export type Role = 'dev' | 'pm' | 'design';

export interface RoleInfo {
  name: string; tagline: string;
  /** hvilke opgaver man får flest af, i spillerens egne ord */
  focus: string;
  /** hvor ofte et emne trækkes, i forhold til andre (1 = normalt) */
  topics: Record<string, number>;
  /** andel af boardets opgaver, der er »ret koden« eller »skriv koden« */
  fixShare: number;
  /** ønsker på mail: andel der er SQL-funktioner, og hvilken afdelings opgaver der foretrækkes ([afdeling, andel]) */
  requests: { sql: number; prefer?: [string, number] };
  perk: string; con: string;
  /** SQL-opkald: de fleste kommer fra Product Owner, men nogle roller får færre */
  effects: {
    /** ekstra sekunder på »ret koden« */ fixExtraSeconds: number;
    /** betaling for »ret koden« */ fixPay: number;
    /** tilfredshed ved rigtige svar */ gain: number;
    /** straf for ulæste mails */ unread: number;
    /** tid til at lukke et hul ved hackerangreb */ hackerTime: number;
    /** at afvise et ønske koster tilfredshed */ rejectCosts: boolean;
    /** lederes arbejdstid på en task */ leaderTime: number;
  };
}

const none = { fixExtraSeconds: 0, fixPay: 1, gain: 1, unread: 1, hackerTime: 1, rejectCosts: true, leaderTime: 1 };

export const ROLES: Record<Role, RoleInfo> = {
  dev: { name: 'Programmøren', tagline: 'Du skriver koden selv.', focus: 'SQL, Java og »ret koden«',
    topics: { sql: 2, prog: 2.5, su: 0.7, ito: 0.4, web: 0.8 }, fixShare: 0.65, requests: { sql: 0.6, prefer: ['backend', 0.4] },
    perk: '+15 sek. på alle »ret koden«-opgaver', con: 'Ulæste mails koster dobbelt så meget tilfredshed',
    effects: { ...none, fixExtraSeconds: 15, unread: 2 } },
  pm: { name: 'Projektlederen', tagline: 'Du styrer teamet og kunden.', focus: 'Systemudvikling, SCRUM, IT og forretning',
    topics: { sql: 0.7, prog: 0.5, su: 2.5, ito: 2.5, web: 0.8 }, fixShare: 0.12, requests: { sql: 0.2, prefer: ['analysis', 0.6] },
    perk: 'Ønsker kan afvises gratis, og lederne arbejder 30 % hurtigere', con: '»Ret koden« betaler kun 70 %',
    effects: { ...none, fixPay: 0.7, rejectCosts: false, leaderTime: 0.7 } },
  design: { name: 'Designeren', tagline: 'Du tænker i brugere og skærme.', focus: 'Thymeleaf, HTML, CSS og UX',
    topics: { sql: 0.5, prog: 0.5, su: 0.8, ito: 0.6, web: 12 }, fixShare: 0.8, requests: { sql: 0.08, prefer: ['frontend', 0.9] },
    perk: 'Tilfredsheden stiger 50 % mere ved rigtige svar', con: 'Hackerangreb: kun 60 % af tiden',
    effects: { ...none, gain: 1.5, hackerTime: 0.6 } },
};

/** uden rolle (træning): alle emner lige, ingen fordele eller ulemper */
export const NO_ROLE: Pick<RoleInfo, 'topics' | 'effects'> = { topics: {}, effects: none };
/** uden rolle: blandet */
export const NO_ROLE_REQUESTS: RoleInfo['requests'] = { sql: 0.5 };
