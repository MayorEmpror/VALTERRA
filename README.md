# VALTERRA

VALTERRA is a statistical learning project designed to estimate residential property values through data-driven modeling and probabilistic inference.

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
- `LICENSE` — MIT License

## License

This project is released under the MIT License. See [LICENSE](LICENSE) for details.