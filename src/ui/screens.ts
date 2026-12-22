// Indholdet på computerskærmen. Rene funktioner: tilstand ind, HTML ud.
import type { Game } from '../core/Game';
import type { AnswerLog } from '../core/GameContext';
import type { Mail } from '../systems/MailSystem';
import type { GradeResult, ResultTable } from '../sql/SqlRunner';
import { esc, fmt, kr } from './format';
import { RULES, levelTime, salaryFor, type Improvement } from '../config/rules';
import { LEADERS, type LeaderId } from '../model/Staff';
import { WEAKNESS, weaknessDuration } from '../systems/TeamSystem';
import { UI_SCALES } from './uiScale';
import { NEWSPAPER, NEWSPAPER_PAGE, NEWS_PHOTOS } from './art';
import type { NewsItem } from '../model/types';
import { BIG_PORTRAITS, HACKER_SCENE, INVESTORS, JAKOB, PORTRAITS, TEAM_PORTRAITS } from './art';
import { codeBlock, fixBlock, highlight } from './code';
import { FixTask } from '../model/tasks/FixTask';
import type { StatementTask } from '../model/tasks/StatementTask';
import { ChoiceTask } from '../model/tasks/ChoiceTask';
import type { SqlTask } from '../model/tasks/SqlTask';
import { InvestorSystem } from '../systems/InvestorSystem';
import { HINT_NAMES } from '../systems/InvestorHintSystem';
import { IMPROVEMENTS } from '../systems/SprintSystem';
import type { BacklogItem } from '../systems/TaskSystem';
import people from '../data/people.json';

const sqlBlock = (sql: string) => `<div class="ide"><div class="src"><pre><code>${highlight('sql', sql)}</code></pre></div></div>`;
/** de 3 svar som knapper; mailId sat, når svaret gælder en mail */
const choiceButtons = (t: StatementTask, order: number[], act: string, mailId?: number) => `<div class="choices">${order.map((i, n) =>
  `<button class="opt" data-act="${act}" ${mailId === undefined ? '' : `data-id="${mailId}"`} data-val="${i}"><b>${'ABC'[n]}</b> ${t.optionsAreSql ? `<code>${esc(t.claim(i))}</code>` : fmt(t.claim(i))}</button>`).join('')}</div>`;
/** koden står under knapperne, så SANDT/FALSK altid kan ses */
const codeHtml = (t: StatementTask) => t.code ? `<div class="dim">KODEN:</div>${codeBlock(...t.code)}` : '';

export type ScreenView =
  | { kind: 'backlog' } | { kind: 'task' } | { kind: 'call' } | { kind: 'inbox' }
  | { kind: 'team' } | { kind: 'board' } | { kind: 'done' } | { kind: 'hack' } | { kind: 'invest' } | { kind: 'crash' } | { kind: 'mail'; id: number } | { kind: 'result'; correct: boolean; title: string; text: string; amount?: number; answer?: AnswerLog; streak?: string };

const timer = (deadline: number) => `<span class="amber" data-deadline="${deadline}">…</span>`;
const bar = (deadline: number, total: number) => `<div class="bar"><div data-bar="${deadline}" data-total="${total}"></div></div>`;
const jakobBtn = (enabled: boolean, left: number, max: number) =>
  `<button class="jakob" data-act="jakob" ${enabled ? '' : 'disabled'}><span class="av">${JAKOB}</span>Spørg Jakob · ${left} af ${max}</button>`;
/** Jakob kan kun bruges 3 gange pr. level, så man bliver spurgt først */
export const ASK = '?ask';
/** Andet spørgsmål til en leder i samme level. En dialog over hele spillet: man kan ikke fortryde. */
export function leaderAgain(who: Advisor, bonus: number, canBonus: boolean): string {
  const w = WEAKNESS[who.id as LeaderId], min = weaknessDuration(who.id as LeaderId, RULES.askLeader.weaknessFor) / 60_000;
  return `<div class="dialog"><div class="advice"><span class="av"><img src="${TEAM_PORTRAITS[who.id][0]}" alt=""></span>
      <span><b>${esc(who.name)}:</b> »${esc(w.says)}«</span></div>
    <p>Du har allerede spurgt ${esc(who.name)} i dette level. Giv ham en engangsbonus på ${kr(bonus)} (${RULES.askLeader.bonusShareOfSalary * 100} % af månedslønnen).
      Ellers: ${esc(w.what)} i ${min} minutter.</p>
    <button data-act="againBonus" ${canBonus ? '' : 'disabled title="Kun én bonus pr. leder pr. level"'}>GIV BONUS</button>
    <button data-act="againWeak">INGEN BONUS</button></div>`;
}
/** lederens svar på bonussen, i samme popup */
export function leaderThanks(who: Advisor): string {
  return `<div class="dialog"><div class="advice"><span class="av"><img src="${TEAM_PORTRAITS[who.id][0]}" alt=""></span>
      <span><b>${esc(who.name)}:</b> »${esc(WEAKNESS[who.id as LeaderId].thanks)}«</span></div>
    <button data-act="againClose" autofocus>LUK</button></div>`;
}
const advice = (text?: string, who?: Advisor) => text === ASK
  ? `<div class="advice"><span class="av">${JAKOB}</span><span>Vil du spørge Jakob? Det bruger en af dine livliner i dette level og koster lidt tillid hos Bilabonnement (${RULES.satisfaction.askJakob} % tilfredshed).
     <span class="btns"><button data-act="jakobYes">JA</button><button data-act="jakobNo">NEJ, GEM DEN</button></span></span></div>`
  : text ? `<div class="advice"><span class="av">${who ? (who.id in INVESTORS ? INVESTORS[who.id as 'jannick' | 'jaron'] : `<img src="${TEAM_PORTRAITS[who.id][0]}" alt="">`) : JAKOB}</span><span><b>${who ? esc(who.name) : 'Jakob'}:</b> ${fmt(text)}</span></div>` : '';

