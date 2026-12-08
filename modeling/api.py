"""FastAPI interface for the built-in synthetic fixture only."""
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import FastAPI, Request
from pydantic import BaseModel, ConfigDict, Field

from .fixture import FIXTURE
from .model import MODEL_VERSION, fit, load_rows


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Never resolve a dataset or trained model from a request or environment variable.
    app.state.models = fit(load_rows(FIXTURE, FIXTURE.with_name("mapping.synthetic.json")))
    yield


app = FastAPI(title="SuryaSight local synthetic modelling", lifespan=lifespan)


class PredictionInput(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    month: Annotated[int, Field(ge=1, le=12)]
    capacity_kw: Annotated[float, Field(gt=0, le=100)]
    synthetic_solar_index: Annotated[float, Field(ge=0, le=250)]


@app.get("/health")
def health():
    return {"status": "ok", "data_mode": "synthetic-demo", "model_version": MODEL_VERSION}


@app.post("/predict")
def predict(body: PredictionInput, request: Request):
    baseline, ridge = request.app.state.models.predict([body.month], [body.synthetic_solar_index])
    return {
        "data_mode": "synthetic-demo",
        "model_version": MODEL_VERSION,
        "unit": "kWh",
        "seasonal_median_generation": float(baseline[0] * body.capacity_kw),
        "ridge_generation": float(ridge[0] * body.capacity_kw),
        "limitations": "Fabricated summer-to-monsoon fixture; not an actual location estimate or confidence interval.",
    }
