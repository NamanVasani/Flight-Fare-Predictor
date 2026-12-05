"""FlyFinder API: estimate an economy fare from the trained model.

Run locally:  uvicorn server:app --host 127.0.0.1 --port 5001
"""
from __future__ import annotations

import datetime as dt
import json
import os
from pathlib import Path

import joblib
import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator

from flyfinder.features import CITY_ALIASES, DATA_MONTHS, DATA_YEAR, features_for

ROOT = Path(__file__).resolve().parent
MODEL = joblib.load(ROOT / "models" / "fare_model.joblib")
META = json.loads((ROOT / "models" / "metadata.json").read_text())
ROUTES = {(r["source"], r["destination"]): r for r in META["routes"].values()}
AIRLINES = set(META["airlines"])

DEFAULT_ORIGINS = "http://localhost:5174,http://127.0.0.1:5174"
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", DEFAULT_ORIGINS).split(",") if o.strip()]

app = FastAPI(title="FlyFinder API", version="2.0.0")
# The Netlify sites linked to this repo, so the live frontend keeps working
# without extra setup. Override with ALLOWED_ORIGIN_REGEX if the site changes.
DEFAULT_ORIGIN_REGEX = (r"https://(flyfinder|flightfare-prediction|charming-narwhal[a-z0-9-]*"
                        r"|flourishing-cobbler[a-z0-9-]*|rococo-macaron[a-z0-9-]*)\.netlify\.app")
ALLOWED_ORIGIN_REGEX = os.environ.get("ALLOWED_ORIGIN_REGEX", DEFAULT_ORIGIN_REGEX)

app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS,
                   allow_origin_regex=ALLOWED_ORIGIN_REGEX or None,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


def canonical_city(name: str) -> str:
    name = name.strip()
    return CITY_ALIASES.get(name, name)


class EstimateRequest(BaseModel):
    airline: str = Field(examples=["IndiGo"])
    source: str = Field(examples=["Banglore"])
    destination: str = Field(examples=["Delhi"])
    date: dt.date = Field(description="Travel date between 2019-03-01 and 2019-06-30",
                          examples=["2019-05-12"])
    stops: int = Field(ge=0, le=4, examples=[0])
    dep_hour: int = Field(ge=0, le=23, examples=[9])

    @model_validator(mode="after")
    def check_against_training_data(self):
        self.source, self.destination = canonical_city(self.source), canonical_city(self.destination)
        if self.source == self.destination:
            raise ValueError("Source and destination must be different.")
        if self.airline not in AIRLINES:
            raise ValueError(f"Unknown airline '{self.airline}'. The model only knows: "
                             f"{', '.join(sorted(AIRLINES))}.")
        route = ROUTES.get((self.source, self.destination))
        if route is None:
            known = ", ".join(f"{s} -> {d}" for s, d in sorted(ROUTES))
            raise ValueError(f"No training data for {self.source} -> {self.destination}. "
                             f"Supported routes: {known}.")
        if self.date.year != DATA_YEAR or self.date.month not in DATA_MONTHS:
            raise ValueError("The training data only covers March-June 2019; "
                             "pick a date in that window.")
        if self.airline not in route["airlines"]:
            raise ValueError(f"{self.airline} has too few 2019 fares on this route to estimate.")
        if self.stops not in route["stops"]:
            raise ValueError(f"No {self.stops}-stop fares on this route in the data "
                             f"(seen: {route['stops']}).")
        return self


class EstimateResponse(BaseModel):
    fare: int
    low: int
    high: int
    interval_level: float
    route_percentile: int = Field(description="Share of 2019 fares on this route below the estimate (%)")
    model: str
    data_note: str


@app.get("/api/health")
def health():
    return {"status": "ok", "model": META["model_name"]}


@app.get("/api/options")
def options():
    """Everything the UI needs to offer only valid choices."""
    return {
        "model": META["model_name"],
        "data": META["data"],
        "interval": META["interval"],
        "routes": [{"source": r["source"], "destination": r["destination"],
                    "airlines": r["airlines"], "stops": r["stops"]} for r in META["routes"].values()],
    }


@app.post("/api/estimate", response_model=EstimateResponse)
def estimate(req: EstimateRequest):
    X = features_for(req.airline, req.source, req.destination, req.date, req.stops, req.dep_hour)
    log_fare = float(MODEL.predict(X)[0])
    iv = META["interval"]
    fare = float(np.expm1(log_fare))
    pct = ROUTES[(req.source, req.destination)]["fare_percentiles"]  # 0,5,...,100th
    route_percentile = round(float(np.interp(fare, pct, range(0, 101, 5))))
    return EstimateResponse(
        fare=round(fare),
        low=round(float(np.expm1(log_fare + iv["log_low"]))),
        high=round(float(np.expm1(log_fare + iv["log_high"]))),
        interval_level=iv["level"],
        route_percentile=route_percentile,
        model=META["model_name"],
        data_note="Estimate from 2019 fares (March-June). Not a live price.",
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", 5001)))