export type Advisor = { id: string; name: string };
/** knap til at spørge lederen for opgavens afdeling (vises kun, hvis han er ansat) */
const leaderBtn = (g: Game, dept: string, on: object) => {
  const l = g.advisors.leaderFor(dept);
  return l && g.advisors.canAsk(dept, on)
    ? `<button class="jakob" data-act="askLeader"><span class="av"><img src="${TEAM_PORTRAITS[l.id][0]}" alt=""></span>Spørg ${esc(l.name)}</button>` : '';
};

/** knap til et gratis hint fra Jannick eller Jaron, hvis han er investor og opgaven hører til hans fag */
const investorBtn = (g: Game, t: StatementTask | FixTask, on: object) => {
  const who = g.investorHints.investorFor(t);
  return who && g.investorHints.canHelp(on, t)
    ? `<button class="jakob" data-act="askInvestor"><span class="av">${INVESTORS[who]}</span>Spørg ${HINT_NAMES[who]} · hint</button>` : '';
};

export function header(g: Game, view: ScreenView): string {
  const unread = g.mails.unread.length;
  const path = { backlog: 'backlog', task: 'opgave', call: 'opkald', inbox: 'mail', mail: 'mail', result: 'log', team: 'hr', board: 'scrum', done: 'done', hack: 'firewall', invest: 'investor', crash: 'ai-kaos' }[view.kind];
  const h = g.hacker.pending;
  return `<div class="head"><span>C:\\BILABONNEMENT&gt; ${path}_</span><span>
    ${h && !h.open ? `<button class="link badtxt blink" data-act="hackOpen">⚠ HACK</button> ·` : ''}
    <button class="link dim" data-act="erd">ERD</button> ·
    <button class="link ${unread ? 'blink amber' : 'dim'}" data-act="inbox">✉ ${unread} ulæst${unread === 1 ? '' : 'e'}</button>
    ${g.score.streak > 1 ? `· <span class="amber" title="Rigtige svar i træk. Næste opgave betaler ekstra.">🔥 ${g.score.streak} +${Math.round(g.score.bonus * 100)} %</span>` : ''}
    <span class="dim">· TASKS ${g.tasks.completed} / ${g.tasks.completed + g.tasks.open}</span></span></div>`;
}

/** skærmen på skrivebordet: store knapper, så man kan læse dem uden at zoome */
export function home(g: Game): string {
  const h = g.hacker.pending, unread = g.mails.unread.length, wishes = g.mails.unread.filter(m => m.kind === 'request').length;
  const alarm = h && !h.open ? `<div class="alarm"><span><b class="blink">⚠ HACKERANGREB</b> · ${esc(h.task.title)}</span>
    <span class="nowrap">${timer(h.deadline)} <button class="danger" data-act="hackOpen">FORSVAR</button></span></div>` : '';
  return `${alarm}<div class="home">
    <button class="big" data-act="board">📋 SCRUM BOARD<small>SPRINT ${g.level.id} · ${g.tasks.completed} / ${g.tasks.completed + g.tasks.open} done · ${g.tasks.backlog.length} i TO DO${wishes ? ` · <span class="amber">${wishes} ${wishes === 1 ? 'ønske' : 'ønsker'} i indbakken</span>` : ''}</small></button>
    <button class="big ${unread ? 'blink-border' : ''}" data-act="inbox">✉ INDBAKKE<small>${unread ? `${unread} ulæste` : 'ingen nye mails'}</small></button>
    ${g.level.canHire ? `<button class="big" data-act="team">👥 ANSÆT / FYR<small>${g.staff.headcount + 1} i teamet${g.staff.outsourced ? ` + ${g.staff.outsourced} outsourcet` : ''}</small></button>` : ''}</div>`;
}

