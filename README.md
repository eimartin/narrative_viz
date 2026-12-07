# Can New Developers Make a Standout Game on Steam?

A one-page narrative visualization built with D3. It asks if Steam's most popular games come from
established developers or from first-timers. It is a four-step slideshow: an animated line chart of Steam releases
over time, a histogram, a set of 100% stacked bars, and an interactive Sankey diagram.

By Emma Martin and Raphael Allusson.

## Data

Davis, N. (2019). *Steam Store Games (Clean dataset)* [Data Set]. Kaggle.
https://www.kaggle.com/datasets/nikdavis/steam-store-games/

The page uses only `steam.csv` from that dataset (27,075 games, collected May 2019). A zipped copy is in
`raw data/steam.csv.zip`.

## Run it

You need Python 3 and an internet connection (D3 loads from a CDN).

The page loads its data with `fetch`, so it won't work if you open `index.html` by double-clicking it.
Start a local server from this folder instead:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Rebuild the data (optional)

The four files in `data/` are already generated. To recreate them from the raw CSV:

```bash
pip install pandas
python scripts/prep_data.py "raw data/steam.csv.zip" data
```

pandas reads the zip directly. The script runs nine checks against the numbers quoted on the page and should
print `OK` nine times. If any check fails, the definitions have changed. The docstring at the top of
`prep_data.py` lists every definition.

## Key definitions

- **Developer:** the first developer listed for a game.
- **Release order:** where a game falls among its developer's games on Steam, by release date
  (1 = first game). Same-day ties are broken by dataset order.
- **Most-owned games:** 1 million+ owners (the lower end of SteamSpy's owner range).
- **Most-played games:** 20+ hours average playtime. A playtime of 0 means no data, not zero hours.
- **Highest-rated games:** at least 95% positive reviews with at least 500 reviews.
- **Price:** the original (non-sale) price in pounds (GBP) when the data was collected.
- **Releases per month:** games in the dataset whose release date falls in that month. The chart shows
  the actual monthly count as a faint line and a rolling (centered) 3-month average as a dark line. The chart covers January 2006 to December 2018; 2019 is left out because the data ends in
  May 2019.

## Files

```
index.html          page text and layout
css/style.css       all styling
js/main.js          loads the data and draws each chart
js/releases.js      step 1: animated releases per month, 2006–2018, with play / speed / slider controls
js/histogram.js     step 2: developers by number of games
js/composition.js   step 3: release-order mix of all games vs. the most popular games
js/sankey.js        step 4: release order → price → playtime
js/stepper.js       Back / Next and arrow-key navigation
js/tooltip.js       shared tooltip (mouse and keyboard)
js/theme.js         shared colors and number formats
scripts/prep_data.py  turns steam.csv into the JSON files in data/
data/               generated JSON (releases, histogram, composition, sankey)
raw data/           the source CSV, zipped
```

## Sources for the Steam policy dates

The release chart marks two Steam policy changes:

- Valve Corporation. (2012, August 30). *Valve launches Steam Greenlight* [Press release]. Steam.
  https://store.steampowered.com/oldnews/8761
- Valve Corporation. (2017, June 6). Closing Greenlight today, Steam Direct launches June 13. *Steam News*.
  https://steamcommunity.com/games/593110/announcements/detail/1265922321514182595

## Other references

- SteamDB. (n.d.). *Steam game release summary by year*. Retrieved December 2026, from
  https://steamdb.info/stats/releases/

## Libraries

- [D3 v7](https://d3js.org)
- [d3-sankey 0.12.3](https://github.com/d3/d3-sankey)

Both load from a CDN in `index.html`, so there is nothing to install for the page itself.
