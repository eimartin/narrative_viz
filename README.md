# Can New Developers Make a Standout Game on Steam?

A one-page narrative visualization built with D3. It asks if Steam's most popular games come from
established developers or from first-timers. It has three visualizations: a histogram, a set of 100% stacked bars,
and an interactive Sankey diagram.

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

The three files in `data/` are already generated. To recreate them from the raw CSV:

```bash
pip install pandas
python scripts/prep_data.py "raw data/steam.csv.zip" data
```

pandas reads the zip directly. The script runs eight checks against the numbers quoted on the page and should
print `OK` eight times. If any check fails, the definitions have changed. The docstring at the top of
`prep_data.py` lists every definition.

## Key definitions

- **Developer:** the first developer listed for a game.
- **Release order:** where a game falls among its developer's games on Steam, by release date
  (1 = first game). Same-day ties are broken by dataset order.
- **Most-owned games:** 1 million+ owners (the lower end of SteamSpy's owner range).
- **Most-played games:** 20+ hours average playtime. A playtime of 0 means no data, not zero hours.
- **Highest-rated games:** at least 95% positive reviews with at least 500 reviews.
- **Price:** the original (non-sale) price in pounds (GBP) when the data was collected.

## Files

```
index.html          page text and layout
css/style.css       all styling
js/main.js          loads the data and draws each chart
js/histogram.js     step 1: developers by number of games
js/composition.js   step 2: release-order mix of all games vs. the most popular games
js/sankey.js        step 3: release order → price → playtime
js/stepper.js       Back / Next and arrow-key navigation
js/tooltip.js       shared tooltip (mouse and keyboard)
js/theme.js         shared colors and number formats
scripts/prep_data.py  turns steam.csv into the JSON files in data/
data/               generated JSON (histogram, composition, sankey)
raw data/           the source CSV, zipped
```

## Libraries

- [D3 v7](https://d3js.org)
- [d3-sankey 0.12.3](https://github.com/d3/d3-sankey)

Both load from a CDN in `index.html`, so there is nothing to install for the page itself.