/** SCRUM-boardet: TO DO, IN PROGRESS og DONE. Alle tasks skal være løst, før sprinten er i mål. */
/** kort udgave af opgaven til kortet på boardet, så kortene kan kendes fra hinanden */
const brief = (q: string) => { const p = q.replace(/`/g, ''); return p.length > 110 ? `${p.slice(0, p.lastIndexOf(' ', 106))} …` : p; };

export function board(g: Game): string {
  const t = g.tasks, kind = (i: BacklogItem) => i.task instanceof FixTask ? (i.task.data.mode === 'write' ? 'skriv koden' : 'ret koden') : '3 svar';
  const cards = t.backlog.map(i => `<div class="tcard ${i.redo ? 'redo' : ''}"><span class="row"><b>${i.redo ? '🐞 ' : ''}${esc(i.task.title)}</b><span class="nowrap"><button data-act="take" data-id="${i.id}">TAG</button>${LEADERS.filter(l => g.staff.has(l.id) && !t.working.has(l.id)).map(l => ` <button class="lead" data-act="delegate" data-id="${i.id}" data-key="${l.id}" title="${esc(l.name)} arbejder i ${RULES.leaderWork.time / 60_000} min. Firmaet får hele betalingen.">→ ${esc(l.name.toUpperCase())}</button>`).join('')}</span></span>
    <span class="dim">${esc(i.task.topic.name.split(' ')[0])} · ${esc(i.task.difficulty.name)} · ${kind(i)} · <span class="amber nowrap">${kr(t.payOf(i))}</span></span>
    <span class="brief">${esc(brief(i.task instanceof FixTask ? i.task.data.question : i.task.question))}</span>
    ${i.request ? `<span class="amber">Ønske fra ${esc(i.from)}: ${esc(i.request)}</span>` : i.redo ? '<span class="amber">Gik galt – skal laves om</span>' : ''}</div>`).join('');
  const sqlCards = t.sqlBacklog.map(i => `<div class="tcard ${i.redo ? 'redo' : ''}"><span class="row"><b>${i.redo ? '🐞 ' : ''}${esc(i.task.featureTitle)}</b><span class="nowrap"><button data-act="takeSql" data-id="${i.id}">TAG</button></span></span>
    <span class="dim">Ny funktion · SQL · ${esc(i.task.difficulty.name)} · <span class="amber">${kr(i.pay)}</span></span>
    <span class="amber">${i.redo ? 'Gik galt – skal laves om' : `Ønske fra ${esc(i.from)}`}: ${esc(i.task.feature)}.</span><span class="dim">${fmt(i.task.useText)}</span></div>`).join('');
  const done = t.done.filter(d => d.correct).map(d => `<span>✓ ${esc(d.title)}</span>`).join('');
  const doneBtn = t.done.length ? ` <button data-act="doneLog">SE LØSTE OPGAVER (${t.done.length})</button>` : '';
  return `<div class="row"><h2>SCRUM BOARD · SPRINT ${g.level.id}</h2><button data-act="back">LUK ✕</button></div>
    <p class="amber">Afsluttede tasks: ${t.completed} af ${t.completed + t.open}</p>
    <div class="dim">TO DO (${t.backlog.length + t.sqlBacklog.length}) · højst ${RULES.sprint.maxOpen} åbne</div><div class="board">${cards + sqlCards || '<span class="dim">Tomt</span>'}</div>
    <div class="dim">IN PROGRESS</div><div class="done">${[t.active && `<span>${esc(t.active.item.task.title)} <small class="dim">(dig)</small></span>`, t.sqlWorking && `<span>${esc(t.sqlWorking.task.featureTitle)} <small class="dim">(dig)</small></span>`,
      ...[...t.working].map(([id, j]) => `<span>${esc(j.item.task.title)} <small class="amber">(${esc(LEADERS.find(l => l.id === id)!.name)} · <span data-deadline="${j.deadline}"></span>)</small></span>`)].filter(Boolean).join('') || '<span class="dim">–</span>'}</div>
    <div class="row"><span class="dim">DONE (${t.completed})</span>${doneBtn}</div><div class="done">${done || '<span class="dim">Ingen endnu</span>'}</div>`;
}

/** sprint review: tallene og Product Owners bonus */
export function review(g: Game): string {
  const r = g.sprintReview!;
  return `<div class="dialog wide"><h1>Sprint review · sprint ${g.level.id}</h1>
    <p>Alle tasks på boardet er løst: <b class="amber">${r.completed}</b>${r.redone ? `, heraf ${r.redone} der skulle laves om` : ' – alle i første forsøg'}.</p>
    <p>Product Owner giver en sprint-bonus på <b class="amber">${kr(r.bonus)}</b>${r.redone ? '' : ' (dobbelt, fordi intet gik galt)'}.</p>
    <p class="quote">Product Owner: »${esc(r.quotes[0].text)}«</p>
    <button data-act="retroOpen" autofocus>VIDERE TIL RETROSPECTIVE</button></div>`;
}

/** retrospective: hvad gik godt, hvad gik ikke så godt, og én forbedring til næste sprint */
export function retro(g: Game): string {
  const r = g.sprintReview!;
  const list = (xs: string[]) => xs.length ? `<ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="dim">Intet at bemærke.</p>';
  const team = r.quotes.slice(1).map(q => `<div class="advice"><span class="av"><img src="${TEAM_PORTRAITS[q.leader!][0]}" alt=""></span><span><b>${esc(q.who)}:</b> »${esc(q.text)}«</span></div>`).join('');
  return `<div class="dialog wide"><h1>Retrospective</h1>
    <div class="proscons"><div><h3>GIK GODT</h3>${list(r.good)}</div><div><h3 class="amber">GIK IKKE SÅ GODT</h3>${list(r.bad)}</div></div>
    ${team}
    <h3>Vælg én forbedring til næste sprint</h3>
    <div class="retro">${(Object.keys(IMPROVEMENTS) as Improvement[]).map(k => `<button data-act="retroPick" data-key="${k}">${IMPROVEMENTS[k].title}<small>${IMPROVEMENTS[k].text}</small></button>`).join('')}</div></div>`;
}

/** popup, når man ansætter en leder */
export function hired(g: Game, id: LeaderId): string {
  const p = people.leaders.find(l => l.id === id)!, w = WEAKNESS[id], s = RULES.strengths, lv = g.level.id;
  const dept = g.departments.find(d => d.id === p.departmentId)!.name;
  const own: Record<LeaderId, string> = {
    mads: 'Forkerte svar på database-opgaver koster ingenting – han fanger fejlen',
    rasmus: `Opkald og mails giver ${s.rasmusSatisfactionBoost * 100} % mere tilfredshed`,
    gustav: `+${s.gustavExtraSeconds} sek. til alle opgaver`,
    al: `Teamet shipper ${s.alLinesFactor} gange så mange kodelinjer`,
  };
  const pros = [own[id], `Opgaver i ${dept} betaler ${s.topicPayBoost * 100} % mere`,
    `Hans medarbejdere i afdelingen leverer ${RULES.output.leaderBoostsOwnDepartment * 100} % mere`,
    'Du kan spørge ham om afdelingens opgaver én gang pr. level',
    `Med alle fire ledere ansat leverer hele teamet ${RULES.output.fullTeamBoost * 100} % mere`];
  const cons = [`${w.what}, når svagheden slår til (højst én gang pr. level, eller hvis du spørger ham to gange)`,
    `Løn: ${kr(g.staff.leaderSalary(id, lv))}/md, og den stiger ${Math.round((RULES.salary.leaderGrowth - 1) * 100)} % pr. level`];
  return `<div class="dialog wide"><div class="hero"><img src="${BIG_PORTRAITS[id][0]}" alt="${esc(p.name)}">
    <div><h1>Tillykke! Du har ansat ${esc(p.name)}!</h1><p><b class="amber">${esc(p.name)}</b>${'age' in p ? `, ${p.age} år,` : ''} bliver leder af <b>${esc(dept)}</b>.</p>
    <p>${esc(p.looks)}</p><p class="quote">»${esc(p.hello)}«</p></div></div>
    <div class="proscons"><div><h3>FORDELE</h3><ul>${pros.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div><h3 class="amber">ULEMPER</h3><ul>${cons.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
    <button data-act="popupClose" autofocus>VELKOMMEN OMBORD</button></div>`;
}

/** »WALL STREET JOURNAL« → »Wall Street Journal«: så avisens navn kan læses, også med gotisk skrift */
const paperName = (p: string) => esc(p.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase()));

