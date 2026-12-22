import type { LevelConfig } from '../model/types';
// Alle tal i spillet samlet ét sted, så balancen kan justeres uden at røre logikken.
import type { DifficultyId } from '../model/types';
import { L } from '../i18n';

export const SECOND = 1000, MINUTE = 60 * SECOND;

export const RULES = {
  startCash: 50_000,
  /** træning: kassen, man starter med i level 1–5 (i et rigtigt spil har man tjent den på de levels før) */
  trainingCash: [50_000, 150_000, 300_000, 500_000, 800_000],
  /** Økonomien: Bilabonnement betaler en faktura pr. leveret opgave (ca. 1.000 kr i timen: let ≈ 1 dag,
   *  middel ≈ 2 dage, kompleks ≈ 4 dage). Udgifterne er løn + drift (husleje, strøm, licenser, kaffe). */
  /** betaling for en løst opgave i level 1: [let, middel, kompleks] */
  basePay: [8_000, 15_000, 30_000] as Record<DifficultyId, number>,
  /** betalingen ganges med dette pr. level, fordi Bilabonnement får flere kunder */
  levelPayFactor: [1, 1.2, 1.45, 1.75, 2.1],
  /** et forkert svar koster en del af betalingen i fejlretning */
  wrongCostShare: 0.25,
  linesShipped: [40, 120, 300] as Record<DifficultyId, number>,
  backlogSize: 6,

  satisfaction: {
    start: 60, max: 100,
    taskCorrect: 3, taskWrong: -8, taskTimeout: -10,
    callSolved: 10, callFailed: -15, callMissed: -10,
    /** at lægge på midt i et opkald er det værste, man kan gøre over for kunden */
    callHungUp: -25,
    /** under denne grænse er der krise hos Bilabonnement; ved 0 er man fyret */
    crisisBelow: 10,
    mailCorrect: 5, mailWrong: -8,
    /** pr. ulæst/ubesvaret mail pr. minut */
    unreadPerMinute: -1,
    /** det koster lidt tillid hos Bilabonnement at spørge Jakob */
    askJakob: -3,
  },

  /** telefonen ringer hvert 2. minut i alle levels */
  calls: { every: 2 * MINUTE, first: 45 * SECOND, ringFor: 30 * SECOND, solveWithin: 3 * MINUTE,
    /** er man midt i en opgave, venter den, der ringer, og man får så lang tid til at tage den bagefter */ hold: 15 * SECOND },
  /** en mail kommer midt mellem to opkald */
  mails: { toastFor: 30 * SECOND },
  /** svartid, tid til opkald og mails ganges med dette pr. level: [level 1 … level 5] */
  timeFactor: [1, 1.15, 1.3, 1.45, 1.6],
  /** mails må vente så længe, før de begynder at koste tilfredshed (ganges med timeFactor og sværhedsgrad) */
  mailGrace: 4 * MINUTE,
  /** Product Owner ringer sjældent (vægt i forhold til de andre, der ringer, 1 = lige så ofte); hun sender hellere en mail */
  poCallWeight: 0.25,
  /** en måned er 4 min på Easy, 3 min på Medium og 2 min på Hard (se MODES): løn og drift betales hver måned */
  /** drift pr. måned i levelet: garagen er gratis nær, New York er dyrt */
  overhead: [4_000, 9_000, 20_000, 38_000, 65_000],
  /** rekruttering og oplæring: en månedsløn, hver gang man ansætter */
  hireFeeMonths: 1,
  /** månedsløn i level 1 og stigning pr. level */
  salary: {
    leader: 60_000, employee: 30_000, outsourced: 12_000,
    /** lønnen stiger ca. 20 % pr. level (1984 → 2000) */
    leaderGrowth: 1.2, otherGrowth: 1.2,
  },
  /** hvad teamet fakturerer pr. måned, som gange sin egen løn (en konsulent giver ca. 20–25 % overskud) */
  output: {
    employee: 1.25, leader: 1.2,
    outsourced: 1.9,         // × lønnen, men …
    outsourcedFailChance: 0.35,   // … nogle måneder leverer de ingenting brugbart
    lines: { employee: 60, leader: 150, outsourced: 40 },
    /** en leder får sine egne medarbejdere til at levere mere */
    leaderBoostsOwnDepartment: 0.5,
    /** alle fire ledere ansat: de komplementerer hinanden */
    fullTeamBoost: 0.1,
    /** Bilabonnement har kun arbejde nok til et vist team: resten af kapaciteten sidder på bænken (kr. pr. måned pr. level) */
    demand: [0, 110_000, 320_000, 520_000, 850_000],
  },
  /** ledernes styrker, når de er ansat */
  strengths: {
    topicPayBoost: 0.25,        // opgaver i lederens afdeling betaler mere
    gustavExtraSeconds: 15,     // Gustav: mere tid til alle opgaver
    rasmusSatisfactionBoost: 0.5, // Rasmus: opkald og mails giver mere tilfredshed
    alLinesFactor: 2,           // aL: teamet shipper dobbelt så mange linjer
  },
  /** man kan spørge en leder om en opgave i hans afdeling én gang pr. level; spørger man igen,
   *  kommer svagheden frem i 3 min. En engangsbonus (én pr. leder pr. level) giver et ekstra spørgsmål uden svaghed. */
  /** bonus: engangsbeløb på 40 % af lederens månedsløn, én pr. leder pr. level */
  askLeader: { freePerLevel: 1, weaknessFor: 3 * MINUTE, bonusShareOfSalary: 0.4 },
  /** højst én tilfældig svaghed pr. level, på et tilfældigt tidspunkt mellem 15 % og 85 % af levellet */
  weakness: { window: [0.15, 0.85], chance: 1, chanceWithFullTeam: 0.5, lasts: MINUTE, gustavLasts: 2 * MINUTE },
  /** Jakob kan ansættes som CTO i level 5: dyrest af alle og boost til hele teamet.
   *  Spørger man ham på 3 opgaver i træk, går han ned med stress i 7 minutter. */
  cto: { availableFromLevel: 5, salaryPerMonth: 200_000, teamBoost: 0.2, stressAfterInARow: 3, stressFor: 7 * MINUTE },
  /** Sprint = level: alle tasks på boardet skal være løst rigtigt. Højst `maxOpen` tasks i TO DO + IN PROGRESS.
   *  Sprint review: bonus pr. task løst i første forsøg (× betaling for en let opgave), dobbelt hvis ingen fejl. */
  sprint: { maxOpen: 10, reviewBonusPerTask: 0.5 },
  /** en ansat leder kan tage en task fra boardet: tager tid, lykkes oftest i egen afdeling, og firmaet får hele betalingen
   *  (lederen får jo løn i forvejen) */
  leaderWork: { time: 2 * MINUTE, ownSuccess: 0.9, otherSuccess: 0.6, failSatisfaction: -4 },
  /** ønsker om nye tasks kommer som mails fra Product Owner og ansatte ledere. At afvise koster dyrt. */
  requests: { every: 150 * SECOND, first: 90 * SECOND, poShare: 0.5,
    /** andel af Product Owners mails, der er en ny funktion, hvor man skal finde noget i databasen med SQL */
    poSqlShare: 0.5, rejectSatisfaction: -12, leaderWeaknessWithin: 10 * MINUTE },
  /** rigtige svar i træk: hver opgave efter den anden i rækken betaler lidt mere */
  streak: { step: 0.1, max: 0.5 },
  /** censors karakter: [mindste andel rigtige, karakter, kommentar] */
  grades: [
    [0.95, '12', L('Fremragende. Censor har ikke flere spørgsmål.', 'Excellent. The examiner has no further questions.')],
    [0.85, '10', L('Fortrinligt. Kun småting at pille ved.', 'Very good. Only small things to pick at.')],
    [0.7, '7', L('Godt. Du har styr på det meste.', 'Good. You have most of it under control.')],
    [0.55, '4', L('Jævnt. Du kom igennem, men censor rynkede panden.', 'Fair. You got through, but the examiner frowned.')],
    [0.4, '02', L('Tilstrækkeligt. Bestået er bestået.', 'Adequate. A pass is a pass.')],
    [0, '00', L('Ikke bestået. Censor foreslår en kop kaffe og et kig på noterne.', 'Failed. The examiner suggests a cup of coffee and a look at your notes.')],
  ] as [number, string, string][],
  /** retrospective: én forbedring til næste sprint */
  retro: { focusSeconds: 10, pairWrongShare: 0.5, fewerMeetings: 1.5, coffeeSatisfaction: 10 },
  /** konkurs: kassen er i minus på to lønningsdage i træk */
  bankruptAfterNegativePaydays: 2,

  /** hackerangreb pr. level [level 1 … level 5] på tilfældige tidspunkter. Tiden ganges med timeFactor.
   *  Lykkes angrebet, koster det en del af kassen (mindst `minCost` × betaling for en middel opgave). */
  hacker: { perLevel: [0, 0, 1, 2, 3], fixWithin: 2 * MINUTE, payFactor: 1.5, costShareOfCash: 0.25, minCost: 2,
            satisfactionWin: 5, satisfactionFail: -15, retryAfter: 30 * SECOND },
  /** avisartikler: 2 pr. level. boost = højere indtjening i et stykke tid */
  news: { perLevel: 2, window: [0.1, 0.8], boostFactor: 1.5, boostFor: 2 * MINUTE, satisfaction: 10 },
  /** Investorer tilbyder kapital på mail (kan afvises). De tager en andel af hver måneds overskud resten af spillet.
   *  Jannick kommer i level 2 (lille beløb, lille andel), Jaron i level 3 (stort beløb, stor andel). */
  shareholders: {
    jannick: { level: 2, amount: 150_000, share: 0.1, at: 100 * SECOND },
    jaron: { level: 3, amount: 600_000, share: 0.25, at: 100 * SECOND },
  } as Record<'jannick' | 'jaron', { level: number; amount: number; share: number; at: number }>,
  /** Jaron og Jannick redder firmaet én gang pr. level, når kassen er i minus, hvis man løser deres SQL-opgave */
  investors: { solveWithin: 3 * MINUTE, minAmountFactor: 3, buffer: 1.5 },
  /** AI-krakket: slut-boss i level 5, når målet er nået. 4 trin, mindst 3 rigtige. */
  crash: { time: 8 * MINUTE, needCorrect: 3, wrongCostFactor: 1, sqlAttempts: 3, startPrice: 100, priceWrong: -30, priceRight: 15 },

  /** aL er AI-mesteren og kan først ansættes, når AI er opfundet i 1991 (level 3) */
  leaderFromLevel: { al: 3 } as Partial<Record<string, number>>,
  /** højst så mange ledere på holdet i et level (level 2: én, level 3: to, level 4: tre, level 5: alle) */
  leaderCap: { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 } as Record<number, number>,

  /** andel af opgaverne på SCRUM-boardet, hvor man skal rette en linje kode */
  fixShare: 0.25,

  /** Spørg Jakob: antal gange pr. level [level 1 … level 5] */
  jakobPerLevel: [1, 1, 2, 2, 3],
};

