import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from fastapi.testclient import TestClient

from modeling.api import app
from modeling.fixture import FIXTURE
from modeling.model import evaluate, load_rows, split_rows

MAPPING = FIXTURE.with_name("mapping.synthetic.json")


class ModelingTests(unittest.TestCase):
    def test_train_test_isolation_and_cutoff(self):
        rows = load_rows(FIXTURE, MAPPING)
        train, test = split_rows(rows, "2025-01")
        self.assertTrue(set(train.household).isdisjoint(test.household))
        self.assertLess(train.month.max(), test.month.min())
        self.assertEqual(train.household.nunique(), 30)
        self.assertEqual(test.household.nunique(), 10)

    def test_synthetic_group_benchmark(self):
        metrics = evaluate(load_rows(FIXTURE, MAPPING))
        self.assertTrue(metrics["ridge_beats_baseline"])
        self.assertGreater(metrics["ridge_monthly_mae_kwh"], 0)
        self.assertLess(metrics["ridge_monthly_mae_kwh"], metrics["baseline_monthly_mae_kwh"])
        self.assertEqual(metrics["test_observations"], 240)

    def test_synthetic_temporal_benchmark(self):
        metrics = evaluate(load_rows(FIXTURE, MAPPING), "2025-01")
        self.assertTrue(metrics["ridge_beats_baseline"])
        self.assertEqual(metrics["test_observations"], 120)

    def test_invalid_rows_and_mapping(self):
        with TemporaryDirectory() as directory:
            mapping = Path(directory) / "mapping.json"
            mapping.write_text(json.dumps({"household": "a", "month": "b", "capacity_kw": "c", "generation_kwh": "d"}))
            csv = Path(directory) / "sample.csv"
            csv.write_text("a,b,c,d\nx,2025-01,0,80\n")
            with self.assertRaisesRegex(ValueError, "must be positive"):
                load_rows(csv, mapping)
            csv.write_text("a,b,c,d\nx,2025-01-10,2,80\n")
            with self.assertRaisesRegex(ValueError, "YYYY-MM"):
                load_rows(csv, mapping)
            mapping.write_text("{}")
            with self.assertRaisesRegex(ValueError, "Map every"):
                load_rows(csv, mapping)

    def test_synthetic_prediction_api(self):
        with TestClient(app) as client:
            self.assertEqual(client.get("/health").json()["data_mode"], "synthetic-demo")
            inp = {"month": 3, "capacity_kw": 2, "synthetic_solar_index": 128}
            result = client.post("/predict", json=inp)
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json()["unit"], "kWh")
            self.assertGreater(result.json()["ridge_generation"], 100)
            self.assertEqual(client.post("/predict", json={**inp, "month": 14}).status_code, 422)
            self.assertEqual(client.post("/predict", json={**inp, "capacity_kw": "-2"}).status_code, 422)
            self.assertEqual(client.post("/predict", json={**inp, "dataset": "/private/bills.csv"}).status_code, 422)