/** avisens forside: navn, overskrift, et stort foto og lidt brødtekst; bruges både i levelets intro og til nyheder undervejs */
export function frontPage(paper: string, headline: string, photo: string, year: number): string {
  const [[x, y], [rx, ry], [dx, dy]] = NEWSPAPER_PAGE(year), w = Math.hypot(rx - x, ry - y), h = Math.hypot(dx - x, dy - y);
  // siden drejes med avisens to kanter, for papiret ligger skråt og er en smule skævt
  const at = `left:${x / 6.5}%;top:${y / 8.7}%;width:${w / 6.5}%;height:${h / 8.7}%;transform:matrix(${[(rx - x) / w, (ry - y) / w, (dx - x) / h, (dy - y) / h].map(n => n.toFixed(4))},0,0)`;
  return `<img src="${NEWSPAPER(year)}" alt=""><div class="nppage" data-paper="${esc(paper)}" style="${at}"><div class="npname npfont">${paperName(paper)}</div>
    <div class="npbox head"><b id="np">${esc(headline)}</b></div>
    ${NEWS_PHOTOS[photo] ? `<img class="npphoto" src="${NEWS_PHOTOS[photo]}" alt="">` : ''}<div class="npcols"></div></div>`;
}

/** en avisside: overskrift, en kort historie og hvad det betyder for firmaet */
export function newsPopup(n: NewsItem, effect: string, gain: string, year: number): string {
  return `<div class="dialog newspaper" role="dialog" aria-labelledby="np">
    <div class="np" data-act="npOpen" role="button" tabindex="0" aria-label="Læs artiklen">${frontPage(n.paper, n.headline, n.id, year)}
      <span class="nphint">👆 KLIK PÅ AVISEN FOR AT LÆSE</span></div>
    <div class="nptext" data-paper="${esc(n.paper)}"><div class="masthead"><span class="npfont">${paperName(n.paper)}</span><span>${year}</span></div><h2 class="nphead">${esc(n.headline)}</h2>${n.story ? `<p class="story">${esc(n.story)}</p>` : ''}
    <p class="npeffect">${esc(effect)}</p>
    <button data-act="popupClose">TILBAGE TIL ARBEJDET</button></div><div class="npgain">${esc(gain)}</div></div>`;
}

/** popup, når en leders svaghed slår til */
export function weaknessPopup(who: LeaderId, minutes: number, why: string): string {
  const w = WEAKNESS[who];
  return `<div class="dialog wide"><div class="hero"><img src="${BIG_PORTRAITS[who][1]}" alt="">
    <div><h1 class="amber">${esc(w.title)}</h1><p class="quote">»${esc(w.says)}«</p>
    <p>${why ? `${esc(why)} ` : ''}${esc(w.what)} i ${minutes} ${minutes === 1 ? 'minut' : 'minutter'}.</p></div></div>
    <button data-act="popupClose" autofocus>ØV</button></div>`;
}

export function task(g: Game, jakobText?: string, who?: Advisor, fixText = ''): string {
  const a = g.tasks.active!, it = a.item, t = it.task;
  const help = `${jakobBtn(g.jakob.canHelp(it), g.jakob.left, g.jakob.max)}${leaderBtn(g, t.topic.departmentId, it)}${investorBtn(g, t, it)}`;
  if (t instanceof FixTask) {
    const d = t.data;
    return `<div class="row"><span class="dim">${esc(t.topic.name)} · ${esc(t.difficulty.name)} · betaling ${kr(g.tasks.payOf(it))}</span>${timer(a.deadline)}</div>${bar(a.deadline, a.duration)}
      <h2>${esc(t.title)}</h2><p>${fmt(t.question)}</p><div class="dim">${d.mode === 'write' ? 'SKRIV DEN MANGLENDE LINJE' : 'RET DEN MARKEREDE LINJE'}</div>
      ${fixBlock(d.file, d.lang, d.startLine, d.before, fixText, d.after)}
      <div class="btns"><button data-act="answerFix">${d.mode === 'write' ? 'GEM KODEN' : 'GEM RETTELSEN'}</button>${help}</div>${advice(jakobText, who)}`;
  }
  return `<div class="row"><span class="dim">${esc(t.topic.name)} · ${esc(t.difficulty.name)} · betaling ${kr(g.tasks.payOf(it))}</span>${timer(a.deadline)}</div>${bar(a.deadline, a.duration)}
    <h2>${esc(t.title)}</h2><p>${fmt(t.question)}</p>
    <div class="dim">VÆLG DET RIGTIGE SVAR</div>${choiceButtons(t, it.choices!, 'answerChoice')}
    <div class="btns">${help}</div>${advice(jakobText, who)}${codeHtml(t)}`;
}

export function inbox(g: Game): string {
  if (!g.mails.mails.length) return `<p class="dim">Ingen mails endnu.</p><button data-act="back">TILBAGE</button>`;
  const rows = g.mails.mails.map(m => `<tr class="${m.answered ? 'dim' : ''}"><td>${m.answered ? '✓' : '<span class="amber">●</span>'}</td>
    <td>${esc(m.from)}</td><td>${m.kind === 'request' ? `<span class="amber">ØNSKE</span> ${esc(m.title)}` : m.kind === 'investor' ? '<span class="amber">TILBUD</span> Investering' : esc(m.task.title)}</td><td><button data-act="mail" data-id="${m.id}">${m.answered ? 'SE' : 'ÅBN'}</button></td></tr>`).join('');
  return `<table class="backlog"><tbody>${rows}</tbody></table><button data-act="back">TILBAGE</button>`;
}

/** Jannick og Jaron: personlighed og tilbud */
const INVESTOR_TEXT = {
  jannick: { role: 'Investor og programmør',
    text: 'Hej, det er Jannick. Jeg har kigget lidt i jeres kode … undskyld, jeg kunne ikke lade være. Den er virkelig flot skrevet! Jeg er nok mere nørd end forretningsmand, men jeg vil gerne hjælpe jer videre. Hvis I har brug for lidt luft i økonomien, skyder jeg gerne penge i firmaet. Og sidder I fast i Java-koden, kan jeg give et lille hint. Sig endelig bare nej, hvis I hellere vil klare jer selv.' },
  jaron: { role: 'Investor og AI-entusiast',
    text: 'Jaron her! Jeg har fulgt jer, og det her er SÅ spændende! AI er vejen frem, og jeg satser stort på det: jeg investerer i flere og flere virksomheder, især AI. Elon har ret, vi skal tænke stort! Jeg ved en del om systemudvikling, og mit råd er klart: ansæt aL! Han var med til at tænde Claus, og han er jeres AI-mester. Med ham og min kapital tager I hele markedet. Og skal I bruge et hint til systemudvikling eller forretning, så spørg mig! Tænk stort, tænk AI!' },
} as const;

