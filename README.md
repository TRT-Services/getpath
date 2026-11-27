# Getpath

A placement-preparation workspace built with HTML, CSS and JavaScript ES modules. No frontend framework or npm packages are required.

## Run

```sh
node scripts/build-seo.mjs
node scripts/build-search-index.mjs
serve .
```

Open http://localhost:3000/dsa/ or http://localhost:3000/learn/. The first two commands regenerate the local pages and search data after a clean checkout, content changes or cleanup; they do not create `dist/`. Once generated, `serve .` serves the repository directly. These generated files remain ignored by Git. Node22+ is required for the development scripts and browser harness.

## Library and solution learning

**Library mode** is available directly on the landing page. Its 176 books include the original 150 syllabus books, three foundation editions and 23 concise syllabus books. The new editions contain eight authored chapters with 27,448 prose words, worked examples, implementations, answered questions and revision pages. Existing books retain their chapter positions so notes and bookmarks stay attached. The reader supports a draggable page curl, one-turn gesture locking, exact-place resume, searchable contents, adjustable typography, notes, highlights, ink, collections and explicit offline book downloads. Notebook data stays on the device, scoped to the current account, and is included in backups.

The library contains all **3,920 problem references**: 3,511 Java implementations and 409 implementations in the original task language. Problem rows, company practice, interviews, search and published examples link to the same source. Selecting Google AI Mode opens a separate Google popup with the available public solution code, worked explanation and attribution as context. Long content is explicitly excerpted with its full reference URL. A failed reference fetch keeps the original problem prompt and displays a notice. No private notes or progress are attached.

Main-platform search builds its index in a lazy Web Worker and loads the library's chapter text only when search starts. Library search also runs outside the UI thread. Both include books, chapter passages and private notebook entries; an unmatched submitted query can continue in Google AI Mode. Related-concept matches use a local concept dictionary, not a remote embedding model.

All 4,340 educational entries have concise coverage, including explicit topic explanations and retained answered exercises, interview answers and project guides. The eight deep chapters map to 56 specific syllabus topics; the remaining 4,284 entries have concise rather than full textbook coverage. Company-directory entries (471) and problem references (3,920) are tracked separately. Coverage reports are regenerated during the build. See the exhaustive [coverage ledger](docs/textbook-coverage.json). The [content standard](docs/library-content-standard.md) requires review and executable evidence tied to the exact manuscript revision. The current reviews are explicitly AI-assisted self-assessments; independent subject review remains pending. Scores are not measured accuracy percentages or publisher certification.

Read the new editions at `/learn/textbooks/` or from the Foundation editions shelves. Complete chapter text is searchable, and mapped topic links open the relevant passage in the book reader. Java examples passed 361,443 assertions; JavaScript/SQL checks and four-width HTML browser checks are recorded separately. Reproduce with `node scripts/verify-textbook-manuscripts.mjs` (Java 21 and a Node version supporting `node:sqlite`) and `node tests/textbook-examples-browser.mjs` before reviewing changed manuscripts. The static build itself does not require Java.

## Learning flow

The landing page introduces exactly three workspaces: **Full Stack Engineering**, **Problem Solving**, and **Interview Workspace**, with a Getpath SVG journey illustration and live personal progress. The visual style uses neutral surfaces, soft sage accents and a connected-path illustration in both themes and on mobile. There is no sidebar or workspace tab bar. Plain header links open workspaces, careers, the leaderboard and progress within the same document. Problem Solving contains Aptitude, C++, Java, Python, DSA and core concepts, patterns, the problem bank and company preparation in learning order. Aptitude combines quantitative aptitude, reasoning and English. Full Stack follows the supplied README's 15 learning phases and preserves all 67 modules.

Python adds 236 individually trackable topics in 19 ordered modules, from setup and basic values through collections, functions, files, OOP, standard-library problem-solving tools, testing and concurrency. It is a separate, Getpath-authored JSON syllabus at `dsa/data/python-syllabus.json`, added at the user's request. Each topic links to its preceding prerequisite and has Python-specific Google AI Mode and YouTube resources. It is included in global search, interview practice, personal progress and backups. Python does not change existing course certificate requirements or create new LeetCode links.

