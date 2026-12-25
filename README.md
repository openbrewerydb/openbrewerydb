# 🍻 Open Brewery DB Dataset

<!-- ALL-CONTRIBUTORS-BADGE:START - Do not remove or modify this section -->
[![All Contributors](https://img.shields.io/badge/all_contributors-89-orange.svg?style=flat-square)](#contributors-)
<!-- ALL-CONTRIBUTORS-BADGE:END -->

![Open Brewery DB Logo](obdb-logo-md.jpg)

This is the open-source dataset for the [Open Brewery DB API](https://www.openbrewerydb.org/) which is served by a [REST API built with Laravel](https://github.com/openbrewerydb/openbrewerydb-laravel-api)

## 🎯 Purpose

Provide an approval-based pipeline to update the dataset and API.

## 🗄 Data Formats

- [CSV - Full Dataset](breweries.csv)
- [JSON](breweries.json)
- [PostgreSQL SQL](breweries.sql)

## 📦 Releases

Versioned snapshots are published as [GitHub Releases](https://github.com/openbrewerydb/openbrewerydb/releases). The version is a [CalVer](https://calver.org/) tag: `vYYYY.MM.DD` is the UTC date the release was tagged, and a same-day re-release appends a counter (`vYYYY.MM.DD.1`).

Each release contains:

- `breweries.csv` / `breweries.json` / `breweries.sql` — the full dataset, one file per format
- `openbrewerydb-vX.zip` — all three formats plus the license
- `openbrewerydb-data-vX.zip` — the `data/` directory: one CSV per country/region, plus the license
- `SHA256SUMS` — checksums of all of the above

The newest files are always available at stable URLs like `https://github.com/openbrewerydb/openbrewerydb/releases/latest/download/breweries.csv`.

To verify a download, put `SHA256SUMS` in the same directory as the files and run:

```sh
sha256sum -c SHA256SUMS
```

## 🚀 Getting Started

1. `git clone git@github.com:openbrewerydb/openbrewerydb.git`
2. `cd openbrewerydb && npm install`

## ⚙️ Scripts

The following npm scripts help maintain and manage the dataset:

### Data Management

- `npm run validate`

  - Validates all CSV files against the JSON Schema
  - Checks for required fields and data format consistency
  - Reports any validation errors that need attention

- `npm run csv:combine`

  - Combines all individual CSV files from country/state-region folders into a single `breweries.csv`
  - Useful when you've made changes to individual state files and need to update the main dataset

- `npm run csv:split`
  - Splits the main `breweries.csv` into separate files by country/state-region
  - Helps maintain organized, manageable data files for each region
  - Creates directories if they don't exist

- `npm run geocode`
  - Previews active US breweries with an address and missing coordinates; no API key, requests, or writes
  - Filter with `-- --state "New York"` and optionally cap the batch with `--limit 200`
  - Apply a batch with `GEOCODIO_API_KEY` set (a root `.env` is loaded automatically) and `-- --state "New York" --apply`
  - Updates only street-level-or-better Geocodio matches with an accuracy score of at least 0.8; unmatched and lower-quality rows remain blank for manual review
  - Writes regional CSVs only after the entire batch succeeds, then requires `npm run workflow:maintain`
  - Uses one Geocodio lookup per selected row and accepts at most 10,000 rows per batch

### Data Generation

- `npm run generate:json`

  - Converts `breweries.csv` into a JSON format (`breweries.json`)
  - Useful for applications that prefer working with JSON data
  - Maintains data consistency across formats

- `npm run generate:sql`

  - Creates PostgreSQL SQL file from `breweries.csv`
  - Includes table creation and data insertion statements
  - Perfect for database implementations

- `npm run generate:stats`

  - Generates comprehensive dataset statistics
  - Shows brewery counts by state/city
  - Displays brewery type distribution
  - Reports data completeness metrics

- `npm run update:readme-stats`
  - Updates the Statistics section in `README.md` with latest data
  - Automatically calculates and formats all statistics
  - Includes last updated timestamp

### Contributor Management

- `npm run contributors:add`

  - Interactive CLI tool to add new contributors
  - Prompts for contributor information and contribution type
  - Updates `.all-contributorsrc` file

- `npm run contributors:check`

  - Verifies if any contributors are missing from the list
  - Helps maintain accurate recognition of all contributors

- `npm run contributors:generate`
  - Updates the Contributors section in `README.md`
  - Generates contributor table with avatars and contribution types

The contributor scripts fetch a pinned `all-contributors-cli` version on demand via `npx` — no install needed.

### Workflow

- `npm run workflow:maintain`
  - Comprehensive maintenance workflow that:
    1. Validates all CSV files
    2. Combines all CSV files into `breweries.csv`, assigning a UUID to any new brewery missing an `id`
    3. Splits back into individual state files
    4. Creates JSON and SQL files
    5. Updates README.md with latest statistics
  - Run this after making any dataset updates

```mermaid
flowchart TB
    contributor([Contributor edits a region file])

    subgraph source ["Source of truth"]
        data[("data/&lt;country&gt;/&lt;region&gt;.csv")]
    end

    validate{"npm run validate<br/>schema check (also runs in CI)"}

    subgraph build ["npm run workflow:maintain"]
        direction TB
        combine["csv:combine<br/>merge + sort by name<br/>assign UUID to new rows"]
        canonical[("breweries.csv")]
        split["csv:split<br/>write normalized rows back"]
        combine --> canonical --> split
    end

    subgraph derived ["Generated artifacts"]
        direction LR
        json[("breweries.json")]
        sql[("breweries.sql")]
        stats["README.md<br/>📊 Statistics"]
    end

    contributor --> data --> validate
    validate -- fail --> contributor
    validate -- pass --> combine
    split --> data
    canonical -- generate:json --> json
    canonical -- generate:sql --> sql
    canonical -- update:readme-stats --> stats
```

## 🤝 Contributing

For information on contributing to this project, please see the [contributing guide](CONTRIBUTING.md) and our [code of conduct](CODE_OF_CONDUCT.md).

1. Fork the repository
2. Add or update breweries in the CSV (Excel, Google Sheets)
3. Submit a Pull Request
4. For brewery changes, personally check each change in the bot's **Human verification** comment and react 👍 after checking them all, or 👎 if something looks wrong; see the [contributing guide](CONTRIBUTING.md#human-verification-checklist) for details

### Tips

First and foremost, don't worry about messing up! 🙂 Thank you so much for contributing! 🙌

- CSVs are organized by `data/[country]/[state_province]`
- Required fields/columns: `name`, `brewery_type`, `city`, `state_province`, and `country`
- When adding a brewery, do not include an `id`. This will be created after review.
- Please either add to `breweries.csv` (preferred if adding breweries for a new country) or the individual state/province CSV file. Adding to both at the same time may introduce duplicates/errors.

## 👾 Community

- [Join the Newsletter](http://eepurl.com/dBjS0j)
- [Join the Discord](https://discord.gg/3G3syaD)

## 📫 Feedback

Any feedback, please [email me](mailto:chris@openbrewerydb.org).

Cheers! 🍻

## 🔧 Requirements

- Node.js v26 or higher
- npm package manager
- Git

## 📚 Data Schema

Each brewery entry contains the following fields:

| Field          | Type   | Description                                      | Required |
| -------------- | ------ | ------------------------------------------------ | -------- |
| id             | String | Unique identifier                                | Yes      |
| name           | String | Name of the brewery                              | Yes      |
| brewery_type   | String | Type of brewery (micro, regional, brewpub, etc.) | Yes      |
| address_1      | String | Street address                                   | No       |
| address_2      | String | Additional address information                   | No       |
| address_3      | String | Additional address information                   | No       |
| city           | String | City                                             | Yes      |
| state_province | String | State/Province                                   | Yes      |
| postal_code    | String | Postal code                                      | No       |
| country        | String | Country                                          | Yes      |
| longitude      | String | Decimal longitude coordinate                     | No       |
| latitude       | String | Decimal latitude coordinate                      | No       |
| phone          | String | Phone number                                     | No       |
| website_url    | String | Website URL                                      | No       |

## 📖 Usage Examples

### Python

```python
import pandas as pd

# Read CSV
breweries_df = pd.read_csv('breweries.csv')

# Filter by state
california_breweries = breweries_df[breweries_df['state_province'] == 'California']
```

### JavaScript/Node.js

```javascript
const fs = require("fs");

// Read JSON
const breweries = JSON.parse(fs.readFileSync("breweries.json", "utf8"));

// Filter by type
const microBreweries = breweries.filter((b) => b.brewery_type === "micro");
```

### SQL

```sql
-- After importing breweries.sql
SELECT name, city, state_province
FROM breweries
WHERE brewery_type = 'brewpub'
ORDER BY state_province, city;
```

## 🚢 Publishing a release (maintainers)

Versioning is CalVer over UTC (see [Releases](#-releases)). Releases are triggered manually:

1. Merge PRs. Community members submit new breweries or updates via pull requests; changes are validated, personally verified by the pull request author through the human-verification contract, and reviewed by a maintainer.
2. On the default branch, run `npm run workflow:maintain`, then commit and push.
3. Optional preview:
   - `npm run release:tag -- --dry-run` runs all checks and prints the tag that would be created.
   - `npm run release:build -- HEAD` builds `dist/` and `release-notes.md` locally for inspection.
4. Run `npm run release:tag`. It refuses if the tree is dirty, you are not on the default branch, HEAD is behind origin, or generated files are stale.
5. Watch the Actions run, then check the Release page for the assets and notes.
6. (Manual for now) Update the API with the new data.

Notes:

- Never move or re-tag a published release. If a release is wrong, publish a new one with a `.1` suffix.
- Tags must be annotated (`git tag -a`), so do not create release tags from the web UI.

## Contributors ✨

Thanks goes to these wonderful people ([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://theputnams.net/mike/"><img src="https://avatars3.githubusercontent.com/u/213371?v=4?s=100" width="100px;" alt="Mike Putnam"/><br /><sub><b>Mike Putnam</b></sub></a><br /><a href="#data-mikeputnam" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://andrewbarber.me/"><img src="https://avatars0.githubusercontent.com/u/135927?v=4?s=100" width="100px;" alt="Andrew A. Barber"/><br /><sub><b>Andrew A. Barber</b></sub></a><br /><a href="#data-AndrewBarber" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://www.therearefourmics.com/"><img src="https://avatars2.githubusercontent.com/u/39307371?v=4?s=100" width="100px;" alt="Jason Allen"/><br /><sub><b>Jason Allen</b></sub></a><br /><a href="#data-jallend1" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Juicob"><img src="https://avatars1.githubusercontent.com/u/68080175?v=4?s=100" width="100px;" alt="Juicob"/><br /><sub><b>Juicob</b></sub></a><br /><a href="#data-Juicob" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/wkarney"><img src="https://avatars0.githubusercontent.com/u/35663282?v=4?s=100" width="100px;" alt="Will Karnasiewicz"/><br /><sub><b>Will Karnasiewicz</b></sub></a><br /><a href="#data-wkarney" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://dvavs.github.io/"><img src="https://avatars0.githubusercontent.com/u/49594473?v=4?s=100" width="100px;" alt="Dylan T. Vavra"/><br /><sub><b>Dylan T. Vavra</b></sub></a><br /><a href="#data-dvavs" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/amadisonm1209"><img src="https://avatars0.githubusercontent.com/u/44384309?v=4?s=100" width="100px;" alt="Madison Martinez"/><br /><sub><b>Madison Martinez</b></sub></a><br /><a href="#data-amadisonm1209" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/danieleremchuk"><img src="https://avatars0.githubusercontent.com/u/50344935?v=4?s=100" width="100px;" alt="Daniel Eremchuk"/><br /><sub><b>Daniel Eremchuk</b></sub></a><br /><a href="#data-danieleremchuk" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/alexchong"><img src="https://avatars2.githubusercontent.com/u/18007017?v=4?s=100" width="100px;" alt="Alex Chong"/><br /><sub><b>Alex Chong</b></sub></a><br /><a href="#data-alexchong" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.jackofalladmins.com/"><img src="https://avatars0.githubusercontent.com/u/19848610?v=4?s=100" width="100px;" alt="Matt S"/><br /><sub><b>Matt S</b></sub></a><br /><a href="#data-MStewGT" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.linkedin.com/in/samuel-rusher/"><img src="https://avatars3.githubusercontent.com/u/55074718?v=4?s=100" width="100px;" alt="Samuel Rusher"/><br /><sub><b>Samuel Rusher</b></sub></a><br /><a href="#data-srusher" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/EACaraway"><img src="https://avatars1.githubusercontent.com/u/71463301?v=4?s=100" width="100px;" alt="Evan Caraway"/><br /><sub><b>Evan Caraway</b></sub></a><br /><a href="#data-EACaraway" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/tylerkkp"><img src="https://avatars0.githubusercontent.com/u/30785626?v=4?s=100" width="100px;" alt="Tyler K Kuromiya Parker"/><br /><sub><b>Tyler K Kuromiya Parker</b></sub></a><br /><a href="#data-tylerkkp" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kendellmendoza"><img src="https://avatars.githubusercontent.com/u/32558172?v=4?s=100" width="100px;" alt="kendellmendoza"/><br /><sub><b>kendellmendoza</b></sub></a><br /><a href="#data-kendellmendoza" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Johnnyk737"><img src="https://avatars.githubusercontent.com/u/20580717?v=4?s=100" width="100px;" alt="Johnnyk737"/><br /><sub><b>Johnnyk737</b></sub></a><br /><a href="#data-Johnnyk737" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/jameshschuler"><img src="https://avatars.githubusercontent.com/u/41769529?v=4?s=100" width="100px;" alt="James Schuler"/><br /><sub><b>James Schuler</b></sub></a><br /><a href="#data-jameshschuler" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/cleif"><img src="https://avatars.githubusercontent.com/u/6209424?v=4?s=100" width="100px;" alt="Creighton Leif"/><br /><sub><b>Creighton Leif</b></sub></a><br /><a href="#data-cleif" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/vitaly-t"><img src="https://avatars.githubusercontent.com/u/5108906?v=4?s=100" width="100px;" alt="Vitaly Tomilov"/><br /><sub><b>Vitaly Tomilov</b></sub></a><br /><a href="https://github.com/openbrewerydb/openbrewerydb/commits?author=vitaly-t" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kylescudder"><img src="https://avatars.githubusercontent.com/u/74150974?v=4?s=100" width="100px;" alt="Kyle Scudder"/><br /><sub><b>Kyle Scudder</b></sub></a><br /><a href="#data-kylescudder" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://chrisjmears.com/"><img src="https://avatars.githubusercontent.com/u/96110?v=4?s=100" width="100px;" alt="Chris Mears"/><br /><sub><b>Chris Mears</b></sub></a><br /><a href="#question-chrisjm" title="Answering Questions">💬</a> <a href="https://github.com/openbrewerydb/openbrewerydb/commits?author=chrisjm" title="Code">💻</a> <a href="#data-chrisjm" title="Data">🔣</a> <a href="#maintenance-chrisjm" title="Maintenance">🚧</a> <a href="#projectManagement-chrisjm" title="Project Management">📆</a> <a href="#tool-chrisjm" title="Tools">🔧</a> <a href="#tutorial-chrisjm" title="Tutorials">✅</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/donkeyslaps"><img src="https://avatars.githubusercontent.com/u/91644699?v=4?s=100" width="100px;" alt="donkeyslaps"/><br /><sub><b>donkeyslaps</b></sub></a><br /><a href="#data-donkeyslaps" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://deciphermiddleware.blogspot.com/"><img src="https://avatars.githubusercontent.com/u/30888879?v=4?s=100" width="100px;" alt="Pranav Davar"/><br /><sub><b>Pranav Davar</b></sub></a><br /><a href="#tool-cipherwizard9" title="Tools">🔧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ahbarrozo"><img src="https://avatars.githubusercontent.com/u/36050690?v=4?s=100" width="100px;" alt="Alexandre Hernandes Barrozo"/><br /><sub><b>Alexandre Hernandes Barrozo</b></sub></a><br /><a href="#data-ahbarrozo" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Resten1497"><img src="https://avatars.githubusercontent.com/u/19689492?v=4?s=100" width="100px;" alt="Resten"/><br /><sub><b>Resten</b></sub></a><br /><a href="#data-Resten1497" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://matthiggins.dev/"><img src="https://avatars.githubusercontent.com/u/8033424?v=4?s=100" width="100px;" alt="Matt Higgins"/><br /><sub><b>Matt Higgins</b></sub></a><br /><a href="#data-vextor22" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://alexjustesen.com/"><img src="https://avatars.githubusercontent.com/u/1144087?v=4?s=100" width="100px;" alt="Alex Justesen"/><br /><sub><b>Alex Justesen</b></sub></a><br /><a href="#data-alexjustesen" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.binarydolphin.com/"><img src="https://avatars.githubusercontent.com/u/4139590?v=4?s=100" width="100px;" alt="Craig Kelly"/><br /><sub><b>Craig Kelly</b></sub></a><br /><a href="#data-CraigKelly" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://rewak.pl/"><img src="https://avatars.githubusercontent.com/u/10898728?v=4?s=100" width="100px;" alt="Krzysztof Rewak"/><br /><sub><b>Krzysztof Rewak</b></sub></a><br /><a href="#data-krzysztofrewak" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://johnbaumert.com/"><img src="https://avatars.githubusercontent.com/u/36886175?v=4?s=100" width="100px;" alt="John Baumert"/><br /><sub><b>John Baumert</b></sub></a><br /><a href="#data-baumertjohn" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/phortysiks"><img src="https://avatars.githubusercontent.com/u/25803180?v=4?s=100" width="100px;" alt="Charlie Cox"/><br /><sub><b>Charlie Cox</b></sub></a><br /><a href="#data-phortysiks" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/milsman2"><img src="https://avatars.githubusercontent.com/u/72627575?v=4?s=100" width="100px;" alt="Miles Kane"/><br /><sub><b>Miles Kane</b></sub></a><br /><a href="#data-milsman2" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/anthonylaflamme"><img src="https://avatars.githubusercontent.com/u/4626172?v=4?s=100" width="100px;" alt="Anthony Laflamme"/><br /><sub><b>Anthony Laflamme</b></sub></a><br /><a href="https://github.com/openbrewerydb/openbrewerydb/commits?author=anthonylaflamme" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Schurlo"><img src="https://avatars.githubusercontent.com/u/124918466?v=4?s=100" width="100px;" alt="Georg Engelsmann"/><br /><sub><b>Georg Engelsmann</b></sub></a><br /><a href="#data-Schurlo" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/solidocean007"><img src="https://avatars.githubusercontent.com/u/106035937?v=4?s=100" width="100px;" alt="Clinton Williams"/><br /><sub><b>Clinton Williams</b></sub></a><br /><a href="#data-solidocean007" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/buzzamus"><img src="https://avatars.githubusercontent.com/u/15583028?v=4?s=100" width="100px;" alt="Brent Busby"/><br /><sub><b>Brent Busby</b></sub></a><br /><a href="#data-buzzamus" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kenster89"><img src="https://avatars.githubusercontent.com/u/32558172?v=4?s=100" width="100px;" alt="kenster89"/><br /><sub><b>kenster89</b></sub></a><br /><a href="#data-kenster89" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/sadilet"><img src="https://avatars.githubusercontent.com/u/20108793?v=4?s=100" width="100px;" alt="Adilet Sarsembayev"/><br /><sub><b>Adilet Sarsembayev</b></sub></a><br /><a href="#data-sadilet" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://blog.deciphermiddleware.in/"><img src="https://avatars.githubusercontent.com/u/30888879?v=4?s=100" width="100px;" alt="Pranav Davar"/><br /><sub><b>Pranav Davar</b></sub></a><br /><a href="#data-pranav-davar" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/b-mc2"><img src="https://avatars.githubusercontent.com/u/78936105?v=4?s=100" width="100px;" alt="b-mc2"/><br /><sub><b>b-mc2</b></sub></a><br /><a href="#data-b-mc2" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/nicole440"><img src="https://avatars.githubusercontent.com/u/111709554?v=4?s=100" width="100px;" alt="Nicole"/><br /><sub><b>Nicole</b></sub></a><br /><a href="#data-nicole440" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://www.reenhanced.com/"><img src="https://avatars.githubusercontent.com/u/602226?v=4?s=100" width="100px;" alt="Nicholas Hance"/><br /><sub><b>Nicholas Hance</b></sub></a><br /><a href="#data-nhance" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Jocce-Nilsson"><img src="https://avatars.githubusercontent.com/u/59723488?v=4?s=100" width="100px;" alt="Joachim Nilsson"/><br /><sub><b>Joachim Nilsson</b></sub></a><br /><a href="#data-Jocce-Nilsson" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://alejandrolopezrocha.com/"><img src="https://avatars.githubusercontent.com/u/8307263?v=4?s=100" width="100px;" alt="Alejandro Lopez Rocha"/><br /><sub><b>Alejandro Lopez Rocha</b></sub></a><br /><a href="#data-alrocha" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/zshapleigh"><img src="https://avatars.githubusercontent.com/u/816109?v=4?s=100" width="100px;" alt="zshapleigh"/><br /><sub><b>zshapleigh</b></sub></a><br /><a href="#data-zshapleigh" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Stormalias"><img src="https://avatars.githubusercontent.com/u/44340476?v=4?s=100" width="100px;" alt="Praval Visvanath"/><br /><sub><b>Praval Visvanath</b></sub></a><br /><a href="#data-Stormalias" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://johnhenryward.me/"><img src="https://avatars.githubusercontent.com/u/43694168?v=4?s=100" width="100px;" alt="JohnHenry"/><br /><sub><b>JohnHenry</b></sub></a><br /><a href="#data-JohnHenry-Ward" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Jose-Alfredo-Garcia"><img src="https://avatars.githubusercontent.com/u/68479370?v=4?s=100" width="100px;" alt="Alfredo Garcia"/><br /><sub><b>Alfredo Garcia</b></sub></a><br /><a href="#data-Jose-Alfredo-Garcia" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Qerewe"><img src="https://avatars.githubusercontent.com/u/20256930?v=4?s=100" width="100px;" alt="Qerewe"/><br /><sub><b>Qerewe</b></sub></a><br /><a href="#data-Qerewe" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://portfolio.nathan-peters.me/"><img src="https://avatars.githubusercontent.com/u/77593152?v=4?s=100" width="100px;" alt="Nathan Peters"/><br /><sub><b>Nathan Peters</b></sub></a><br /><a href="#data-nathanpeters8" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="http://www.eonjava.com/"><img src="https://avatars.githubusercontent.com/u/173938?v=4?s=100" width="100px;" alt="Erich Cervantez"/><br /><sub><b>Erich Cervantez</b></sub></a><br /><a href="#data-erichcervantez" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/epikkoder"><img src="https://avatars.githubusercontent.com/u/20148265?v=4?s=100" width="100px;" alt="Ronald Sahagun"/><br /><sub><b>Ronald Sahagun</b></sub></a><br /><a href="#data-epikkoder" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/gregwilson42"><img src="https://avatars.githubusercontent.com/u/132391327?v=4?s=100" width="100px;" alt="Greg W."/><br /><sub><b>Greg W.</b></sub></a><br /><a href="#data-gregwilson42" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/davidaholm"><img src="https://avatars.githubusercontent.com/u/4689571?v=4?s=100" width="100px;" alt="David Holm"/><br /><sub><b>David Holm</b></sub></a><br /><a href="#data-davidaholm" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/sadilett"><img src="https://avatars.githubusercontent.com/u/195586942?v=4?s=100" width="100px;" alt="sadilett"/><br /><sub><b>sadilett</b></sub></a><br /><a href="#data-sadilett" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/RyanMallette"><img src="https://avatars.githubusercontent.com/u/13306840?v=4?s=100" width="100px;" alt="Ryan Mallette"/><br /><sub><b>Ryan Mallette</b></sub></a><br /><a href="#data-RyanMallette" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://chriscondreay.github.io/condreaychris/"><img src="https://avatars.githubusercontent.com/u/76202959?v=4?s=100" width="100px;" alt="Chris Condreay"/><br /><sub><b>Chris Condreay</b></sub></a><br /><a href="#data-chriscondreay" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Wi5ARD"><img src="https://avatars.githubusercontent.com/u/42097753?v=4?s=100" width="100px;" alt="Wi5ARD"/><br /><sub><b>Wi5ARD</b></sub></a><br /><a href="#data-Wi5ARD" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://jpbulman.com/"><img src="https://avatars.githubusercontent.com/u/12652192?v=4?s=100" width="100px;" alt="JP Bulman"/><br /><sub><b>JP Bulman</b></sub></a><br /><a href="#data-jpbulman" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/sarakaneki"><img src="https://avatars.githubusercontent.com/u/115870918?v=4?s=100" width="100px;" alt="Sara"/><br /><sub><b>Sara</b></sub></a><br /><a href="#data-sarakaneki" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://seanwp.pythonanywhere.com/"><img src="https://avatars.githubusercontent.com/u/133682090?v=4?s=100" width="100px;" alt="Sean"/><br /><sub><b>Sean</b></sub></a><br /><a href="#data-SeanRVACode" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://theclouddevopslearningblog.com/"><img src="https://avatars.githubusercontent.com/u/4686123?v=4?s=100" width="100px;" alt="Simon"/><br /><sub><b>Simon</b></sub></a><br /><a href="#data-simonmackinnon" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/willkrakow"><img src="https://avatars.githubusercontent.com/u/17362961?v=4?s=100" width="100px;" alt="willkrakow"/><br /><sub><b>willkrakow</b></sub></a><br /><a href="#data-willkrakow" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/CharlRitter"><img src="https://avatars.githubusercontent.com/u/13846799?v=4?s=100" width="100px;" alt="Charl Ritter"/><br /><sub><b>Charl Ritter</b></sub></a><br /><a href="#data-CharlRitter" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/zingi"><img src="https://avatars.githubusercontent.com/u/9286499?v=4?s=100" width="100px;" alt="Aaron Zingerle"/><br /><sub><b>Aaron Zingerle</b></sub></a><br /><a href="#data-zingi" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Ndawson15"><img src="https://avatars.githubusercontent.com/u/6465674?v=4?s=100" width="100px;" alt="Noah Dawson"/><br /><sub><b>Noah Dawson</b></sub></a><br /><a href="#data-Ndawson15" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/jctopping"><img src="https://avatars.githubusercontent.com/u/163754356?v=4?s=100" width="100px;" alt="jctopping"/><br /><sub><b>jctopping</b></sub></a><br /><a href="#data-jctopping" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://fabiovitalba.github.io/"><img src="https://avatars.githubusercontent.com/u/3830362?v=4?s=100" width="100px;" alt="Fabio Vitalba"/><br /><sub><b>Fabio Vitalba</b></sub></a><br /><a href="#data-fabiovitalba" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/dustinb"><img src="https://avatars.githubusercontent.com/u/1167912?v=4?s=100" width="100px;" alt="Dustin Butler"/><br /><sub><b>Dustin Butler</b></sub></a><br /><a href="#data-dustinb" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/BruddahChrispy"><img src="https://avatars.githubusercontent.com/u/3619514?v=4?s=100" width="100px;" alt="BruddahChrispy"/><br /><sub><b>BruddahChrispy</b></sub></a><br /><a href="#data-BruddahChrispy" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://pirxpilot.me/"><img src="https://avatars.githubusercontent.com/u/3240?v=4?s=100" width="100px;" alt="Damian Krzeminski"/><br /><sub><b>Damian Krzeminski</b></sub></a><br /><a href="https://github.com/openbrewerydb/openbrewerydb/commits?author=pirxpilot" title="Code">💻</a> <a href="#data-pirxpilot" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/mathewhaug"><img src="https://avatars.githubusercontent.com/u/155565721?v=4?s=100" width="100px;" alt="mathewhaug"/><br /><sub><b>mathewhaug</b></sub></a><br /><a href="#data-mathewhaug" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kpomer"><img src="https://avatars.githubusercontent.com/u/25374403?v=4?s=100" width="100px;" alt="Kevin Pomer"/><br /><sub><b>Kevin Pomer</b></sub></a><br /><a href="#data-kpomer" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/lglasbergen"><img src="https://avatars.githubusercontent.com/u/3315075?v=4?s=100" width="100px;" alt="Laurens Glasbergen"/><br /><sub><b>Laurens Glasbergen</b></sub></a><br /><a href="#data-lglasbergen" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/natebru"><img src="https://avatars.githubusercontent.com/u/1214808?v=4?s=100" width="100px;" alt="Nate"/><br /><sub><b>Nate</b></sub></a><br /><a href="#data-natebru" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Reider1313"><img src="https://avatars.githubusercontent.com/u/288641639?v=4?s=100" width="100px;" alt="Reid Z"/><br /><sub><b>Reid Z</b></sub></a><br /><a href="#data-Reider1313" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/CrepuscularCremini"><img src="https://avatars.githubusercontent.com/u/101598531?v=4?s=100" width="100px;" alt="Brenn Anderson-Gregson"/><br /><sub><b>Brenn Anderson-Gregson</b></sub></a><br /><a href="#data-CrepuscularCremini" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/gorgobacka"><img src="https://avatars.githubusercontent.com/u/10488441?v=4?s=100" width="100px;" alt="Thomas Brockmöller"/><br /><sub><b>Thomas Brockmöller</b></sub></a><br /><a href="#data-gorgobacka" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://vtbassmatt.com/"><img src="https://avatars.githubusercontent.com/u/714283?v=4?s=100" width="100px;" alt="Matt Cooper"/><br /><sub><b>Matt Cooper</b></sub></a><br /><a href="#data-vtbassmatt" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/magnorthbrewing-afk"><img src="https://avatars.githubusercontent.com/u/265677524?v=4?s=100" width="100px;" alt="magnorthbrewing-afk"/><br /><sub><b>magnorthbrewing-afk</b></sub></a><br /><a href="#data-magnorthbrewing-afk" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/obcbeer"><img src="https://avatars.githubusercontent.com/u/273306610?v=4?s=100" width="100px;" alt="obcbeer"/><br /><sub><b>obcbeer</b></sub></a><br /><a href="#data-obcbeer" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/andre2694"><img src="https://avatars.githubusercontent.com/u/10052804?v=4?s=100" width="100px;" alt="André Faustino"/><br /><sub><b>André Faustino</b></sub></a><br /><a href="#data-andre2694" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/cmedfisch"><img src="https://avatars.githubusercontent.com/u/143546975?v=4?s=100" width="100px;" alt="Colin Medfisch"/><br /><sub><b>Colin Medfisch</b></sub></a><br /><a href="#data-cmedfisch" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/hendrik-ro"><img src="https://avatars.githubusercontent.com/u/258934795?v=4?s=100" width="100px;" alt="Hendrik Röttgers"/><br /><sub><b>Hendrik Röttgers</b></sub></a><br /><a href="#data-hendrik-ro" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/UPB-FLL"><img src="https://avatars.githubusercontent.com/u/271365895?v=4?s=100" width="100px;" alt="JBDoesStuff"/><br /><sub><b>JBDoesStuff</b></sub></a><br /><a href="#data-UPB-FLL" title="Data">🔣</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/k-kreitzer"><img src="https://avatars.githubusercontent.com/u/57009336?v=4?s=100" width="100px;" alt="k-kreitzer"/><br /><sub><b>k-kreitzer</b></sub></a><br /><a href="#data-k-kreitzer" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/nlbrouwerij"><img src="https://avatars.githubusercontent.com/u/342081418?v=4?s=100" width="100px;" alt="nlbrouwerij"/><br /><sub><b>nlbrouwerij</b></sub></a><br /><a href="#data-nlbrouwerij" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/vlookup"><img src="https://avatars.githubusercontent.com/u/7464196?v=4?s=100" width="100px;" alt="Patrick Wheeler"/><br /><sub><b>Patrick Wheeler</b></sub></a><br /><a href="#data-vlookup" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://www.hoerold.de/"><img src="https://avatars.githubusercontent.com/u/196336?v=4?s=100" width="100px;" alt="Oliver Hörold"/><br /><sub><b>Oliver Hörold</b></sub></a><br /><a href="#data-omphteliba" title="Data">🔣</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://andrbzz.substack.com/"><img src="https://avatars.githubusercontent.com/u/11338226?v=4?s=100" width="100px;" alt="Andrea Bozzo"/><br /><sub><b>Andrea Bozzo</b></sub></a><br /><a href="#data-AndreaBozzo" title="Data">🔣</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind welcome!

## 📊 Statistics

> Last updated: 2026-12-25

### Overview
- Total Breweries: 12,869
- Data Completeness: 81.0%

### 🏛 Top 10 States by Brewery Count
| State | Count |
|-------|-------|
| California | 919 |
| Bayern | 598 |
| Washington | 530 |
| Colorado | 450 |
| New York | 421 |
| Pennsylvania | 379 |
| Michigan | 375 |
| Texas | 353 |
| Florida | 313 |
| North Carolina | 311 |

### 🍺 Brewery Types Distribution
| Type | Count | Percentage |
|------|--------|------------|
| micro | 6,304 | 49.0% |
| brewpub | 3,951 | 30.7% |
| closed | 714 | 5.5% |
| contract | 630 | 4.9% |
| planning | 615 | 4.8% |
| regional | 233 | 1.8% |
| large | 143 | 1.1% |
| taproom | 104 | 0.8% |
| proprietor | 67 | 0.5% |
| bar | 46 | 0.4% |
| nano | 40 | 0.3% |
| beergarden | 11 | 0.1% |
| cidery | 11 | 0.1% |

### 🌆 Top 10 Cities by Brewery Count
| City | Count |
|------|--------|
| Seattle, Washington | 95 |
| Denver, Colorado | 92 |
| San Diego, California | 91 |
| Portland, Oregon | 86 |
| Chicago, Illinois | 64 |
| Toronto, Ontario | 53 |
| Austin, Texas | 49 |
| Berlin, Berlin | 41 |
| Houston, Texas | 40 |
| Minneapolis, Minnesota | 40 |

### 🌍 By Country
| Country | Count | Percentage |
|---------|------------|------------|
| United States | 8,470 | 65.8% |
| Germany | 1,447 | 11.2% |
| Netherlands | 841 | 6.5% |
| Australia | 514 | 4.0% |
| Belgium | 478 | 3.7% |
| Canada | 283 | 2.2% |
| New Zealand | 243 | 1.9% |
| South Africa | 104 | 0.8% |
| Portugal | 72 | 0.6% |
| Ireland | 70 | 0.5% |
| Finland | 68 | 0.5% |
| England | 62 | 0.5% |
| South Korea | 62 | 0.5% |
| Sweden | 36 | 0.3% |
| Poland | 34 | 0.3% |
| Singapore | 33 | 0.3% |
| Austria | 15 | 0.1% |
| Japan | 10 | 0.1% |
| Scotland | 10 | 0.1% |
| Bahamas | 4 | 0.0% |
| Italy | 4 | 0.0% |
| Bermuda | 3 | 0.0% |
| France | 3 | 0.0% |
| Isle of Man | 2 | 0.0% |
| Ukraine | 1 | 0.0% |

### 📋 Data Completeness by Field
| Field | Completeness |
|-------|-------------|
| name | 100.0% |
| brewery_type | 100.0% |
| city | 100.0% |
| state_province | 100.0% |
| postal_code | 100.0% |
| country | 100.0% |
| address_1 | 94.0% |
| website_url | 89.0% |
| longitude | 88.0% |
| latitude | 88.0% |
| phone | 87.0% |
| address_2 | 3.0% |
| address_3 | 0.0% |
