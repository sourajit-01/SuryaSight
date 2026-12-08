"""Build the deterministic, fabricated fixture; no external input is read."""
from pathlib import Path
import csv
import random

YIELDS = (98, 105, 128, 135, 133, 101, 78, 75, 85, 91, 89, 82)
FIXTURE = Path(__file__).parent / "fixtures" / "synthetic.csv"


def create_fixture(path=FIXTURE):
    rng = random.Random(2026)
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(("sample_home", "sample_month", "sample_capacity", "sample_generation", "sample_solar_index"))
        for home in range(40):
            capacity = rng.choice([1.5, 2, 2.5, 3, 4, 5])
            site = rng.uniform(-24, 24)
            for year in (2024, 2025):
                for month, seasonal_yield in enumerate(YIELDS, 1):
                    solar_index = seasonal_yield + site + rng.uniform(-20, 20)
                    generation = capacity * max(0, seasonal_yield + 0.9 * (solar_index - seasonal_yield) + rng.uniform(-5, 5))
                    writer.writerow((f"synth-{home:02}", f"{year}-{month:02}", capacity, f"{generation:.3f}", f"{solar_index:.3f}"))


if __name__ == "__main__":
    create_fixture()
