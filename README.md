# Back To the Code

Retro eksamenstræningsspil i en alternativ fortid, hvor AI blev opfundet i 1991 (Claus på DTU). Du er softwareudvikler og bygger Bilabonnements interne it-system fra 1984 (garagen) til 2000 (CEO-kontoret i New York), hvor AI'en har overtaget for meget af arbejdet og laver kludder i det hele: AI-krakket. AI-mesteren aL kan først ansættes fra level 3 (1991), hvor AI bliver opfundet.

## Kom i gang

```bash
npm install
npm run dev      # spil i browseren på http://localhost:5173
npm test         # kør alle tests
npm run build    # bygger hele spillet til én fil: dist/index.html
```

Spillet starter på startskærmen. Træning (start direkte i et level eller i AI-krakket) kræver password: `gruppe4`. Under `npm run dev` kan man også tilføje `?level=3` eller `#crash` til adressen.

## Struktur

```
src/
├─ config/rules.ts       alle tal i spillet: betaling, tilfredshed, intervaller, Jakob
├─ core/
│  ├─ Game.ts            controller for ét level: opretter systemerne, afgør vundet/tabt; firma og team følger med til næste level
│  ├─ GameClock.ts       spillets ur (kan spoles frem i tests og sættes på pause)
│  ├─ EventBus.ts        observer: systemer udsender events, UI'et lytter
│  └─ GameContext.ts     det, alle systemer deler (dependency injection)
├─ model/                rene klasser og typer, ingen HTML
│  ├─ Company.ts         kasse, tilfredshed hos Bilabonnement, shippede kodelinjer
│  ├─ Staff.ts           hvem der er ansat: ledere, medarbejdere pr. afdeling, outsourcing, CTO
│  ├─ Bonuses.ts         ledernes styrker regnet ud fra hvem der er ansat
│  ├─ types.ts           Department, Topic, Difficulty, LevelConfig
│  └─ tasks/             Task (abstrakt) → StatementTask, SqlTask, ChoiceTask (multiple choice)
├─ systems/              én klasse pr. mekanik
│  ├─ TaskPicker.ts      vælger opgaver efter levelets sværhedsgrad uden gentagelser
│  ├─ TaskSystem.ts      SCRUM-boardet: sprint planning, højst 10 åbne tasks; en task, der går galt, skal laves om
│  ├─ CallSystem.ts      telefonen ringer hvert 2. minut med en SQL-opgave (Product Owner ringer kun sjældent, når noget haster; ellers kommer hendes SQL-ønsker som mails og lægges på boardet som »funktioner«)
│  ├─ MailSystem.ts      mails midt mellem opkaldene; ubesvarede mails koster
│  ├─ JakobSystem.ts     livlinen, og Jakob som CTO i level 5 (stress efter 3 i træk)
│  ├─ HiringSystem.ts    ansæt og fyr ledere (loft pr. level: 1, 2, 3, alle), medarbejdere, outsourcing og CTO
│  ├─ PayrollSystem.ts   løn hver måned (Easy 4 min · Medium 3 min · Hard 2 min); konkurs efter to lønningsdage i minus
│  ├─ TeamSystem.ts      teamets indtjening og kodelinjer + ledernes svagheder som events
│  ├─ SprintSystem.ts    sprint review og retrospective, når alle tasks på boardet er løst (levelets mål)
│  ├─ RequestSystem.ts   ønsker om nye tasks som mails fra Product Owner og ansatte ledere; at afvise koster dyrt
│  ├─ LeaderAdviceSystem.ts  spørg en leder om hans afdelings opgaver (1 gang pr. level), engangsbonus
│  ├─ HackerSystem.ts    3 hackerangreb pr. level: luk sikkerhedshullet, ellers koster det dyrt
│  ├─ NewsSystem.ts      2 avisartikler pr. level: boost til indtjening, kasse eller tilfredshed
│  ├─ InvestorSystem.ts  Jaron og Jannick redder firmaet én gang pr. level, når kassen er i minus
│  ├─ CrashSystem.ts     AI-krakket: slut-boss i level 5 med 4 trin (ER, normalisering, SQL, Spring/Thymeleaf)
│  └─ advice.ts          det, Jakob og lederne svarer
├─ repository/           TaskRepository (interface) → JsonTaskRepository
├─ storage/SaveStore.ts  gemte spil (interface) → LocalSaveStore i browserens localStorage. Et level gemmes som seed + spillerens klik med tid, så det kan spilles frem til præcis, hvor man gemte
├─ sql/SqlRunner.ts      kører spillerens SQL mod Bilabonnements database (sql.js), sammenligner med facit og læser skemaet til ERD'et
├─ ui/menu.ts            startskærmen: nyt spil (Easy/Medium/Hard), indlæs, hjælp og træning
├─ ui/                   GameView (tegner og sender klik videre), screens.ts, erd.ts (ERD i terminal-stil), code.ts (kodeeksempler med IntelliJ-farver), art.ts, game.css
├─ data/                 spørgsmålsbanken som normaliserede JSON-"tabeller" + schema.sql og seed.sql
├─ assets/               baggrunde og portrætter
└─ main.ts               starter spillet
tests/                   Vitest: regler, dataintegritet og SQL-motor
```

