"""Train the FlyFinder fare model.

Usage:  python train.py            (about a minute on a laptop)

Writes models/fare_model.joblib, models/metadata.json, metrics.json and metrics.md.
Everything is seeded, so re-running produces the same numbers.
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.compose import ColumnTransformer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, cross_val_predict, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from xgboost import XGBRegressor

from flyfinder.baselines import GlobalMeanRegressor, RouteMedianRegressor
from flyfinder.features import CATEGORICAL, FEATURES, NUMERIC, TARGET, clean_raw

ROOT = Path(__file__).resolve().parent
SEED = 42
INTERVAL = 0.80  # width of the uncertainty range shown to users


def one_hot() -> ColumnTransformer:
    # Airlines/cities with < 10 training rows are grouped into one "infrequent"
    # column. Because this lives inside the pipeline, the grouping is learned
    # from the training rows only (also inside every CV fold), so it cannot leak.
    return ColumnTransformer(
        [("cat", OneHotEncoder(min_frequency=10, handle_unknown="infrequent_if_exist",
                               sparse_output=False), CATEGORICAL)],
        remainder="passthrough",
    )


def candidates() -> dict:
    return {
        "Global average (baseline)": GlobalMeanRegressor(),
        "Route median (baseline)": RouteMedianRegressor(),
        "XGBoost": Pipeline([("prep", one_hot()), ("model", XGBRegressor(
            n_estimators=600, learning_rate=0.05, max_depth=7, subsample=0.8,
            colsample_bytree=0.8, random_state=SEED, n_jobs=-1))]),
        "CatBoost": Pipeline([("prep", one_hot()), ("model", CatBoostRegressor(
            iterations=600, learning_rate=0.05, depth=7, random_seed=SEED,
            verbose=0, allow_writing_files=False, thread_count=-1))]),
    }


def scores(y_true, y_pred) -> dict:
    return {
        "rmse": round(float(np.sqrt(mean_squared_error(y_true, y_pred))), 1),
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 1),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
    }


def main() -> dict:
    data = clean_raw(pd.read_csv(ROOT / "Flight_Fare.csv"))
    train, test = train_test_split(data, test_size=0.2, random_state=SEED)
    X_train, X_test = train[FEATURES], test[FEATURES]
    y_train, y_test = train[TARGET].to_numpy(), test[TARGET].to_numpy()
    y_train_log = np.log1p(y_train)
    print(f"rows: train={len(train)} test={len(test)}")

    kf = KFold(n_splits=5, shuffle=True, random_state=SEED)
    results, oof = {}, {}
    for name, est in candidates().items():
        # All models (baselines too) learn log(price); errors are reported in rupees.
        oof_log = cross_val_predict(est, X_train, y_train_log, cv=kf)
        oof[name] = oof_log
        cv_log_rmse = float(np.sqrt(np.mean((oof_log - y_train_log) ** 2)))
        est.fit(X_train, y_train_log)
        test_pred = np.expm1(est.predict(X_test))
        results[name] = {"cv_log_rmse": round(cv_log_rmse, 4), "test": scores(y_test, test_pred),
                         "_est": est, "_test_pred": test_pred}
        print(f"{name:26s} CV log-RMSE {cv_log_rmse:.4f}  test {results[name]['test']}")

    ml_models = [n for n in results if "baseline" not in n]
    best = min(ml_models, key=lambda n: results[n]["cv_log_rmse"])  # chosen by CV, not test
    model = results[best]["_est"]
    print(f"selected by 5-fold CV: {best}")

    # Uncertainty range: split-conformal style, from out-of-fold residuals on train.
    resid = y_train_log - oof[best]
    lo_q, hi_q = (float(np.quantile(resid, (1 - INTERVAL) / 2)),
                  float(np.quantile(resid, 1 - (1 - INTERVAL) / 2)))
    test_log_pred = np.log1p(results[best]["_test_pred"])
    inside = (np.log1p(y_test) >= test_log_pred + lo_q) & (np.log1p(y_test) <= test_log_pred + hi_q)
    coverage = float(inside.mean())

    routes = {}
    for (src, dst), grp in train.groupby(["Source", "Destination"]):
        routes[f"{src}->{dst}"] = {
            "source": src, "destination": dst, "rows": int(len(grp)),
            "stops": sorted(int(s) for s in grp["Total_Stops"].unique()),
            "airlines": sorted(grp["Airline"].value_counts()[lambda s: s >= 5].index.tolist()),
            "fare_percentiles": [round(float(v)) for v in np.percentile(grp[TARGET], range(0, 101, 5))],
        }

    metadata = {
        "model_name": best,
        "data": {"year": 2019, "months": [3, 4, 5, 6],
                 "first_date": "2019-03-01", "last_date": "2019-06-27",
                 "train_rows": int(len(train)), "test_rows": int(len(test))},
        "interval": {"level": INTERVAL, "log_low": round(lo_q, 5), "log_high": round(hi_q, 5),
                     "test_coverage": round(coverage, 4)},
        "airlines": sorted(train["Airline"].value_counts()[lambda s: s >= 10].index.tolist()),
        "routes": routes,
    }

    models_dir = ROOT / "models"
    models_dir.mkdir(exist_ok=True)
    joblib.dump(model, models_dir / "fare_model.joblib", compress=3)
    (models_dir / "metadata.json").write_text(json.dumps(metadata, indent=2) + "\n")

    metrics = {
        "selected_model": best,
        "selection": "lowest 5-fold CV RMSE of log(price) on the training split",
        "split": {"train_rows": int(len(train)), "test_rows": int(len(test)), "seed": SEED},
        "models": {n: {k: v for k, v in r.items() if not k.startswith("_")} for n, r in results.items()},
        "interval": metadata["interval"],
    }
    (ROOT / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")

    lines = ["| Model | 5-fold CV RMSE (log ₹) | Test RMSE (₹) | Test MAE (₹) | Test R² |",
             "|---|---|---|---|---|"]
    for n, r in results.items():
        t = r["test"]
        mark = " **(selected)**" if n == best else ""
        lines.append(f"| {n}{mark} | {r['cv_log_rmse']:.4f} | {t['rmse']:,.0f} | {t['mae']:,.0f} | {t['r2']:.3f} |")
    table = "\n".join(lines)
    (ROOT / "metrics.md").write_text(
        "# Model results\n\nGenerated by `python train.py`. Held-out test set = 20% random split.\n\n"
        f"{table}\n\n{int(INTERVAL * 100)}% uncertainty range covers "
        f"{coverage:.1%} of held-out fares.\n")
    print(table)
    print(f"interval coverage on test: {coverage:.3f}")
    return metrics


if __name__ == "__main__":
    main()
