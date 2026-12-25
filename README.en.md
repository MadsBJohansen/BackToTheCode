[Dansk](README.md) · **English**

# Back To the Code

A retro game that trains you for the Danish computer science (datamatiker) exam: SQL, Java and Spring Boot, Thymeleaf, normalization, systems development, and IT and business. The game is available in Danish and English.

The year is 1984. You are a freelance software developer, and from a garage you are going to build the internal IT system for Bilabonnement, a Danish car subscription company. But this isn't quite the past you know: in 1991 the AI Claus is switched on at DTU, the Technical University of Denmark, and in 2000 you are a CEO in New York while the AI makes a mess of everything. Only someone who still understands the code gets through the AI crash.

![The menu, the team, a hacker attack and the retrospective](docs/en.jpg)

## Getting started

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # play in the browser at http://localhost:5173
npm test         # run all tests
npm run build    # builds the whole game into one file: dist/index.html
```

`dist/index.html` can be opened directly in a browser without a server.

The game starts in Danish: click **EN** in the top right corner of the menu.

Training (start directly in a level or in the AI crash) requires the password `gruppe4`. With `npm run dev` you can also add `?level=3` or `#crash` to the address.

## How to play

1. Choose a difficulty (Easy, Medium or Hard) and a role (the Programmer, the Project Manager or the Designer).
2. Take tasks from the SCRUM board. The level is won when the board is empty. The level itself has no time limit.
3. Pick up the phone and answer your mail along the way. Unanswered mails and calls cost satisfaction, and at 0% you're fired.
4. Earn enough money for salaries and overhead every month. Two paydays in a row with negative equity means bankruptcy.
5. From level 2 you can hire leaders, employees and outsourcing. The leaders can answer questions and take tasks, but each has a weakness.
6. When the level is over, an examiner gives you a grade on the Danish 7-point scale (12 is the best, 02 is the lowest pass) and shows what you should practice.

A/B/C or 1/2/3 on the keyboard chooses an answer. Ctrl+Enter (Cmd+Enter on a Mac) runs your SQL. In COFFEE BREAK you can save exactly where you are.

## Language

Switch between **DA** and **EN** in the top right corner of the menu box, or choose the language under SETTINGS in the game. If you switch in the middle of a level, the game is saved, and you continue from the same place in the new language. The choice is remembered in the browser.

- Text in the code is written as `L('dansk', 'english')` (`src/i18n.ts`).
- Tasks, mails and newspapers are in `src/data/*.json` in Danish and in `src/data/en/*.json` in English. The files have the same structure, ids and solutions.
- If you change a task, change both files. `tests/language.test.ts` fails if they don't match, or if there is Danish in the English files.
- Names, values from the database (e.g. "København") and code are the same in both languages. SKAT (the tax authority), Datatilsynet (the data protection agency) and CPR (the personal ID number) are Danish topics and are explained in English.

The code comments are in Danish.

## Structure

```
src/
├─ i18n.ts               Danish or English: L('da', 'en'), number format and switching
├─ config/rules.ts       every number in the game: payment, satisfaction, intervals, Jakob
├─ core/
│  ├─ Game.ts            controller for one level: creates the systems, decides won/lost; company and team carry over to the next level
│  ├─ GameClock.ts       the game's clock (can be fast-forwarded in tests and paused)
│  ├─ EventBus.ts        observer: systems emit events, the UI listens
│  └─ GameContext.ts     what all systems share (dependency injection)
├─ model/                plain classes and types, no HTML
│  ├─ Company.ts         cash, satisfaction at Bilabonnement, lines of code shipped
│  ├─ Staff.ts           who is hired: leaders, employees per department, outsourcing, CTO
│  ├─ Role.ts            the player's role with one advantage and one disadvantage
│  ├─ Score.ts           answer streak and grade
│  ├─ Requester.ts       the people at Bilabonnement who call and write
│  └─ tasks/             Task (abstract) → StatementTask, FixTask, SqlTask, ChoiceTask
├─ systems/              one class per mechanic
│  ├─ TaskPicker.ts      picks tasks by the level's difficulty and the role, without repeats
│  ├─ TaskSystem.ts      the SCRUM board: at most 10 open tasks; a task that goes wrong must be redone
│  ├─ CallSystem.ts      the phone rings every 2 minutes with an SQL task
│  ├─ MailSystem.ts      questions by mail halfway between the calls
│  ├─ RequestSystem.ts   requests for new tasks; rejecting them is expensive
│  ├─ JakobSystem.ts     the lifeline, and Jakob as CTO in level 5 (stressed after 3 in a row)
│  ├─ HiringSystem.ts    hire and fire leaders, employees, outsourcing and the CTO
│  ├─ TeamSystem.ts      the team's earnings and the leaders' weaknesses
│  ├─ LeaderAdviceSystem.ts  ask a leader about his department's tasks, one-time bonus
│  ├─ PayrollSystem.ts   salaries and overhead every month, bankruptcy
│  ├─ SprintSystem.ts    sprint review and retrospective
│  ├─ HackerSystem.ts    hacker attacks: close the security hole before time runs out
│  ├─ NewsSystem.ts      2 front pages per level: extra earnings or satisfaction
│  ├─ ShareholderSystem.ts, InvestorSystem.ts, InvestorHintSystem.ts  Jannick and Jaron
│  └─ CrashSystem.ts     the AI crash: the final boss in level 5 with 4 steps
├─ repository/           TaskRepository (interface) → JsonTaskRepository
├─ storage/SaveStore.ts  saved games (interface) → LocalSaveStore in the browser's localStorage
├─ sql/SqlRunner.ts      runs the player's SQL against Bilabonnement's database (sql.js) and compares it with the solution
├─ ui/                   GameView, menu, screens, ERD, code display, sound, images and game.css
├─ data/                 the question bank as normalized JSON "tables", en/ with the English ones, and sql/ with the schema and test data
├─ assets/               backgrounds, portraits, newspapers and fonts
└─ main.ts               starts the game
tests/                   Vitest: rules, data integrity, both languages and the SQL engine
```