Interview Workspace covers every canonical item and atomic topic from both learning workspaces. Deterministic, domain-specific practice prompts cover implementation, tracing, debugging, tests, trade-offs, performance, system design, security, aptitude and behavioral practice as appropriate. These are generated practice questions, not a claim to reproduce every possible interview or an employer's actual question list. Question-type and Full Stack module filters retain syllabus order. Each question has its own stable ID, checkbox, source-topic prerequisite and contextual Google AI Mode / YouTube links. Original coding problems also retain their exact LeetCode URL. Practicing a question does not automatically mark its source topic learned or its coding problem solved.

Careers includes all 470 companies in `companies.json`, plus Square from the catalog. Facebook/Meta is treated as a Meta alias. All 471 entries are searchable and paginated, with company question progress and a direct route to the original problem bank. There are 117 company entries with reviewed official career sources; the other 354 use explicitly labeled Google career searches, rather than unverified URLs presented as official sites. Career data and review evidence are maintained in `career-sources.json` and regenerated with `build-company-directory.mjs`.

One central table lists topics directly as flat, paginated rows. No topic expansion, solution panel or explanatory text is needed to learn or track progress. Each row has a checkbox, recommended prerequisite links, Google AI Mode and YouTube. LeetCode appears only for actual coding problems with a LeetCode problem URL in the original JSON. Both the coding title and its LeetCode action open that exact URL. There are no generated LeetCode search links for other topics. Google AI Mode requests a separate browser popup with the topic in its prompt; Getpath keeps its route, scroll and progress. Google owns the popup content. Popup blockers show a retry instruction without redirecting Getpath. Some browsers, especially mobile browsers, may display the popup as a tab.

The source syllabus has 923 additional trackable subtopics. Legacy lesson order is preserved in every source section. Full Stack's Technology stack selector follows the supplied Learning Progression table, with source topic order inside each module; prerequisite hints do not alphabetize or rearrange those topics. Every subtopic is directly available beside its parent without expansion. Checking a parent checks its subtopics; unchecking a child updates its parent. Learning checkboxes share canonical state across learning, search, companies and reloads. Interview question checkboxes share their own state across interview subject groups. Original progress IDs are preserved.

In **Full Stack → Phase 8 → Design Patterns**, use **Category** to follow Creational, Structural, Behavioral, Architectural, Enterprise, Concurrency, Cloud and Anti-Patterns in the original sequence. The source already includes all 23 GoF patterns, plus Object Pool and the additional categories. Category options show learned totals; the same checkboxes and prerequisite links work across categories and search. Interview Workspace provides the matching category filter after choosing the Design Patterns module. Other Full Stack modules also expose their original syllabus categories. The public Design Patterns guide groups its checklist under the same headings.

The Full Stack phase sequence comes from [the supplied roadmap](dsa/data/fullstack-source.txt): Design Thinking and UX; Web Fundamentals; Frontend; Backend Foundations; Java and DSA; Database Engineering; Spring; Real-Time and Messaging; Design Patterns and System Design; Architecture and Microservices; Quality; DevOps and Cloud; AI Applications; Agile, Communication and Career; Advanced Engineering. The original module numbers and every topic remain intact.

The search bar opens ranked full-page results with titles, sources, checkboxes, resource links, result-type filters and pagination. Results include catalog topics, finer subtopics, full-stack topics and linked supplemental JSON. Topic results focus the matching checklist row; coding results link directly to LeetCode. Press Enter for all results, or use arrow keys to select a suggestion. `/` or `Ctrl+K` focuses search.

## Data and content

- Original catalog:3,920 unique coding problems,854 lessons and99 concepts. Original JSON and source pages are preserved in place and under `dsa/legacy/`.
- Supplied full-stack source:67 modules,2,423 atomic topics and66 module assignments. Authored module interview questions are separate canonical records.
- Detailed content and existing authored solutions remain preserved in the data and legacy components; the active checklist does not render them. The full source outline is retained at `dsa/data/fullstack-source.txt`.
- `solutions.js` adds14 authored JavaScript problem solutions with automated example/boundary checks. Existing concept explanations, implementations and interview notes are retained.
- All67 module guides supply authored answers, implementation examples, pitfalls and checks, plus134 individually trackable module interview questions. Shared examples are explicitly labeled with their module scope. They are not individually implemented solutions for all2,423 atomic topics.
- Most archived coding problems originally contain links and metadata rather than complete problem statements and solutions. Google AI Mode and YouTube actions are available for every item; a complete, independently verified solution for every one of the3,920 problems is not supplied by this change.