## Økonomi (config/rules.ts)
- **Indtægt:** Bilabonnement betaler en faktura pr. leveret opgave (ca. 1.000 kr i timen). Opkald giver 1,5 ×, sprint review giver bonus.
- **Udgifter pr. måned (Easy 4 · Medium 3 · Hard 2 min):** løn + drift (`RULES.overhead`, stiger fra garage til New York). Ansættelse koster en månedsløn i rekruttering.
- **Team:** hver ansat fakturerer gange sin egen løn (1,2–1,25 ×, outsourcing 1,9 × men svigter 35 %), men højst `RULES.output.demand`: Bilabonnement har kun arbejde til et vist team, så overansættelse giver underskud.
- **Konkurs:** to lønningsdage i minus i træk. Jaron og Jannick kigger forbi først, og konkursen venter, mens tilbuddet er åbent.
- Kassen i HUD'en tæller op/ned og lyser grønt/rødt (`GameView.countCash`).

## Investorer (`systems/ShareholderSystem.ts`)
Jannick (level 2: 150.000 kr for 10 %) og Jaron (level 3: 600.000 kr for 25 %) sender et tilbud på mail, som kan afvises. Andelen tages af hver måneds overskud ved lønningsdag (`Company.closeMonth`, `PayrollSystem.lastDividend`). En indbetaling tæller ikke som overskud (`Company.inject`). Har man en investor, får man et gratis hint (én gang pr. opgave): Jannick til Java-opgaver og Java-rettelser, Jaron til systemudvikling og it og forretning (`systems/InvestorHintSystem.ts`, tekster i `data/investorHints.json`, pr. titel og pr. rettelse). Hintet må aldrig give svaret. Jaron og Jannick tegnes som midlertidige SVG'er i `src/assets`.

## Roller (`model/Role.ts`)
Valgt efter sværhedsgraden: Programmøren, Projektlederen, Designeren. En rolle vægter emnerne i `TaskPicker`, ændrer andelen af »ret koden« og giver en fordel og en ulempe (`Bonuses.effects`). Rollen gemmes i `SaveGame.role`.

## Ledere tager tasks
`TaskSystem.delegate(id, leader)`: lederen arbejder 2 min. (90 % held i egen afdeling, 60 % ellers, aldrig under svaghed). Lykkes det, får firmaet hele betalingen. Går det galt, kommer en 🐞-task tilbage.

## Rigtige i træk, facit og karakter (`model/Score.ts`)
- Fra det andet rigtige svar i træk betaler næste opgave +10 % pr. svar, højst +50 % (`RULES.streak`). Et forkert svar eller en udløbet tid bryder rækken.
- Resultatskærmen viser spillerens svar over for facit (`AnswerLog` i `GameContext`) og forklaringen.
- Når et level er slut, giver censor en karakter på 7-trinsskalaen (`RULES.grades`) og de tre emner, der gik galt flest gange. Karakteren ændrer ikke på, om man går videre.
- Telefonen venter (`Call.onHold`), mens man løser en opgave, og ringer `RULES.calls.hold` længere bagefter.
- A/B/C eller 1/2/3 på tastaturet vælger et svar. De sidste 10 sekunder tikker uret.

## Designvalg

- **Lagdeling:** model og systemer ved intet om HTML. `GameView` tegner kun og kalder systemernes metoder, når man klikker.
- **Observer:** systemerne udsender `changed`, `result`, `mailReceived` og `levelEnded` på `EventBus`, og UI'et reagerer.
- **Gem præcis hvor man er:** al tilfældighed kommer fra en seedet generator (`core/random.ts`), og uret er deterministisk. Samme seed + samme klik på samme tidspunkter giver derfor præcis samme spil, og `GameView.replay()` genskaber et gemt level.
- **Testbart ur:** al tid går gennem `GameClock`, så testene kan spole et helt level frem på millisekunder.
- **Repository-interface:** al data hentes gennem `TaskRepository`. En senere database-version kan lave en `ApiTaskRepository`, der henter fra Spring Boot + MySQL, uden at resten af spillet ændres.
- **Normaliserede data:** `topics.json` peger på `departments.json`, udsagn og SQL-opgaver peger på `difficulties.json` og `topics.json` via id'er, så filerne kan flyttes direkte over i MySQL-tabeller.
- **Facit er testet:** `tests/SqlRunner.test.ts` kører facit for alle SQL-opgaver mod databasen, så en fejl i en opgave opdages med det samme.

