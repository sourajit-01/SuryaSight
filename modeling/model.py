"""CSV validation, leakage-controlled fitting, evaluation and synthetic prediction."""
from dataclasses import dataclass
from pathlib import Path
import json
import re

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import GroupShuffleSplit

REQUIRED = {"household", "month", "capacity_kw", "generation_kwh"}
OPTIONAL = {"irradiance"}
MODEL_VERSION = "seasonal-ridge-v1"


def load_rows(csv_path, mapping_path):
    mapping = json.loads(Path(mapping_path).read_text(encoding="utf-8"))
    if not isinstance(mapping, dict) or not REQUIRED <= set(mapping) <= REQUIRED | OPTIONAL:
        raise ValueError("Map every required field and only supported optional fields.")
    if any(not isinstance(v, str) or not v.strip() for v in mapping.values()):
        raise ValueError("Each mapping value must be a non-empty input column name.")
    if len(set(mapping.values())) != len(mapping):
        raise ValueError("Mapped fields must use distinct input columns.")
    raw = pd.read_csv(csv_path, usecols=list(mapping.values()), dtype={mapping["household"]: "string"})
    rows = raw.rename(columns={source: field for field, source in mapping.items()})
    rows["household"] = rows.household.str.strip()
    if rows.household.isna().any() or rows.household.eq("").any():
        raise ValueError("Household identifiers must be present.")
    date_strings = rows.month.astype("string")
    if not date_strings.str.fullmatch(r"\d{4}-\d{2}", na=False).all():
        raise ValueError("Month values must be YYYY-MM.")
    rows["month"] = pd.to_datetime(date_strings, format="%Y-%m", errors="raise")
    if rows.duplicated(["household", "month"]).any():
        raise ValueError("Expected one observation per household per month.")
    for field in ("capacity_kw", "generation_kwh", "irradiance"):
        if field in rows:
            rows[field] = pd.to_numeric(rows[field], errors="coerce")
            if not np.isfinite(rows[field]).all() or rows[field].lt(0).any():
                raise ValueError(f"{field} must be finite and non-negative.")
    if rows.capacity_kw.le(0).any():
        raise ValueError("capacity_kw must be positive.")
    rows["yield_kwh_kw"] = rows.generation_kwh / rows.capacity_kw
    if not np.isfinite(rows.yield_kwh_kw).all():
        raise ValueError("Computed yield must be finite.")
    return rows


def split_rows(rows, cutoff=None, seed=2026):
    if rows.household.nunique() < 4:
        raise ValueError("Need at least four distinct households for evaluation.")
    i, j = next(GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=seed).split(rows, groups=rows.household))
    train = rows.iloc[i].copy()
    test = rows.iloc[j].copy()
    if cutoff:
        if not re.fullmatch(r"\d{4}-\d{2}", cutoff):
            raise ValueError("The cutoff must be YYYY-MM.")
        date = pd.to_datetime(cutoff, format="%Y-%m", errors="raise")
        train = train[train.month < date]
        test = test[test.month >= date]
    if train.empty or test.empty:
        raise ValueError("The chosen holdout leaves no training or test observations.")
    return train, test


def month_features(months, irradiance=None):
    features = np.eye(12)[np.asarray(months, dtype=int) - 1]
    if irradiance is not None:
        features = np.column_stack([features, np.asarray(irradiance) / 100.0])
    return features


@dataclass(frozen=True)
class SeasonalModels:
    month_medians: dict
    global_median: float
    ridge: Ridge
    irradiance_required: bool

    def predict(self, months, irradiance=None):
        if self.irradiance_required and irradiance is None:
            raise ValueError("This model requires an irradiance value.")
        baseline = np.array([self.month_medians.get(int(m), self.global_median) for m in months])
        ridge = self.ridge.predict(month_features(months, irradiance if self.irradiance_required else None))
        return baseline, np.maximum(0, ridge)


def fit(rows):
    has_irradiance = "irradiance" in rows
    months = rows.month.dt.month
    ridge = Ridge(alpha=2.0).fit(month_features(months, rows.irradiance if has_irradiance else None), rows.yield_kwh_kw)
    return SeasonalModels(rows.groupby(months).yield_kwh_kw.median().to_dict(), float(rows.yield_kwh_kw.median()), ridge, has_irradiance)


def evaluate(rows, cutoff=None):
    train, test = split_rows(rows, cutoff)
    models = fit(train)
    baseline, ridge = models.predict(test.month.dt.month, test.get("irradiance"))
    target = test.generation_kwh
    baseline_mae = mean_absolute_error(target, baseline * test.capacity_kw)
    ridge_mae = mean_absolute_error(target, ridge * test.capacity_kw)
    return {
        "split": "unseen households and later months" if cutoff else "unseen households",
        "cutoff": cutoff,
        "train_households": int(train.household.nunique()),
        "test_households": int(test.household.nunique()),
        "train_observations": len(train),
        "test_observations": len(test),
        "baseline_monthly_mae_kwh": float(baseline_mae),
        "ridge_monthly_mae_kwh": float(ridge_mae),
        "ridge_beats_baseline": bool(ridge_mae < baseline_mae),
    }
