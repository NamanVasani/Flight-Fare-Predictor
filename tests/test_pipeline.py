import datetime as dt
import json
from pathlib import Path

import numpy as np
import pandas as pd

from flyfinder.baselines import GlobalMeanRegressor, RouteMedianRegressor
from flyfinder.features import FEATURES, clean_raw, features_for

ROOT = Path(__file__).resolve().parents[1]


def raw_sample():
    return pd.read_csv(ROOT / "Flight_Fare.csv")


def test_clean_raw_produces_model_features():
    df = clean_raw(raw_sample())
    assert list(df.columns) == FEATURES + ["Price"]
    assert df.isna().sum().sum() == 0
    assert set(df["Journey_Month"]) <= {3, 4, 5, 6}
    assert "New Delhi" not in set(df["Destination"])
    assert not df["Airline"].str.contains("Business|Premium").any()


def test_features_for_matches_training_columns():
    row = features_for("IndiGo", "Bengaluru", "New Delhi", dt.date(2019, 5, 12), 0, 9)
    assert list(row.columns) == FEATURES
    assert row.iloc[0]["Source"] == "Banglore"
    assert row.iloc[0]["Weekday"] == 6  # 12 May 2019 was a Sunday


def test_baselines():
    X = pd.DataFrame({"Source": ["A", "A", "B"], "Destination": ["B", "B", "C"]})
    y = np.array([1.0, 3.0, 10.0])
    assert np.allclose(GlobalMeanRegressor().fit(X, y).predict(X), 14 / 3)
    med = RouteMedianRegressor().fit(X, y)
    assert list(med.predict(X)) == [2.0, 2.0, 10.0]
    assert med.predict(pd.DataFrame({"Source": ["Z"], "Destination": ["Y"]}))[0] == 3.0


def test_saved_metrics_show_model_beats_baselines():
    metrics = json.loads((ROOT / "metrics.json").read_text())
    models = metrics["models"]
    best = metrics["selected_model"]
    for name, m in models.items():
        if "baseline" in name:
            assert models[best]["cv_log_rmse"] < m["cv_log_rmse"]
            assert models[best]["test"]["mae"] < m["test"]["mae"]
    ml = {n: m for n, m in models.items() if "baseline" not in n}
    assert best == min(ml, key=lambda n: ml[n]["cv_log_rmse"])


def test_rare_category_grouping_is_inside_the_pipeline():
    import joblib
    model = joblib.load(ROOT / "models" / "fare_model.joblib")
    enc = model.named_steps["prep"].named_transformers_["cat"]
    assert enc.min_frequency == 10
    # An airline never seen in training must not crash the model.
    row = features_for("Trujet", "Banglore", "Delhi", dt.date(2019, 5, 12), 0, 9)
    assert np.isfinite(model.predict(row)[0])