## Data

| Fil | Indhold |
|---|---|
| `departments.json` | Analyse og forretning (Rasmus), Database og kvalitet (Mads), Backend og sikkerhed (Gustav), Frontend og AI (aL) |
| `topics.json` | SQL, Programmering, Systemudvikling, IT og forretning, Frontend |
| `difficulties.json` | Let 60 sek., Middel 70 sek., Kompleks 80 sek. |
| `statements.json` | 688 udsagn (653 fra Børsmægler + 35 nye om Thymeleaf, HTML og CSS) |
| `sqlTasks.json` | 131 SQL-opgaver: opkald, redning, SQL-træner, investorer og AI-krakket |
| `hackerTasks.json` | 18 sikkerhedshuller med sårbar kode: SQL-injection, XSS, CSRF, IDOR, passwords m.m. |
| `crash.json` | AI-krakkets 4 trin med 2 varianter hver |
| `fixTasks.json` | 17 ret-koden-opgaver (Java/Spring, SQL, Thymeleaf/HTML/CSS) |
| `requests.json` | Ønsker om nye tasks fra Product Owner og hver leder |
| `news.json` | 15 avisartikler, 3 pr. level |
| `levels.json` | 5 levels: år, sprintens tasks (6, 7, 8, 9, 10), varighed (12, 14, 16, 18, 20 min), sværhedsgrad, om man kan ansætte |
| `people.json` | Ledere, Jakob som CTO (level 5), roller hos Bilabonnement og investorer |

## Levels, tid og mails

- **Ingen tidsgrænse på levels.** Man vinder, når SCRUM-boardet er tomt. HUD'en viser tid brugt. Kun AI-krakket i level 5 har en nedtælling.
- **Mails:** de kommer lige så tit som før, men må vente 4 minutter (Medium; ganges med sværhedsgraden) før de koster tilfredshed (`RULES.mailGrace`).
- **Product Owners SQL-ønsker:** mail »Efter analyser og samtaler med medarbejderne vil jeg gerne have tilføjet en funktion, der …« (`feature`/`featureTitle` i `sqlTasks.json`). Tager man imod, ligger den i TO DO (`TaskSystem.sqlBacklog`) og løses i samme SQL-skærm som et opkald (`CallSystem.startBoard`). Fejler eller afbryder man, kommer en ny opgave i TO DO.

## Præsentation af dem, man kan ansætte (`src/ui/cast.ts`)
Før levels med ansættelse (2-5) vises store billeder med kort beskrivelse, styrke og svaghed, inden level-introen. Man kan højst have 1 leder i level 2, 2 i level 3, 3 i level 4 og alle i level 5 (`RULES.leaderCap`). aL præsenteres før level 3, og Jakob (CTO) først før level 5 (`RULES.leaderFromLevel`, `RULES.cto.availableFromLevel`).

## Ret koden / skriv koden (`fixTasks.json`)
`mode: 'fix'` (standard): én linje er forkert. `mode: 'write'`: linjen mangler, og `line` er tom, så spilleren skriver den selv. Mellemrum tæller ikke; i HTML/CSS er `'` og `"` ens; SQL kan have `ignoreCase`. Alt kode er på engelsk. Testene tjekker, at den forkerte linje ikke godkendes, at alle godkendte linjer virker, og at alle SQL-linjer kan køres på databasen.
Et svar godkendes uanset rækkefølgen af HTML-attributter, og et manglende sidste `;` er kun en fejl i Java. `pattern` er et regex for opgaver med flere rigtige løsninger; det bliver sammenlignet med linjen uden mellemrum og sidste `;`.

## Billeder og afsendere
Billederne kommer fra mappen »Levels designs - nano banana«: aviser (`news_*.jpg`) i level-introen med levelets overskrift, telefoner (`phone_*.png`) når det ringer, slutscener (`end_*.jpg`) ved sejr, konkurs/fyring og AI-krakket, og portrætter af almindelige ansatte (`assets/staff/emp00-15.jpg`) til afsenderne i `requesters.json`.
Spørgsmål pr. mail kommer fra en person, hvis afdeling passer til emnet (`questionSender`), eller fra SKAT/Datatilsynet med deres egne spørgsmål. Kortene på SCRUM-boardet viser en kort udgave af opgaven.

## Lyd (`src/ui/sound.ts`)
Alle lyde laves med Web Audio (ingen lydfiler), og hvert level lyder som sit årstal (`era`). Menuen er 1984.