## Regenerate data

```sh
node scripts/build-catalog.mjs
node scripts/build-fullstack-guides.mjs
node scripts/build-fullstack.mjs
node scripts/build-topic-tree.mjs
node scripts/build-company-directory.mjs
node scripts/build-search-index.mjs
node scripts/build-seo.mjs
```

The search builder discovers additional JSON under `dsa/`, excluding preserved legacy and generated files. Rebuild the index after changing data. Existing ecosystem datasets are retained; only missing starter datasets are seeded.

## State and existing API

`store.js` preserves canonical IDs and legacy storage migration. The same `leetcode:<frontendQuestionId>` record is used wherever a question appears. `lesson:`, `concept:` and `fullstack:` records track learning independently. Unchecking, account changes, reloads, browser-tab updates and import/export use one state layer. Storage keys and export app identifiers retain their legacy values for compatibility with existing backups.

The original POST endpoint remains `https://dsarchive-proxy-server.onrender.com/api`. Actions remain `getUserData`, `toggleSolved`, `toggleFavorite`, `getLeaderboard`, `getUserDetail` and `markPotdSolved`. Google sign-in retains its original configured client ID.

The existing service supports coding completions, favorites, daily challenge and rankings. Learning completion, notes, review flags, role targets, resume state, interview practice and company applications are local and exportable; the backend does not currently accept these fields. Every company has an **Applied** checkbox in Careers and in its selected practice view; both share the same state, and the directory shows the applied total. `profile.js` isolates application and interview records per account (including guest), preserves unchecks with timestamps, and includes them in existing learner-context backups. The leaderboard page and Profile show personal Full Stack topics, Problem Solving topics, coding problems, interview questions, applications and learning streak. Topic totals count leaves, avoiding parent rollup duplication. Shared community rankings still report API-recorded coding progress; other learners' application/learning totals are not fabricated. Company question totals reuse coding state; completing a company guide or checking Applied does not count as solving a question.

Readiness is an explained personal preparation indicator:90% starter-plan completion and10% resume checklist. It is not a hiring prediction. Company data is the original archive, not a live hiring-frequency feed. Jobs contains official directories, not invented vacancies.

## Validation

Problem Solving now presents its eight subjects as a folder grid in learning order. Each folder opens the existing shared checklist and displays unique leaf-topic progress, matching global totals and certificate requirements without counting parent rollups twice.

On phones and tablets up to 900px wide, the same checklist stacks each row with its checkbox/title, full-width resource area, and prerequisite links. Google AI Mode and YouTube stay side by side with 48px touch targets and single-line labels, without horizontal scrolling. Original LeetCode problems keep their direct action beside the available Solution link. Search results use the same mobile resource buttons. The desktop table remains unchanged. The older 85px action-group cap is overridden.

Checkboxes display their actual save state: soft green **Synced** only after cloud confirmation; amber **Pending**, **Syncing** or **Retry sync** for unconfirmed coding changes, including unchecks. Guest coding checks show amber **On device** until sign-in and sync. Learning, interview checks and company applications remain local and show neutral **On device**; failed browser persistence shows **Not saved**. Labels and accessible descriptions accompany the colours. Favourite changes do not make a confirmed completion look pending. Existing save API contracts are unchanged.

The platform footer, public syllabus pages and printed certificate header carry **Powered by Tecresearch**; Getpath remains the platform name.

Completion certificates cover all 15 Full Stack phases, all 67 technology modules, the learning subjects, and interview subjects/modules. Open **Phase certificate** or **Subject certificate** above the checklist, or use **Progress → View phase & subject certificates**. Global search also finds **Completion certificates**. Every required item must be checked; filters, rounded percentages, unrelated work and company applications do not qualify. Interview certificates use the separate question checks.

Generation and printing require the current signed-in account. The candidate name comes from that account and cannot be edited in the certificate dialog. Eligible certificates are generated when opened, with a stable ID and issue date; account changes close the preview, and unchecking a requirement blocks printing. **Print / Save as PDF** produces an A4 landscape certificate containing only the award. Choose Save as PDF in the browser print dialog.