function investorMail(g: Game, m: Extract<Mail, { kind: 'investor' }>): string {
  const p = INVESTOR_TEXT[m.investor], pct = Math.round(m.share * 100);
  return `<div class="dim">Fra: ${esc(m.from)} · ${p.role}</div>
    <div class="advice"><span class="av inv">${INVESTORS[m.investor]}</span><span>»${esc(p.text)}«</span></div>
    <p>Tilbud: <b class="amber">${kr(m.amount)}</b> i egen kapital. Til gengæld får ${esc(m.from)} <b class="amber">${pct} %</b> af overskuddet hver måned resten af spillet.</p>
    ${m.answered ? `<p class="dim">${m.accepted ? 'Tilbuddet er taget imod.' : 'Afvist.'}</p><button data-act="inbox">TILBAGE</button>`
      : `<div class="btns"><button data-act="investorAccept" data-id="${m.id}">TAG IMOD TILBUDDET</button>
         <button class="danger" data-act="investorDecline" data-id="${m.id}">NEJ TAK</button><button data-act="inbox">SENERE</button></div>`}`;
}

/** indledningen på et spørgsmål pr. mail: passer til afsenderen og emnet */
function questionIntro(from: string, topic: string): string {
  if (from === 'SKAT') return 'Kære Bilabonnement. Skattestyrelsen har et spørgsmål til jeres regnskab og moms:';
  if (from === 'Datatilsynet') return 'Kære Bilabonnement. Datatilsynet har et spørgsmål om, hvordan I behandler persondata:';
  if (from.startsWith('Bilabonnement (bug')) return 'Gustav har lavet en ændring, og nu er der en fejl. Hjælp os med at forstå den:';
  const name = from.split(',')[0];
  return {
    sql: `Hej, det er ${name}. Jeg skal bruge nogle tal fra databasen.`,
    prog: `Hej, det er ${name}. Jeg prøver at forstå, hvordan koden i vores system virker.`,
    web: `Hej, det er ${name}. Jeg har et spørgsmål om vores hjemmeside.`,
    su: `Hej, det er ${name}. Inden næste sprint vil jeg gerne være sikker på én ting.`,
    ito: `Hej, det er ${name}. Jeg forbereder et møde og har brug for din viden.`,
  }[topic] ?? `Hej, det er ${name}. Jeg har et spørgsmål.`;
}

export function mail(g: Game, m: Mail, jakobText?: string, who?: Advisor): string {
  if (m.kind === 'investor') return investorMail(g, m);
  if (m.kind === 'request') return `<div class="dim">Fra: ${esc(m.from)} · Ønske: ${esc(m.title)}</div>
    ${m.leader ? `<div class="advice"><span class="av"><img src="${TEAM_PORTRAITS[m.leader][0]}" alt=""></span><span>»${esc(m.text)}«</span></div>` : `<p>»${esc(m.text)}«</p>`}
    ${m.sql ? `<p class="dim">${fmt(m.sql.useText)} Du kan tjekke ERD, når du løser den.</p>` : ''}
    <p class="dim">Tilføjer du ønsket, kommer der ${m.sql ? 'en ny funktion, du skal skrive SQL til,' : 'en ny task'} i TO DO, som skal løses, før sprinten er i mål.</p>
    ${m.answered ? `<p class="dim">${m.accepted ? 'Lagt på boardet.' : 'Afvist.'}</p><button data-act="inbox">TILBAGE</button>`
      : `<div class="btns"><button data-act="requestAccept" data-id="${m.id}" ${g.tasks.full ? 'disabled' : ''}>TILFØJ TIL BOARDET</button>
         <button class="danger" data-act="requestReject" data-id="${m.id}">AFVIS</button><button data-act="inbox">SENERE</button></div>
         ${g.tasks.full ? `<p class="amber">Boardet er fuldt (${RULES.sprint.maxOpen} åbne tasks). Løs nogle først, eller afvis ønsket.</p>` : ''}`}`;
  const t = m.task;
  return `<div class="caller">${PORTRAITS[m.from] ? `<img src="${PORTRAITS[m.from]}" alt="">` : ''}<span class="dim">Fra: ${esc(m.from)} · Emne: ${esc(t.title)}</span></div>
    <p>${esc(questionIntro(m.from, t.topic.id))} ${fmt(t.question)}</p>${m.answered ? answerHtml({ right: t.claim(0) }, false) : '<div class="dim">VÆLG DET RIGTIGE SVAR</div>' + choiceButtons(t, m.choices, 'mailAnswer', m.id)}
    ${m.answered ? `<p>${fmt(t.explanation(0))}</p><button data-act="inbox">TILBAGE</button>` :
      `<div class="btns">${jakobBtn(g.jakob.canHelp(m), g.jakob.left, g.jakob.max)}
       ${leaderBtn(g, t.topic.departmentId, m)}${investorBtn(g, t, m)}<button data-act="inbox">SENERE</button></div>${advice(jakobText, who)}`}${codeHtml(t)}`;
}

const table = (r?: ResultTable) => !r || !r.columns.length ? '' :
  `<table class="res"><tr>${r.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${r.values.slice(0, 6).map(v =>
    `<tr>${v.map(x => `<td>${esc(x ?? 'NULL')}</td>`).join('')}</tr>`).join('')}</table>${r.values.length > 6 ? `<div class="dim">… ${r.values.length} rækker</div>` : ''}`;