/** tid i ms for noget, der varer `ms` i level 1 */
/** tid pr. level ganget med sværhedsgraden (Easy/Medium/Hard), som spilleren valgte */
export const levelTime = (ms: number, level: LevelConfig) => Math.round(ms * RULES.timeFactor[level.id - 1] * (level.timeScale ?? 1));

/** Easy giver 50 % mere tid til alt, Hard 50 % mindre. Medium er spillet, som det er designet. */
export const MODES = {
  easy: { name: 'Easy', timeScale: 1.5, month: 4 * MINUTE, text: L('50 % mere tid til opgaver, opkald og mails. En måned varer 4 minutter.', '50% more time for tasks, calls and mails. A month lasts 4 minutes.') },
  medium: { name: 'Medium', timeScale: 1, month: 3 * MINUTE, text: L('Spillet, som det er tænkt. Godt til eksamenstræning. En måned varer 3 minutter.', 'The game as intended. Good for exam training. A month lasts 3 minutes.') },
  hard: { name: 'Hard', timeScale: 0.5, month: 2 * MINUTE, text: L('Halvt så lang tid til alt. En måned varer 2 minutter. Kun for dem, der kan pensum udenad.', 'Half the time for everything. A month lasts 2 minutes. Only for those who know the syllabus by heart.') },
} as const;
export type Mode = keyof typeof MODES;

/** forbedringer, man kan vælge i retrospective */
export type Improvement = 'focus' | 'pair' | 'meetings' | 'coffee';

/** levelet med spillerens sværhedsgrad lagt på */
export const withMode = (level: LevelConfig, mode: Mode = 'medium'): LevelConfig =>
  ({ ...level, durationMinutes: level.durationMinutes * MODES[mode].timeScale, timeScale: MODES[mode].timeScale, monthMs: MODES[mode].month });

export const salaryFor = (kind: 'leader' | 'employee' | 'outsourced', level: number) => Math.round(
  RULES.salary[kind] * (kind === 'leader' ? RULES.salary.leaderGrowth : RULES.salary.otherGrowth) ** (level - 1));

export function payFor(difficulty: DifficultyId, level: number): number {
  return Math.round(RULES.basePay[difficulty] * RULES.levelPayFactor[level - 1]);
}
