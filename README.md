# VALTERRA
### Probabilistic Real Estate Valuation & Market Intelligence

VALTERRA is a statistical learning project designed to estimate residential property values through data-driven modeling and probabilistic inference.

Rather than producing simple point estimates, VALTERRA aims to quantify valuation uncertainty, generate prediction intervals, and identify the underlying factors influencing property prices.

The project explores classical statistical learning techniques, including linear regression, regularization, nonlinear modeling, quantile regression, and conformal prediction.

**Core objectives:**
- Develop predictive models for residential property valuation.
- Quantify uncertainty through probabilistic price estimates.
- Analyze relationships between property characteristics and market prices.
- Compare statistical learning algorithms through rigorous experimentation.
- Evaluate model performance, generalization, and calibration.
- Translate statistical research into an interactive valuation application.

**Research focus:** Investigating whether probabilistic statistical learning models can produce more reliable and interpretable property valuations than conventional regression approaches.

**Technology:** Python, NumPy, Pandas, Scikit-learn, Matplotlib, and Streamlit for analysis; Next.js and Leaflet for the interactive dashboard.

VALTERRA bridges statistical theory, empirical research, and practical machine learning engineering.

## Dashboard

The interactive map lives in `frontend/` as a Next.js app.

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Every geocoded place is a marker sized by its listing count and coloured by its median price. Price-range, minimum-bedroom and place-name filters update the map, the place list and the statistics together; selecting a place opens a detail panel with its listings. Addresses that could not be geocoded appear under "Not on the map" instead of being placed arbitrarily.

Data is generated in two steps:

```bash
python3 scripts/geocode_places.py          # fills data/place_coordinates.csv (cached, Nominatim rate-limited)
python3 scripts/build_dashboard_data.py    # writes frontend/data/dashboard.json
```

The geocoder caches every address, including failures, so reruns only look up new addresses. It uses one request per second and a descriptive User-Agent, per the Nominatim usage policy.

## Dataset

`data/Cleaned_Data.csv` contains a cleaned dataset of residential property listings used for modeling property values. Each row describes one listing.

| Column | Description |
| --- | --- |
| `index` | Row identifier (the CSV's unnamed index column) |
| `Address` | Neighborhood or locality name; `other` is used when the address is unspecified |
| `Price` | Listing price in Pakistani Rupees |
| `NoOfBedrooms` | Number of bedrooms |
| `NoOfBathrooms` | Number of bathrooms |
| `AreaSqYards` | Property area in square yards |

The dataset contains 16,849 property listings across 6 columns.

## Repository layout

- `data/Cleaned_Data.csv` — cleaned property listing dataset
- `data/place_coordinates.csv` — cached Nominatim results per address
- `frontend/` — Next.js dashboard (App Router, Leaflet)
- `scripts/geocode_places.py` — address geocoding with caching
- `scripts/build_dashboard_data.py` — aggregates listings into the dashboard JSON
- `LICENSE` — MIT License

## License

This project is released under the MIT License. See [LICENSE](LICENSE) for details.