"""Simple reference models. A real model has to beat these to be worth shipping."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin


class GlobalMeanRegressor(BaseEstimator, RegressorMixin):
    """Predicts the training-set mean for every flight."""

    def fit(self, X, y):
        self.mean_ = float(np.mean(y))
        return self

    def predict(self, X):
        return np.full(len(X), self.mean_)


class RouteMedianRegressor(BaseEstimator, RegressorMixin):
    """Predicts the training-set median fare of the flight's route (source -> destination)."""

    def fit(self, X, y):
        frame = pd.DataFrame({"route": self._route(X), "y": np.asarray(y)})
        self.medians_ = frame.groupby("route")["y"].median().to_dict()
        self.fallback_ = float(np.median(y))
        return self

    def predict(self, X):
        return np.array([self.medians_.get(r, self.fallback_) for r in self._route(X)])

    @staticmethod
    def _route(X):
        return (X["Source"].astype(str) + "->" + X["Destination"].astype(str)).to_numpy()
