**Dansk** · [English](README.en.md)

# Back To the Code

Et retrospil, der træner dig til datamatiker-eksamen: SQL, Java og Spring Boot, Thymeleaf, normalisering, systemudvikling og it og forretning. Spillet findes på dansk og engelsk.

Året er 1984. Du er selvstændig softwareudvikler og skal bygge Bilabonnements interne it-system fra en garage. Men det er ikke helt den fortid, du kender: i 1991 bliver AI'en Claus tændt på DTU, og i år 2000 sidder du som CEO i New York, mens AI'en laver kludder i det hele. Kun den, der stadig forstår koden, klarer AI-krakket.

![Menuen, holdet, et hackerangreb og retrospective](docs/da.jpg)

## Kom i gang

Du skal bruge [Node.js](https://nodejs.org) 20 eller nyere.

```bash
npm install
npm run dev      # spil i browseren på http://localhost:5173
npm test         # kør alle tests
npm run build    # bygger hele spillet til én fil: dist/index.html
```

`dist/index.html` kan åbnes direkte i en browser uden server.

Træning (start direkte i et level eller i AI-krakket) kræver password: `gruppe4`. Under `npm run dev` kan man også tilføje `?level=3` eller `#crash` til adressen.

## Sådan spiller man

1. Vælg sværhedsgrad (Easy, Medium eller Hard) og rolle (Programmøren, Projektlederen eller Designeren).
2. Tag opgaver fra SCRUM-boardet. Levelet er vundet, når boardet er tomt. Der er ingen tidsgrænse på selve levelet.
3. Tag telefonen og svar på mails undervejs. Ubesvarede mails og opkald koster tilfredshed, og ved 0 % er du fyret.
4. Tjen penge nok til løn og drift hver måned. To lønningsdage i træk i minus er en konkurs.
5. Fra level 2 kan du ansætte ledere, medarbejdere og outsourcing. Lederne kan svare på spørgsmål og tage opgaver, men har hver sin svaghed.
6. Når levelet er slut, giver censor en karakter på 7-trinsskalaen og viser, hvad du bør øve.

A/B/C eller 1/2/3 på tastaturet vælger et svar. Ctrl+Enter (Cmd+Enter på Mac) kører SQL. I KAFFEPAUSE kan du gemme præcis, hvor du er.

## Sprog

Skift mellem **DA** og **EN** i menuboksens øverste højre hjørne, eller vælg sprog under INDSTILLINGER i spillet. Skifter du midt i et level, bliver spillet gemt, og du fortsætter samme sted på det nye sprog. Valget huskes i browseren.

- Tekster i koden står som `L('dansk', 'english')` (`src/i18n.ts`).
- Opgaver, mails og aviser ligger i `src/data/*.json` på dansk og i `src/data/en/*.json` på engelsk. Filerne har samme opbygning, id'er og facit.
- Retter du en opgave, så ret begge filer. `tests/language.test.ts` fejler, hvis de ikke passer sammen, eller hvis der står dansk i de engelske filer.
- Navne, værdier fra databasen (fx »København«) og kode er ens på begge sprog. SKAT, Datatilsynet og CPR er danske emner og bliver forklaret på engelsk.

## Struktur

```
src/
├─ i18n.ts               dansk eller engelsk: L('da', 'en'), talformat og sprogskift
├─ config/rules.ts       alle tal i spillet: betaling, tilfredshed, intervaller, Jakob
├─ core/
│  ├─ Game.ts            controller for ét level: opretter systemerne, afgør vundet/tabt; firma og team følger med til næste level
│  ├─ GameClock.ts       spillets ur (kan spoles frem i tests og sættes på pause)
│  ├─ EventBus.ts        observer: systemer udsender events, UI'et lytter
│  └─ GameContext.ts     det, alle systemer deler (dependency injection)
├─ model/                rene klasser og typer, ingen HTML
│  ├─ Company.ts         kasse, tilfredshed hos Bilabonnement, shippede kodelinjer
│  ├─ Staff.ts           hvem der er ansat: ledere, medarbejdere pr. afdeling, outsourcing, CTO
│  ├─ Role.ts            spillerens rolle med fordel og ulempe
│  ├─ Score.ts           rigtige i træk og karakter
│  ├─ Requester.ts       de ansatte hos Bilabonnement, der ringer og skriver
│  └─ tasks/             Task (abstrakt) → StatementTask, FixTask, SqlTask, ChoiceTask
├─ systems/              én klasse pr. mekanik
│  ├─ TaskPicker.ts      vælger opgaver efter levelets sværhedsgrad og rollen, uden gentagelser
│  ├─ TaskSystem.ts      SCRUM-boardet: højst 10 åbne tasks; en task, der går galt, skal laves om
│  ├─ CallSystem.ts      telefonen ringer hvert 2. minut med en SQL-opgave
│  ├─ MailSystem.ts      spørgsmål på mail midt mellem opkaldene
│  ├─ RequestSystem.ts   ønsker om nye tasks; at afvise koster dyrt
│  ├─ JakobSystem.ts     livlinen, og Jakob som CTO i level 5 (stress efter 3 i træk)
│  ├─ HiringSystem.ts    ansæt og fyr ledere, medarbejdere, outsourcing og CTO
│  ├─ TeamSystem.ts      teamets indtjening og ledernes svagheder
│  ├─ LeaderAdviceSystem.ts  spørg en leder om hans afdelings opgaver, engangsbonus
│  ├─ PayrollSystem.ts   løn og drift hver måned, konkurs
│  ├─ SprintSystem.ts    sprint review og retrospective
│  ├─ HackerSystem.ts    hackerangreb: luk sikkerhedshullet, før tiden løber ud
│  ├─ NewsSystem.ts      2 avisforsider pr. level: ekstra indtjening eller tilfredshed
│  ├─ ShareholderSystem.ts, InvestorSystem.ts, InvestorHintSystem.ts  Jannick og Jaron
│  └─ CrashSystem.ts     AI-krakket: slut-boss i level 5 med 4 trin
├─ repository/           TaskRepository (interface) → JsonTaskRepository
├─ storage/SaveStore.ts  gemte spil (interface) → LocalSaveStore i browserens localStorage
├─ sql/SqlRunner.ts      kører spillerens SQL mod Bilabonnements database (sql.js) og sammenligner med facit
├─ ui/                   GameView, menu, skærme, ERD, kodevisning, lyd, billeder og game.css
├─ data/                 spørgsmålsbanken som normaliserede JSON-»tabeller«, en/ med de engelske, og sql/ med schema og testdata
├─ assets/               baggrunde, portrætter, aviser og skrifttyper
└─ main.ts               starter spillet
tests/                   Vitest: regler, dataintegritet, begge sprog og SQL-motor
```

## Designvalg

- **Lagdeling:** model og systemer ved intet om HTML. `GameView` tegner kun og kalder systemernes metoder, når man klikker.
- **Observer:** systemerne udsender events på `EventBus`, og UI'et reagerer.
- **Gem præcis hvor man er:** al tilfældighed kommer fra en seedet generator (`core/random.ts`), og uret er deterministisk. Samme seed + samme klik på samme tidspunkter giver præcis samme spil, og `GameView.replay()` genskaber et gemt level. Ingen regel afhænger af teksterne, så et gemt spil også virker på det andet sprog.
- **Testbart ur:** al tid går gennem `GameClock`, så testene kan spole et helt level frem på millisekunder.
- **Repository-interface:** al data hentes gennem `TaskRepository`. En senere version kan lave en `ApiTaskRepository`, der henter fra Spring Boot + MySQL, uden at resten af spillet ændres.
- **Normaliserede data:** `topics.json` peger på `departments.json`, og opgaverne peger på `difficulties.json` og `topics.json` via id'er, så filerne kan flyttes direkte over i MySQL-tabeller.
- **Facit er testet:** `tests/SqlRunner.test.ts` kører facit for alle SQL-opgaver mod databasen.

## Data

| Fil | Indhold |
|---|---|
| `statements.json` | 738 spørgsmål med tre svar: SQL (181), it og forretning (165), programmering (159), systemudvikling (158) og frontend (75). `options[0]` er altid det rigtige svar |
| `fixTasks.json` | 188 opgaver, hvor man retter eller skriver en linje kode (Java/Spring, SQL, Thymeleaf/HTML/CSS) |
| `sqlTasks.json` | 131 SQL-opgaver: opkald, SQL-træner, investorer og AI-krakket |
| `hackerTasks.json` | 18 sikkerhedshuller med sårbar kode: SQL-injection, XSS, CSRF, IDOR, passwords m.m. |
| `crash.json` | AI-krakkets 4 trin med 2 varianter hver |
| `requests.json` | Ønsker om nye tasks fra afdelingerne og lederne |
| `news.json` | 15 avisforsider, 3 pr. level |
| `levels.json` | 5 levels: år, antal tasks (6, 7, 8, 9, 10), sværhedsgrad, og om man kan ansætte |
| `departments.json`, `topics.json`, `difficulties.json` | Afdelinger, emner og svartid (Let 60, Middel 70, Kompleks 80 sek.) |
| `people.json`, `requesters.json` | Lederne, Jakob og de 19 ansatte hos Bilabonnement |
| `investorHints.json` | Hints fra Jannick og Jaron; de må aldrig give svaret |
| `sql/schema.sql`, `sql/seed.sql` | Eksamensprojektets database og testdata, plus nogle få ekstra rækker til øvelserne |

### Ret koden og skriv koden (`fixTasks.json`)
`mode: 'fix'` (standard): én linje er forkert. `mode: 'write'`: linjen mangler, og spilleren skriver den selv. Mellemrum tæller ikke, rækkefølgen af HTML-attributter er ligegyldig, `'` og `"` er ens i HTML, og et manglende sidste `;` er kun en fejl i Java. `pattern` er et regex til opgaver med flere rigtige løsninger.

## Regler og tal

Alle tal står i `config/rules.ts`.

- **Indtægt:** Bilabonnement betaler for hver leveret opgave. Opkald giver 1,5 gange så meget, og sprint review giver bonus. Fra det andet rigtige svar i træk stiger betalingen 10 % pr. svar, højst 50 %.
- **Udgifter:** løn og drift hver måned (Easy 4, Medium 3, Hard 2 min.). En ansættelse koster en månedsløn.
- **Team:** hver ansat fakturerer mere end sin løn, men Bilabonnement har kun arbejde til et vist team, så for mange ansatte giver underskud. Man kan højst have 1 leder i level 2, 2 i level 3, 3 i level 4 og alle i level 5. aL kommer først i 1991, hvor AI er opfundet, og Jakob kan blive CTO i level 5.
- **Investorer:** Jannick (level 2: 150.000 kr for 10 %) og Jaron (level 3: 600.000 kr for 25 %) tager en andel af hver måneds overskud og giver til gengæld hints. Går kassen i minus, kommer de forbi én gang pr. level med et redningstilbud.
- **Hackerangreb:** 1 i level 3, 2 i level 4 og 3 i level 5.
- **Ledere tager tasks:** en leder arbejder 2 min. med 90 % held i egen afdeling og 60 % ellers.

## Lyd (`src/ui/sound.ts`)

Tastatur, mus, computer, diskettedrev, blæser, kontor, gade og rumklang er rigtige optagelser. Beskeder, telefon, modem og musik laves med Web Audio. Hvert level lyder som sit årstal. Menuen er 1984.

| Level | Beskeder og melodier | Når levelet starter | Musik | Baggrund |
|---|---|---|---|---|
| 1 · 1984 | pc-højttaler, én tone ad gangen | en IBM PC tændes: kontakt, blæser, bip og drev | analog synth og rytmeboks | computeren kører, en bordventilator drejer frem og tilbage, diskettedrev |
| 2 · 1987 | FM-lydkort | samme IBM PC | FM-elklaver, tør lilletromme | computeren, og få mennesker langt væk i en hal med ekko |
| 3 · 1991 | FM-klokker | samme IBM PC | elklaver, fingerknips | computeren, kolleger, telefon, papir og mange tastaturer |
| 4 · 1996 | klokker | modemet ringer op | triphop med ridset plade | en roligere computerblæser og et travlt kontor |
| 5 · 2000 | bløde glastoner | den bærbare vågner | lounge-house | gaden langt nede, marmorgulv |

Når man trykker på en tast, hører man hele anslaget fra årets tastatur: IBM Model F (1984 og menuen), IBM's fjedertaster som på Model M (1987), ALPS-taster (1991), kontortastatur med gummitaster (1996) og bærbar (2000). Trykket lyder, når tasten går ned, slippet når den går op, og begge klinger ud i rummet: garagen i en rigtig kælders klang, kontorerne i et almindeligt rums. Musen har også tryk og slip. Kollegernes tasteri bruger de samme optagelser. Alle kilder og licenser står i `src/assets/LYDE.md`.

Telefonen i 1984-1991 ringer som Motorolas ringechip MC34017-1 (808/1010 Hz, fra databladet). Fra 1996 er det Nokia 3310's standardringetone (takt 13-16 af Tárregas Gran Vals fra 1902). Musikken er fri, men Nokia har den som registreret lydvaremærke, så byt `GRAN_VALS` ud, hvis spillet skal udgives. Under et hackerangreb bliver musikken dramatisk.

## Aviserne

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

En artikel (`news.json`) vises som en forside med stort foto (`src/assets/news/<id>.jpg`); klik på den for at læse historien. `frontPage` lægger teksten på med avisens hældning (`NEWSPAPER_PAGE`), og `fitHeadlines` gør overskriften så stor, som feltet tillader. `effect` er `satisfaction` (+10 % tilfredshed), `euphoria` (al tilfredshed tæller 50 eller 100 % mere i 2 min.) eller `boost` (ekstra indtjening i 2 min.).