| Level | Beskeder og melodier | Når levelet starter | Musik | Baggrund |
|---|---|---|---|---|
| 1 · 1984 | pc-højttaler, én tone ad gangen | bip og diskettedrev | analog synth og rytmeboks | computerbrum, diskettedrev, kaffe, en bil på vejen |
| 2 · 1987 | FM-lydkort | harddisken kører op i fart | FM-elklaver, tør lilletromme | hal med ekko, få mennesker, matrixprinter, porten |
| 3 · 1991 | FM-klokker | hukommelsen tælles op | elklaver, fingerknips | tastaturer, harddiske, matrixprintere, skridt på tæppe |
| 4 · 1996 | klokker | modemet ringer op | triphop med ridset plade | tastaturer, museklik, inkjetprinter, vandautomat, folk der har travlt |
| 5 · 2000 | bløde glastoner | den bærbare vågner | lounge-house | taxaer og en sirene langt nede, marmorgulv, bærbar |

Telefonen i 1984-1991 ringer som Motorolas ringechip MC34017-1 (808/1010 Hz, der skifter 12,5 gange i sekundet, fra databladet). Fra 1996 er det Nokia 3310's standardringetone (takt 13-16 af Tárregas Gran Vals fra 1902) med én tone ad gangen. Musikken er fri, men Nokia har den som registreret lydvaremærke, så byt den ud (`GRAN_VALS`), hvis spillet skal udgives. Tastatur, mus og kaffemaskine følger også årtiet. Under et hackerangreb ringer nogen ind på modemet, og musikken bliver dramatisk (pulserende bas i d-mol, strygere, pauker). Ingen telefoner i baggrunden. Øverst til højre ligger KAFFEPAUSE og INDSTILLINGER, hvor man skruer op og ned, slår musik, baggrund eller alle lyde fra og vælger størrelsen på kortene i siderne (80–120 %, `src/ui/uiScale.ts`). Valgene huskes i browseren, og spillet står stille, mens indstillingerne er åbne.

## Sidepanelerne
Kortene i siderne er fold-ud-kort (`<details>`): det vigtigste tal står fremme, resten foldes ud. ANSÆT / FYR findes kun på skærmen. Når man svarer på en opgave, er der ingen »Er du sikker?«.

## Testdata (`src/data/sql/seed.sql`)
Kopi af projektets `initData.sql` (repoet, 19. dec 2026, commit 88ca31c) uændret, plus en lille blok til sidst med spillets ekstra rækker til SQL-øvelserne: et ubrugt postnummer (Esbjerg), en deaktiveret bruger (ida), en bil, der aldrig har været udlejet og er solgt (UV01234), og en skaderapport, der ikke er færdig (id 97). Testene tjekker, at alle facit virker, og at de forkerte svarmuligheder giver et andet resultat end det rigtige.

## Avisen
Hver avis har sin egen skrift til navn og overskrift (`[data-paper]` i `game.css`, filer og licenser i `src/assets/fonts`). Navnene er sat med almindelig skrift og er ikke kopier af logoerne.

| Avis | Skrift i spillet | Grundlag |
|---|---|---|
| Jyllands-Posten | Libre Bodoni, navn i gotisk | JP brugte Bodoni i ca. 25 år frem til 2001 (journalisten.dk) |
| Børsen | PT Serif | avisens egen skrift, men først fra 2011 (journalisten.dk) |
| New York Times | TeX Gyre Bonum, navn i gotisk | Bookman indtil 2003 (slate.com, designobserver.com) |
| Politiken | Besley | Politiken Egyptienne ligner Clarendon (fontsinuse.com) |
| Berlingske | Lora | Berlingske Serif fra 2010 kræver licens |
| Ekstra Bladet | Barlow Condensed, store bogstaver | Antenna med store bogstaver, set i 2012 (fontsinuse.com) |
| Wall Street Journal | Old Standard TT | Scotch Roman fra starten (poynter.org) |
| Forbes | Tinos | logoet er i Times-stil siden 1970'erne (typeroom.eu) |
| Wired | Bodoni Moda | Walbaum, som Matthew Carter tegnede om i 1995 (wired) |
| Computerworld | Libre Franklin | ingen kilde fundet: et bud |

Når der kommer en artikel (`news.json`), vises den som en stor avisside med avisens navn, overskrift, og et stort foto (`src/assets/news/<id>.jpg`). Papiret på avisbillederne er renset for trykte rammer og tekst, og `frontPage` lægger hele forsiden på med avisens hældning (`NEWSPAPER_PAGE`); avisen i levelets intro bruger samme forside. Derefter kommer en kort historie (`story`) og effekten. En forside giver aldrig penge. `effect`: `satisfaction` (+10 % tilfredshed), `euphoria` (de største historier: al tilfredshed tæller 50 % eller med `factor: 2` 100 % mere i 2 min) eller `boost` (ekstra indtjening i 2 min). Overskriften gøres så stor som feltet tillader (`fitHeadlines`). Spillet står stille, mens man læser, og der spiller en »breaking news«-jingle (lyden `paper`).

