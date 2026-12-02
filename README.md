# Night Teller

A lookup tool built for households without a bank account or a car, matching low-cost bank accounts with branches reachable on foot or by public transit.

## Input

Provide a US ZIP code.

The included demo uses two Las Vegas ZIP codes: `89169` and `89115`.

## What It Shows

For the entered ZIP code, the tool outputs:

- **Reachable low-cost accounts:** Low-cost bank accounts offered at branches you can walk to or reach by bus.
- **Bank-stated details:** What each bank publishes on its own page for that account, paired with the source link and the date the page was read.
- **Trip to the branch:** Which bus to take, or the walk to get there.
- **Closed branches:** Branches that have shut down appear ~~struck out~~.

## Data Sources

The tool joins four sources together:

- **Eight-bank account table:** Account information compiled directly from each bank's own web pages.
- **Federal bank branch register:** Official listing of bank branches.
- **ZIP code gazetteer:** Geographic reference data for US ZIP codes.
- **City bus timetable:** Local bus schedule data for one city.

## Tests

The tests run with `npm test`, and the acceptance tests run with `npm run accept`.


Research and preparation before the build were done with Claude (Anthropic); the research notes are in `docs/research/`. Kiro wrote all the code.