Certificates remain static, local completion records based on the learner's tracked work, not independently verified qualifications or server-signed credentials. New records are stored per account under `dsarchive.workspace.certificates.v2:`; older certificate storage remains untouched. Certificates are not synced by the existing save API or included in progress backups. If local storage is unavailable, the current certificate can still be printed and saved as a PDF.

```sh
node --test tests/*.test.mjs
node tests/ecosystem-browser.mjs
node tests/inline-topic-browser.mjs
node tests/career-browser.mjs
node tests/search-browser.mjs
node tests/public-browser.mjs
node tests/teaching-browser.mjs
node tests/design-patterns-browser.mjs
node tests/certificates-browser.mjs
node tests/mobile-learning-browser.mjs
node tests/completion-sync-browser.mjs
```

Browser tests use installed Chrome/Edge with an isolated temporary profile and block external network calls. The integrated test covers the three-workspace landing page, subject navigation, flat rows, source ordering, interview question filters and independent completion, company Applied checkboxes and reload persistence, global personal totals, company solved progress, Google AI popups, direct LeetCode links, search and 320/390px layouts. The career test walks every company page and verifies all 471 entries are reachable. The isolated inline-topic test validates the preserved legacy component. API behavior is tested with mocked responses; production accounts and save APIs are not modified. `tests/browser-smoke.mjs` also exposes the reusable browser harness.

## Structure

| Location | Purpose |
| --- | --- |
| `dsa/index.html` | Single document, metadata, search and direct subject navigation |
| `dsa/assets/getpath.svg`, `getpath-mark.svg` | SVG wordmark and favicon |
| `dsa/app/app.js` | Central table, routes and shared progress UI |
| `dsa/app/inline-topic.js`, `reader.js` | Preserved legacy learning and escaped content rendering |
| `dsa/app/experience.js`, `search.js` | Home, profile and global ranked results |
| `dsa/app/landing.css` | Responsive three-workspace landing page and personal progress metrics |
| `dsa/app/appearance.css`, `journey-illustration.js` | Muted light/dark theme and the connected SVG learning path |
| `dsa/data/python-syllabus.json`, `dsa/app/python.js` | Ordered Python topics, stable IDs and catalog integration |
| `dsa/app/interview-questions.js`, `interview-workspace.js` | Generated source-linked practice questions, subject/module/type filters |
| `dsa/app/profile.js`, `progress-overview.js` | Account-specific applications, interview checks and deduplicated personal totals |
| `dsa/app/journey.js`, `dependencies.js`, `learning-path.js` | Syllabus organization, source ordering and recommended dependencies |
| `dsa/data/topic-tree.json`, `scripts/build-topic-tree.mjs` | Subtopic records and their reproducible source breakdown |
| `dsa/app/fullstack.js` | Supplied syllabus and lazy authored module material |
| `dsa/app/store.js`, `auth.js` | Persistence, migration, optional sign-in and API adapter |
| `dsa/data/` | Catalogs, content, source syllabus and search datasets |
| `docs/` | Audit, preserved-feature inventory and screenshots |

The original advanced workspace/tool modules remain preserved. The active topic UI exposes Google AI Mode and YouTube, plus LeetCode for existing coding problems only. Static metadata, semantic headings, labeled native controls, focus states, reduced motion and dark/light themes are included. Hash navigation stays in one document; it does not create separately indexed SEO pages for every topic.

Run `node scripts/build-static.mjs` and `node scripts/check-static.mjs` to create and verify the public `dist/` folder. For repository-based Docker deployment, use context `.`, `Dockerfile`, and container port `80`; Docker builds the release internally. Generated HTML, search indexes, `dist/` and ZIPs are intentionally excluded from the source repository. For a manual static upload, build and upload the contents of `dist/`. See [Public deployment instructions](docs/deployment.md) and [Release audit](docs/release-audit.md). Docker builds and checks the same folder; nginx serves only these static files with compression, revalidation and real 404 responses. Canonical URLs target **https://learning.tecresearch.me/**. The generated release has 4,708 public pages and 4,537 sitemap URLs, with crawler policy, social previews and matching structured data. Short notes, search and reader utility pages are excluded from indexing as configured. The same landing HTML is visible before JavaScript loads. See [SEO setup and deployment](docs/seo.md). Deployment, Search Console ownership, sitemap submission and live indexing require the hosting environment and have not been performed here. Rankings and AI citations are not guaranteed.