export function call(g: Game, sql: string, hint: boolean, jakobText?: string, who?: Advisor): string {
  const c = g.calls.active!, t = c.task, r: GradeResult | undefined = c.lastResult;
  return `<div class="row"><span class="dim">${c.board ? '🛠 Ny funktion' : '☎'} ${esc(c.from)} · ${esc(t.difficulty.name)} · betaling ${kr(c.pay)}</span>${timer(c.deadline!)}</div>${bar(c.deadline!, c.duration!)}
    <p>${c.board ? `Ny funktion: ${esc(t.feature)}. Skriv SQL, der finder det i databasen.` : `»${esc(c.text ?? t.prompt)}«`}</p>
    <p class="dim">${fmt(t.useText)} Du kan tjekke ERD.</p>
    <label class="dim" for="sql">Din SQL:</label>
    <textarea id="sql" spellcheck="false" rows="4">${esc(sql)}</textarea>
    <div class="btns"><button data-act="run">KØR</button><button data-act="erd">ERD</button>
    ${jakobBtn(g.jakob.canHelp(c), g.jakob.left, g.jakob.max)}${leaderBtn(g, 'database', c)}<button class="danger" data-act="hangup">${c.board ? 'AFBRYD' : 'LÆG PÅ'}</button></div>
    ${advice(jakobText, who)}${r && !r.correct ? `<p class="amber">${esc(r.message)}</p>${table(r.mine)}` : ''}`;
}

/** spillerens svar over for facit, så man lærer noget, også når det gik galt */
const answerHtml = (a: AnswerLog, correct: boolean) => {
  const show = (x: string) => a.code ? `<code>${esc(x)}</code>` : fmt(x), same = a.right === a.yours;
  return `${a.question ? `<p class="dim">${fmt(a.question)}</p>` : ''}<div class="answers">
    ${a.yours && !same ? `<div class="${correct ? 'good' : 'bad'}"><b>${correct ? '✓' : '✗'} DIT SVAR</b>${show(a.yours)}</div>` : ''}
    ${a.right ? `<div class="good"><b>✓ ${same ? 'DIT SVAR' : correct ? 'FACIT' : 'RIGTIGT SVAR'}</b>${show(a.right)}</div>` : ''}</div>`;
};

export function result(v: Extract<ScreenView, { kind: 'result' }>): string {
  return `<h2 class="${v.correct ? '' : 'amber'}">${esc(v.title)}${v.amount ? ` <span class="${v.amount > 0 ? '' : 'amber'}">${v.amount > 0 ? '+' : ''}${kr(v.amount)}</span>` : ''}</h2>
    ${v.streak ? `<p class="amber">${esc(v.streak)}</p>` : ''}${v.answer ? answerHtml(v.answer, v.correct) : ''}
    <p>${fmt(v.text)}</p><button data-act="back" autofocus>VIDERE</button>`;
}

/** HR: ansæt og fyr. En leder pr. afdeling, så mange medarbejdere og outsourcede teams man vil. */
export function team(g: Game): string {
  const st = g.staff, lv = g.level.id;
  const leader = kr(salaryFor('leader', lv)), emp = kr(salaryFor('employee', lv)), out = kr(salaryFor('outsourced', lv));
  const rows = LEADERS.map(l => {
    const dept = g.departments.find(d => d.id === l.departmentId)?.name ?? l.departmentId, n = st.employeesIn(l.departmentId);
    return `<tr><td>${esc(dept)}</td>
      <td>${st.has(l.id) ? `<div>${esc(l.name)} <small>${kr(st.leaderSalary(l.id, lv))}/md</small></div>
          <div class="nowrap"><button data-act="bonus" data-key="${l.id}" ${g.advisors.canBonus(l.id) ? '' : 'disabled'} title="Engangsbonus på ${RULES.askLeader.bonusShareOfSalary * 100} % af lønnen (${kr(g.advisors.bonusFor(l.id))}). Giver ét ekstra spørgsmål uden svaghed i dette level.">BONUS</button>
          <button class="danger" data-act="fireLeader" data-key="${l.id}">FYR</button></div>`
        : g.hiring.canHireLeader(l.id) ? `<button data-act="hireLeader" data-key="${l.id}">ANSÆT ${esc(l.name.toUpperCase())}</button>`
        : g.hiring.open && !g.hiring.leaderRoom && lv >= (RULES.leaderFromLevel[l.id] ?? 0) ? `<span class="dim">Du kan højst have ${g.hiring.leaderCap} leder${g.hiring.leaderCap === 1 ? '' : 'e'} i level ${lv}.</span>`
        : `<span class="dim">${l.id === 'al' ? 'aL kommer først i 1991 (level 3), når AI er opfundet.' : 'Utilgængelig, arbejder som gangster rapper pt.'}</span>`}</td>
      <td class="num">${n}${n ? `<div><small class="dim">${esc(st.employeeNames(l.departmentId).join(', '))}</small></div>` : ''}</td><td class="nowrap"><button data-act="hireEmp" data-key="${l.departmentId}">+</button> <button data-act="fireEmp" data-key="${l.departmentId}" ${n ? '' : 'disabled'}>−</button></td></tr>`;
  }).join('');
  const cto = g.hiring.ctoAvailable ? `<tr><td>Ledelse</td><td>${st.cto ? `Jakob, CTO <button class="danger" data-act="fireCto">FYR</button>`
    : `<button class="jakob" data-act="hireCto">ANSÆT JAKOB SOM CTO</button>`}</td><td></td><td class="dim">${kr(RULES.cto.salaryPerMonth)}/md</td></tr>` : '';
  const boosts = [st.fullTeam && `Hele teamet: +${RULES.output.fullTeamBoost * 100} % indtjening, færre svagheder`,
    st.cto && `Jakob som CTO: +${RULES.cto.teamBoost * 100} % til hele teamet`].filter(Boolean);
  return `<h2 class="titlebar">Team og løn <button data-act="back" title="Luk">LUK ✕</button></h2>
    <p class="dim">Leder ${leader}/md · medarbejder ${emp}/md · outsourcing (Indien) ${out}/md. Løn udbetales hver måned (${(g.level.monthMs ?? 60_000) / 60_000} min).
    En leder kan spørges om sin afdelings opgaver én gang pr. level.</p>
    <table class="backlog"><thead><tr><th>Afdeling</th><th>Leder</th><th class="num">Medarb.</th><th></th></tr></thead><tbody>${rows}
    <tr><td>Outsourcing</td><td class="dim">Billig, svingende kvalitet</td><td class="num">${st.outsourced}</td>
      <td class="nowrap"><button data-act="hireOut">+</button> <button data-act="fireOut" ${st.outsourced ? '' : 'disabled'}>−</button></td></tr>${cto}</tbody></table>
    <p>Løn <span class="amber">${kr(g.payroll.salaries)}</span> + drift <span class="amber">${kr(g.payroll.overhead)}</span> = <span class="amber">${kr(g.payroll.monthly)}/md</span> · Teamet fakturerede sidste måned: ${kr(g.team.lastMonth.earned)}</p>
    <p class="dim">Bilabonnement har kun arbejde til ca. ${kr(RULES.output.demand[g.level.id - 1])} om måneden. Mere kapacitet end det sidder på bænken, så ansæt ikke flere, end der er arbejde til. Rekruttering koster en månedsløn.</p>
    ${boosts.map(b => `<p class="amber">★ ${esc(String(b))}</p>`).join('')}`;
}

