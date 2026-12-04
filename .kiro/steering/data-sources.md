---
inclusion: fileMatch
fileMatchPattern: ["src/data/**", "scripts/fetch*", "data/**"]
---
# Data sources
## The accounts table: read and confirmed by Daniel
- **What it is:** the project's only source for which accounts exist and what they cost. One row per account, read by Daniel on the bank's own website, in his own browser.
- **Where:** `data/accounts/` (a proposed path). Only the maintainer writes there. A rule tells the agent not to. The guard hook refuses the agent's file-tool writes there.
- **What a row holds:** the bank as its page names it (and, as this plan suggests, its legal name where the page prints one); the account's name; the page's address; the monthly fee and how it is waived, the opening deposit and the overdraft rule, each in the page's own figures; whether the page itself says the account meets the national account standards; what the page says about who may open it; the date read.
- A fact the page does not state is left empty and shown as `not stated on the bank's page`.
- The table as of 25 Nov 2026: a first line naming twelve columns, then eight rows. Every cell is text in the page's own words and figures, for example a fee of "$5 or $0". Nothing is worked out from a cell.
- **Who may open, as the bank's page says:** the cell is shown under those words. It is never turned into a statement of the app. Nothing is left out or reordered because of it. No text says or suggests that a bank will accept the person who asks.
- **One address per row:** the account's page. Some facts were read on a second page of the same bank. So the screen says "the bank's own website" and labels the address of the account's page, shown as text and never as a link, as the account's page.
- **Form:** comma-separated, UTF-8, first cell of each row its row number, a cell with a comma in double quotes. A row with the wrong number of cells is rejected and reported, never guessed.
- **Keys:** `data/accounts/keys.csv`. One line per row of the table and nothing else, no header (the runner counts lines). Each line: the row's number, a comma, the register's own bank number (CERT) or `none`.
  - It is the answer the join is checked against (see `testing.md`). The maintainer fixed the pass line on 18 Nov 2026.
  - Only the acceptance runner opens it. The agent never does. Once the keys guard is built, a hook refuses the reads it names (the file's path, and commands that name it). The code that ties a row never reads it. The file is also named in `.kiroignore`, which only the maintainer changes; never read it, and never search `data/`.
  - A key inside the table would be read by whoever reads the table. A row without a line would pass as "no key yet".
- **Trade names, which only the maintainer changes:** `data/accounts/trade-names.csv`, comma-separated UTF-8, first line `page_name,register_legal_name,where_read`. A file with that line only is an empty table.
  - One line per bank whose page prints no legal name and whose web address the register does not hold: the page's name, the register's legal name, and where Daniel read that they are one bank.
  - The agent writes no line of it. No fact about any one bank stands in code. A name the code cannot tie stays untied.
- **Terms:** each bank's site has its own. Daniel opens them when he reads the page and notes their address and the date in `docs/kiro/data-terms.md`. A person reading a public page and noting a fact with the address of its page, shown as text and never as a link, and the date read is ordinary use. The research's rule: "Copy no text beyond those facts. Use no bank's logo."
- **No program reads a bank's website:** not the agent, not its scripts, not a scheduled job, not a tool. The research probed five pages by script. Not repeated.
- **Where rows start:** the research's leads for the Las Vegas valley, eight banks from search results (in `docs/research/`, if the maintainer has copied the page in). They are leads, not facts. The agent shows none and puts none in the table.
- **Known limits:** a bank may change its page at any time, so every fact carries its date. The table holds large banks and no credit union. For another town, the banks with most offices come from the branch register and their pages are read the same way.
## The certified accounts list: NOT USED
- **Address:** https://joinbankon.org/accounts/ (the Cities for Financial Empowerment Fund, the CFE Fund). Never open it.
- **Why not:** its Terms of Service forbid any scraper, robot or bot, copying or publishing its content, and building a database from it, without the CFE Fund's prior express written consent. Read on 18 Nov 2026. No consent given. The maintainer decided that day that the entry does not use the list.
- **So:** no script reads the site. The app keeps no copy and shows nothing taken from it. No copy, line or name from it goes into the repository, a steering file, a test or a commit message.
- **If consent ever comes:** the list could widen the table. The maintainer decides then. Nothing in the build waits for it.
## The bank branch register
- **Address:** https://api.fdic.gov/banks/locations, /institutions, /history
- **Terms:** a federal agency's public data. Its terms page was not read. A copy in a public repository: likely allowed, not confirmed.
- **Read with no key:** plain requests. A request may carry `limit=10000`.
- **Shape:** offices with addresses and positions; institutions with legal names; closings with dates. Read the exact field names from a real response before any code is written.
- **What the matcher searches:** the file of active institutions in the whole country, each with legal name and web address. A tie to a bank with no office in reach of a postcode is still a tie and is reported. Such a bank is not Untied.
- **Known faults:** legal names only, no trade names. In Nevada one bank with 43 branches is held under its parent's name.
- **Reachable and free until 29 Jan 2027?** Not confirmed.
## The credit-union branch file
- **Address:** https://ncua.gov/analysis/credit-union-corporate-call-report-data/quarterly-data
- **Terms:** a federal agency's public data. No terms were asked on download. A copy in a public repository: likely allowed, not confirmed.
- **Read with no key:** a zip of text tables, one per quarter (the research read June 2026).
- **Known faults:** a new file each quarter. The reader must say which quarter it read.
- No credit union is in the table yet, so this file answers nothing. No reader, no download and no terms section for it until one is.
- **Reachable and free until 29 Jan 2027?** Not confirmed.
## The postcode gazetteer
- **Address:** https://www2.census.gov/geo/docs/maps-data/data/gazetteer/
- **Terms:** federal public data. A copy in a public repository: yes by the usual reading, not confirmed.
- **Read with no key:** plain file download. The Census count service asked for a key and is not used.
- **Shape:** one row per postcode area, with the coordinates of its centre.
## Transit timetables: one file in hand, downloaded by Daniel
- **Address:** each agency's own page. In hand: the Regional Transportation Commission of Southern Nevada's file, which serves the Las Vegas valley.
- **Terms:** the agency's developer page gives the data no licence text. Its words: the agency "is now providing data online to allow for community developers to use", and the data is "provided to you free of charge". The general terms name schedules among its content and allow it "for personal, noncommercial use only". Any other use needs the agency's written consent.
- Daniel downloaded the file on 18 Nov 2026 and read both texts in his browser on 25 Nov 2026. **Only he reads an agency's terms and downloads its file. Neither Kiro nor any script Kiro writes downloads a timetable file,** for this agency or any other.
- **The maintainer decided on 25 Nov 2026:**
  - **The file is not public.** `data/timetables/` is never committed. The README says how to obtain the file and where to put it. Trip tests run only where the file is, on his PC.
  - **Trips computed from it may be shown.** `data/derived/trips.json` is committed from the trip's spec on, when the maintainer lets that one file past `.gitignore`. Until then it is not committed. Nothing else under `data/derived/` ever is.
  - No row, stop, trip or time copied from the timetable goes into any other committed file. Tests use made-up timetables. The page and pictures may show a trip's stops, route and times.
  - **The agency is named, in plain text,** as the source: no logo; a text-only link to its website that opens as its own page, never in a frame; and a line that this app is unofficial and not endorsed by, sponsored by or affiliated with the agency.
- **How it reaches the build:** The maintainer puts the file at `data/timetables/<agency>/`. The reader works from that copy. If it is not there, stop and say so.
- **Shape:** the common open timetable format: stops, routes, trips, stop times, calendars (my knowledge of the format, not the research). One real row of each is added here when the reader's spec is written.
- **The research's run:** one service day, Tuesday 24 Nov 2026, leaving at 10:00. Walks as straight lines times 1.3. No street map.
## Rules for all sources
- Every download is cached under `data/cache/`. The app reads the cache and refreshes it on a schedule, never on a user's click. The accounts table and timetable files are not downloads: a person puts them in place.
- At most two requests in flight to one site. Slow down when a site says so. A refusal is final.
- Every figure shown carries its source and the date it was read, on screen and on the printed sheet.
- Nothing about private people is stored. The app holds institutions, branches, accounts and timetables only. It does not keep what a user typed.
- A source that needs an account, a key or payment is not used.
- A row of the accounts table that cannot be tied to an institution is reported as untied. The app does not guess.