## Render deployment and missing features

The source checkout excludes generated library pages and search indexes. Render must build the repository's multi-stage `Dockerfile`, which generates them and copies `dist/` into nginx.

Use Docker runtime, `./Dockerfile`, build context `.`, port `80`, and health check `/release.json`. Leave the root directory and Docker command override empty. Push the latest files to Render's connected branch, then choose **Manual Deploy → Clear build cache & deploy**. See [Render's deploy options](https://render.com/docs/deploys).

After deployment, `/release.json` should report `status: "ready"`; `/learn/` and `/dsa/data/search-manifest.json` should return HTTP 200.

## Reading torch

Use **Torch** in the header (the flashlight icon on phones), or **Alt + Shift + L**, to dim the page around a soft reading spotlight. Move the mouse or tap a reading area to reposition it. The compact controls adjust surrounding dimness and light size; those settings are saved on the device. Torch activation lasts for the current visit and stays on when navigating between subjects. **Turn off** or **Escape** restores the page. The chosen light/dark theme is unchanged.

The overlay does not intercept learning links, checkboxes, scrolling or keyboard focus. It is hidden while a dialog is open and excluded from printing and certificate PDFs. Torch mode uses only HTML/CSS/JavaScript and has no camera, hardware-flashlight or network permission.

## Static Google AI popup

The active workflow has no saved-solution action. Google AI Mode opens in its own browser popup directly from the user's click, with no backend, API key, scraping or iframe. The popup's opener is removed before Google loads. Getpath does not retrieve, cache, or present Google's answers as its own. Existing curriculum examples and authored data remain preserved. Original progress/save APIs remain unchanged.

Submitting an unmatched search opens Google AI Mode synchronously from the search action. This works in the global header, full search page, topic/interview table and company directory. Typing, opening a bookmarked route and empty searches do not open popups. Empty results always retain a Google AI action; blocked popups show a retry instruction. Career prompts include the typed company, role, skills or location and request official application sources.

Company search ranks results, recognizes aliases and natural queries such as `apply to Amazon`, and supports quoted phrases, `-excluded` words, `company:`, `role:`, `skill:`, `location:`, `source:official` and `applied:yes` / `applied:no`. Application and source dropdowns filter the same 471-company directory. Search cannot infer missing job locations or vacancies; unmatched queries continue through the Google AI popup. Global career results include official links, solved-question totals and the same Applied checkbox.

The global progress area includes five circular completion indicators, a seven-day activity graph and a year-selectable contribution calendar. Select a day for its learning, interview and application breakdown. Learning dates come from the existing activity history. Interview/application dates use currently checked records' saved timestamps; the UI does not invent older events the original state never recorded. Unchecking updates the relevant totals. All charts use the same local account state as the checklists and a muted light/dark palette.

## Excalidraw teaching board

The header's **Teach** button opens the original Excalidraw integration inside Getpath. Excalidraw is the only teaching tool shown: there are no resource tabs or additional workspace sections. Search for “Excalidraw” / “teaching board”, or use **Alt + Shift + D**, to open the same board. Expand it for teaching; **Back to learning** closes the overlay without navigating away or recreating its iframe. The board is loaded only when first opened and remains mounted when moving between lessons during the current visit. Completion and application records are unaffected.

The board is served by `https://excalidraw.com/` and needs an internet connection. Drawings and exports belong to Excalidraw and are separate from Getpath progress backups. Use Excalidraw's menu to save/export drawings; Getpath does not claim to save the canvas itself or guarantee drawing persistence across browser sessions. The small **Open separately** link is available if an embedding restriction or browser setting prevents the board from loading. Hosting remains fully static.

The teaching browser test normally blocks external traffic and checks integration behavior. Its optional `--live` flag permits the Excalidraw embed and its browser-managed resources so the real canvas can be checked in a temporary profile; Getpath production save APIs and identity services remain blocked.
#   g e t p a t h  
 