/** svarmuligheder som store knapper i blandet rækkefølge; data-val er indekset i task.options */
const choices = (t: ChoiceTask, order: number[], act: string) =>
  `<div class="choices">${order.map((i, n) => `<button class="opt" data-act="${act}" data-val="${i}"><b>${'ABC'[n]}</b> ${fmt(t.options[i])}</button>`).join('')}</div>`;

export function hack(g: Game, jakobText?: string, who?: Advisor): string {
  const a = g.hacker.pending!, t = a.task;
  return `<img class="scene" src="${HACKER_SCENE}" alt=""><div class="row"><span class="badtxt blink">⚠ HACKERANGREB · stoppes det: ${kr(g.hacker.pay)}</span>${timer(a.deadline)}</div>${bar(a.deadline, a.duration)}
    <h2>${esc(t.title)}</h2><p class="badtxt">${esc(t.data.attack ?? '')}</p>
    <p>Hvilken rettelse lukker hullet? <span class="dim">Lykkes angrebet, koster det ${kr(g.hacker.cost)}.</span></p>
    ${choices(t, a.order, 'hackAnswer')}
    <div class="btns">${jakobBtn(g.jakob.canHelp(a), g.jakob.left, g.jakob.max)}${leaderBtn(g, 'backend', a)}</div>${advice(jakobText, who)}
    ${t.data.code ? `<div class="dim">KODEN:</div>${codeBlock(...t.data.code)}` : ''}`;
}

/** dialog: Jaron og Jannick tilbyder at redde firmaet */
export function investorOffer(g: Game): string {
  const o = g.investors.offer!;
  return `<div class="dialog"><h1>💼 ${InvestorSystem.NAMES}</h1>
    <p>»Vi kan se, at egen kapital er i minus. Vi vil gerne investere <b class="amber">${kr(o.amount)}</b> i jer – men først skal I vise os, at I har styr på jeres data.«</p>
    <p class="dim">Løs deres SQL-opgave inden ${Math.round(levelTime(RULES.investors.solveWithin, g.level) / 60_000 * 10) / 10} min., så får du pengene. De kommer kun én gang pr. level.</p>
    <button data-act="investAccept" autofocus>VIS OPGAVEN</button> <button data-act="investDecline">NEJ TAK</button></div>`;
}

const sqlEditor = (sql: string, run: string, extra: string) => `<label class="dim" for="sql">Din SQL:</label>
    <textarea id="sql" spellcheck="false" rows="4">${esc(sql)}</textarea>
    <div class="btns"><button data-act="${run}">KØR</button><button data-act="erd">ERD</button>${extra}</div>`;
const sqlFeedback = (r?: GradeResult) => r && !r.correct ? `<p class="amber">${esc(r.message)}</p>${table(r.mine)}` : '';

export function invest(g: Game, sql: string, hint: boolean): string {
  const o = g.investors.offer!, t = o.task;
  return `<div class="row"><span class="dim">💼 ${InvestorSystem.NAMES} · investering ${kr(o.amount)}</span>${timer(o.deadline!)}</div>${bar(o.deadline!, o.duration!)}
    <p>»${esc(t.prompt)}«</p>
    ${hint ? `<p class="dim">Hint: tabeller <code>${esc(t.tables.join(', '))}</code>${t.data.columns ? ` · kolonner <code>${esc(t.data.columns)}</code>` : ''}</p>` : ''}
    ${sqlEditor(sql, 'run', `<button data-act="hint" ${hint ? 'disabled' : ''}>HINT</button><button class="danger" data-act="investGiveUp">GIV OP</button>`)}
    ${sqlFeedback(o.lastResult)}`;
}

export function crashIntro(g: Game): string {
  return `<div class="dialog"><h1 class="badtxt">🤖 Marts 2000: AI-krakket</h1>
    <p>AI-agenterne har overtaget for meget af arbejdet. De skriver kode til hinanden, sletter data og digter tallene i rapporterne. Ingen ved længere, hvordan systemet virker – og aktien styrtdykker.</p>
    <p>Bilabonnement overlever kun, hvis et menneske, der forstår koden, rydder op.</p>
    <p>Du skal igennem <b class="amber">4 trin</b> på <b class="amber">${g.crash!.duration / 60_000} minutter</b>: ER-model, normalisering, SQL og Spring/Thymeleaf.
    Klar mindst <b class="amber">${RULES.crash.needCorrect}</b>. Hver fejl koster penge og sender aktien ned.</p>
    <p class="dim">Telefonen er stille, og Jakob er på ferie. Her er du alene.</p>
    <button data-act="crashGo" autofocus>START KRAKKET</button></div>`;
}