## Design choices

- **Layering:** the model and systems know nothing about HTML. `GameView` only draws and calls the systems' methods on clicks.
- **Observer:** the systems emit events on `EventBus`, and the UI reacts.
- **Save exactly where you are:** all randomness comes from a seeded generator (`core/random.ts`), and the clock is deterministic. The same seed + the same clicks at the same times give exactly the same game, and `GameView.replay()` recreates a saved level. No rule depends on the texts, so a saved game also works in the other language.
- **Testable clock:** all time goes through `GameClock`, so the tests can fast-forward a whole level in milliseconds.
- **Repository interface:** all data is fetched through `TaskRepository`. A later version can add an `ApiTaskRepository` that fetches from Spring Boot + MySQL without changing the rest of the game.
- **Normalized data:** `topics.json` points to `departments.json`, and the tasks point to `difficulties.json` and `topics.json` by id, so the files can be moved straight into MySQL tables.
- **The solutions are tested:** `tests/SqlRunner.test.ts` runs the solution to every SQL task against the database.

## Data

| File | Contents |
|---|---|
| `statements.json` | 738 questions with three answers: SQL (181), IT and business (165), programming (159), systems development (158) and frontend (75). `options[0]` is always the right answer |
| `fixTasks.json` | 188 tasks where you fix or write a line of code (Java/Spring, SQL, Thymeleaf/HTML/CSS) |
| `sqlTasks.json` | 131 SQL tasks: calls, SQL trainer, investors and the AI crash |
| `hackerTasks.json` | 18 security holes with vulnerable code: SQL injection, XSS, CSRF, IDOR, passwords and more |
| `crash.json` | The AI crash's 4 steps with 2 variants each |
| `requests.json` | Requests for new tasks from the departments and the leaders |
| `news.json` | 15 newspaper front pages, 3 per level |
| `levels.json` | 5 levels: year, number of tasks (6, 7, 8, 9, 10), difficulty, and whether you can hire |
| `departments.json`, `topics.json`, `difficulties.json` | Departments, topics and answer time (Easy 60, Medium 70, Complex 80 sec) |
| `people.json`, `requesters.json` | The leaders, Jakob and the 19 people at Bilabonnement |
| `investorHints.json` | Hints from Jannick and Jaron; they must never give the answer away |
| `sql/schema.sql`, `sql/seed.sql` | The exam project's database and test data, plus a few extra rows for the exercises |

### Fix the code and write the code (`fixTasks.json`)
`mode: 'fix'` (default): one line is wrong. `mode: 'write'`: the line is missing, and the player writes it. Spaces don't count, the order of HTML attributes doesn't matter, `'` and `"` are the same in HTML, and a missing final `;` is only an error in Java. `pattern` is a regex for tasks with several right solutions.

## Rules and numbers

All numbers are in `config/rules.ts`.

