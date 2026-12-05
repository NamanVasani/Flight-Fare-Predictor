"""Data cleaning and feature building shared by training and the API.

Keeping this in one module means the server builds exactly the same
features the model was trained on (no train/serve skew).
"""
from __future__ import annotations

import datetime as dt

import pandas as pd

# Only inputs a traveller actually knows before booking are used as features.
CATEGORICAL = ["Airline", "Source", "Destination"]
NUMERIC = ["Total_Stops", "Journey_Day", "Journey_Month", "Weekday", "Dep_Hour"]
FEATURES = CATEGORICAL + NUMERIC
TARGET = "Price"

# The dataset spells Bengaluru as "Banglore"; keep the dataset spelling internally.
CITY_ALIASES = {"New Delhi": "Delhi", "Bengaluru": "Banglore", "Bangalore": "Banglore"}

# Rows that are not plain economy fares. They are a tiny fraction of the data
# (< 0.3%) and the app only estimates economy fares, so they are excluded.
NON_ECONOMY_AIRLINES = {
    "Jet Airways Business",
    "Multiple carriers Premium economy",
    "Vistara Premium economy",
}

DATA_YEAR = 2019
DATA_MONTHS = (3, 4, 5, 6)  # March to June 2019 only


def clean_raw(raw: pd.DataFrame) -> pd.DataFrame:
    """Turn the raw Kaggle CSV into one row per economy fare with model features."""
    df = raw.drop_duplicates().dropna(subset=["Route", "Total_Stops"]).copy()
    df["Source"] = df["Source"].replace(CITY_ALIASES)
    df["Destination"] = df["Destination"].replace(CITY_ALIASES)
    df = df[~df["Airline"].isin(NON_ECONOMY_AIRLINES)]
    df = df[df["Additional_Info"].str.lower() != "business class"]

    dates = pd.to_datetime(df["Date_of_Journey"], format="%d/%m/%Y")
    df["Journey_Day"] = dates.dt.day
    df["Journey_Month"] = dates.dt.month
    df["Weekday"] = dates.dt.weekday
    df["Dep_Hour"] = df["Dep_Time"].str.split(":").str[0].astype(int)
    df["Total_Stops"] = (
        df["Total_Stops"].replace("non-stop", "0 stops").str.split(" ").str[0].astype(int)
    )
    return df[FEATURES + [TARGET]].reset_index(drop=True)


def features_for(airline: str, source: str, destination: str, date: dt.date,
                 stops: int, dep_hour: int) -> pd.DataFrame:
    """Build a single-row feature frame for one fare request."""
    return pd.DataFrame([{
        "Airline": airline,
        "Source": CITY_ALIASES.get(source, source),
        "Destination": CITY_ALIASES.get(destination, destination),
        "Total_Stops": int(stops),
        "Journey_Day": date.day,
        "Journey_Month": date.month,
        "Weekday": date.weekday(),
        "Dep_Hour": int(dep_hour),
    }])[FEATURES]