export function crash(g: Game, sql: string): string {
  const c = g.crash!, s = c.current, f = c.feedback;
  const head = `<div class="row"><span class="badtxt">🤖 AI-KRAKKET · trin ${Math.min(c.step + 1, c.steps.length)} af ${c.steps.length}</span>${timer(c.deadline)}</div>${bar(c.deadline, c.duration)}
    <div class="row"><span>BILA-aktien: <b class="${c.price < RULES.crash.startPrice ? 'badtxt' : 'amber'}">${c.price} $</b></span>
    <span>Tid tilbage ${timer(c.deadline)}</span><span class="dim">Klaret ${c.correctCount} · skal bruge ${RULES.crash.needCorrect} af ${c.steps.length}</span></div>`;
  if (f) return `${head}<h2 class="${f.correct ? '' : 'amber'}">${f.correct ? 'Rigtigt!' : 'Forkert'}${f.amount ? ` <span class="amber">${kr(f.amount)}</span>` : ''}</h2>
    <p>${fmt(f.text)}</p><button data-act="crashNext" autofocus>${c.step + 1 >= c.steps.length ? 'SE RESULTATET' : 'NÆSTE TRIN'}</button>`;
  if (!s) return head;
  if (s.task instanceof ChoiceTask) {
    const t = s.task;
    return `${head}<h2>${esc(t.title)}</h2><p>${fmt(t.data.question ?? '')}</p>${t.data.table ? sqlBlock(t.data.table) : ''}
      ${choices(t, s.order, 'crashAnswer')}<div class="btns"><button class="danger" data-act="crashSkip">SPRING OVER</button></div>
      ${t.data.code ? `<div class="dim">KODEN:</div>${codeBlock(...t.data.code)}` : ''}`;
  }
  const t = s.task as SqlTask;
  return `${head}<h2>Wall Street vil have tal</h2><p>»${esc(t.prompt)}«</p>
    <p class="dim">Forsøg tilbage: ${RULES.crash.sqlAttempts - s.attempts} · kolonner <code>${esc(t.data.columns ?? '')}</code></p>
    ${sqlEditor(sql, 'run', '<button class="danger" data-act="crashSkip">SPRING OVER</button>')}${sqlFeedback(s.lastResult)}`;
}

/** kaffepausen: spillet står stille; her kan man også gemme og gå til menuen */
/** indstillinger: lyd og størrelsen på kortene i siderne */
export function settings(snd: { muted: boolean; bgMuted: boolean; volume: number; musicOff: boolean; musicVolume: number }, scale: number): string {
  const opt = (act: string, val: string, label: string, on: boolean) => `<button data-act="${act}" data-val="${val}" class="${on ? 'ok' : ''}" aria-pressed="${on}">${label}</button>`;
  const slider = (cls: string, v: number, label: string) => `<label class="volrow big">${label} <input class="${cls}" type="range" min="0" max="100" step="5" value="${Math.round(v * 100)}" aria-label="${label}"></label>`;
  return `<div class="dialog settings" role="dialog" aria-labelledby="st"><h1 id="st">⚙ Indstillinger</h1>
    <h2>Lyd</h2>
    ${slider('vol', snd.volume, 'Lydstyrke')}
    <p>${opt('setSound', snd.muted ? 'on' : 'off', snd.muted ? '🔇 Alle lyde er slået fra · slå til' : '🔊 Slå alle lyde fra', snd.muted)}</p>
    <p>${opt('setBg', snd.bgMuted ? 'on' : 'off', snd.bgMuted ? '🔇 Baggrundsstøj er slået fra · slå til' : '🔊 Slå baggrundsstøj fra', snd.bgMuted)}</p>
    <h2>Musik</h2>
    ${slider('mvol', snd.musicVolume, 'Musikkens styrke')}
    <p>${opt('setMusic', snd.musicOff ? 'on' : 'off', snd.musicOff ? '🔇 Musikken er slået fra · slå til' : '🎵 Slå musikken fra', snd.musicOff)}</p>
    <h2>Opløsning</h2><p class="dim">Størrelsen på kortene i siderne af skærmen.</p>
    <p>${UI_SCALES.map(v => opt('setScale', String(v), `${Math.round(v * 100)} %`, v === scale)).join(' ')}</p>
    <p><button data-act="settingsClose" autofocus>TILBAGE TIL SPILLET</button></p></div>`;
}

export function coffee(canSave: boolean, saved?: string): string {
  return `<div class="dialog"><h1>☕ Kaffepause</h1><p>Spillet står stille. Ingen opkald, ingen mails, ingen løn.</p>
    ${canSave ? `<p class="dim">Når du gemmer, kan du senere fortsætte præcis herfra.</p>
    <button data-act="save">💾 GEM SPIL</button> <button data-act="saveNew">💾 GEM SOM NYT</button> <button data-act="quit">HOVEDMENU</button>
    ${saved ? `<p class="amber">${esc(saved)}</p>` : ''}` : ''}
    <p><button data-act="coffeeEnd" autofocus>TILBAGE TIL ARBEJDET</button></p></div>`;
}

/** de opgaver, man har lavet i levelet, med spørgsmål, svar og forklaring */
export function doneLog(g: Game): string {
  const rows = [...g.tasks.done].reverse().map(d => `<div class="donecard ${d.correct ? '' : 'wrong'}">
    <b>${d.correct ? '✓' : '✗'} ${esc(d.title)}</b> <span class="dim">· ${esc(d.topic)}</span>
    <p>${fmt(d.question)}</p>${d.claim ? `<p class="dim">Påstand: ${fmt(d.claim)}</p>` : ''}
    <p>Dit svar: <span class="${d.correct ? '' : 'amber'}">${fmt(d.yours)}</span>${d.correct ? '' : `<br>Rigtigt svar: ${fmt(d.right)}`}</p>
    <p class="dim">${fmt(d.explanation)}</p></div>`).join('');
  return `<div class="row"><h2>Løste opgaver</h2><button data-act="board">TILBAGE</button></div>${rows || '<p class="dim">Ingen endnu.</p>'}`;
}

export function crisisPopup(): string {
  return `<div class="dialog"><h1 class="badtxt blink">🚨 KRISE!</h1>
    <p>Tilfredsheden hos Bilabonnement er under ${RULES.satisfaction.crisisBelow} %. Ledelsen er rasende og ringer til din chef.</p>
    <p class="amber">Rammer den 0 %, bliver du fyret.</p>
    <button data-act="popupClose" autofocus>JEG FIKSER DET</button></div>`;
}