- **Income:** Bilabonnement pays for each delivered task. Calls pay 1.5 times as much, and the sprint review gives a bonus. From the second right answer in a row the payment rises 10% per answer, up to 50%.
- **Expenses:** salaries and overhead every month (Easy 4, Medium 3, Hard 2 min). Hiring someone costs a month's salary.
- **Team:** each employee invoices more than their salary, but Bilabonnement only has work for a team of a certain size, so too many employees means a loss. You can have at most 1 leader in level 2, 2 in level 3, 3 in level 4 and all of them in level 5. aL doesn't arrive until 1991, when AI has been invented, and Jakob can become CTO in level 5.
- **Investors:** Jannick (level 2: 150,000 kr for 10%) and Jaron (level 3: 600,000 kr for 25%) take a share of each month's profit and give hints in return. If your equity goes negative, they stop by once per level with a rescue offer.
- **Hacker attacks:** 1 in level 3, 2 in level 4 and 3 in level 5.
- **Leaders take tasks:** a leader works for 2 min with a 90% success rate in his own department and 60% elsewhere.

## Sound (`src/ui/sound.ts`)

The keyboard, mouse, computer, floppy drive, fan, office, street and room acoustics are real recordings. Messages, phone, modem and music are made with Web Audio. Each level sounds like its year. The menu is 1984.

| Level | Messages and melodies | When the level starts | Music | Background |
|---|---|---|---|---|
| 1 · 1984 | PC speaker, one tone at a time | an IBM PC is switched on: switch, fan, beep and drive | analog synth and drum machine | the computer running, a desk fan turning back and forth, floppy drive |
| 2 · 1987 | FM sound card | the same IBM PC | FM electric piano, dry snare drum | the computer, and a few people far away in a hall with echo |
| 3 · 1991 | FM bells | the same IBM PC | electric piano, finger snaps | the computer, colleagues, a phone, paper and many keyboards |
| 4 · 1996 | bells | the modem dials up | trip hop with a scratched record | a calmer computer fan and a busy office |
| 5 · 2000 | soft glass tones | the laptop wakes up | lounge house | the street far below, marble floor |

When you press a key, you hear the whole stroke from the year's keyboard: IBM Model F (1984 and the menu), IBM's buckling springs as on the Model M (1987), ALPS switches (1991), an office keyboard with rubber domes (1996) and a laptop (2000). The press sounds when the key goes down and the release when it comes up, and both ring out in the room: a real basement's acoustics for the garage, an ordinary room's for the offices. The mouse has a press and a release too. The colleagues' typing uses the same recordings. All sources and licences are in `src/assets/LYDE.md`.

The phone in 1984-1991 rings like Motorola's ringer chip MC34017-1 (808/1010 Hz, from the data sheet). From 1996 it is the Nokia 3310's standard ringtone (bars 13-16 of Tárrega's Gran Vals from 1902). The music is in the public domain, but Nokia has it as a registered sound trademark, so replace `GRAN_VALS` if the game is to be released. During a hacker attack the music turns dramatic.

## The newspapers

Each newspaper has its own typeface for its name and headline (`[data-paper]` in `game.css`, files and licenses in `src/assets/fonts`). The names are set in ordinary type and aren't copies of the logos.

| Newspaper | Typeface in the game | Based on |
|---|---|---|
| Jyllands-Posten | Libre Bodoni, name in blackletter | JP used Bodoni for about 25 years until 2001 (journalisten.dk) |
| Børsen | PT Serif | the paper's own typeface, but only from 2011 (journalisten.dk) |
| New York Times | TeX Gyre Bonum, name in blackletter | Bookman until 2003 (slate.com, designobserver.com) |
| Politiken | Besley | Politiken Egyptienne resembles Clarendon (fontsinuse.com) |
| Berlingske | Lora | Berlingske Serif from 2010 requires a license |
| Ekstra Bladet | Barlow Condensed, capitals | Antenna in capitals, seen in 2012 (fontsinuse.com) |
| Wall Street Journal | Old Standard TT | Scotch Roman from the start (poynter.org) |
| Forbes | Tinos | the logo has been in Times style since the 1970s (typeroom.eu) |
| Wired | Bodoni Moda | Walbaum, redrawn by Matthew Carter in 1995 (wired) |
| Computerworld | Libre Franklin | no source found: a guess |

An article (`news.json`) is shown as a front page with a large photo (`src/assets/news/<id>.jpg`); click it to read the story. `frontPage` places the text at the newspaper's angle (`NEWSPAPER_PAGE`), and `fitHeadlines` makes the headline as large as the box allows. `effect` is `satisfaction` (+10% satisfaction), `euphoria` (all satisfaction counts 50 or 100% more for 2 min) or `boost` (extra earnings for 2 min).
