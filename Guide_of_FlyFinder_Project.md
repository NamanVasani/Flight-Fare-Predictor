> Note: this guide describes the first version of FlyFinder (ensemble + tier classifier + hardcoded flight list). The current, simplified version is documented in [README.md](README.md).

# Guide of FlyFinder Project

## Project knowledge and interview preparation

**Project:** FlyFinder - Flight Fare Prediction and Flight Intelligence Demo  
**Based on:** the source code, local dataset, saved model metadata, and recorded metrics in this project.  
**Prepared:** 9 October 2026  
**Language:** simple English, with answers you can practise for an interview.

This guide explains what the project does, how it works, why its choices make sense, what you can honestly claim, and what needs improvement. The reasons below are technical explanations of the implementation, not proof of your original personal motivation. Use first-person answers only for work you actually did and understand.

The recorded model scores were read from the repository; model training was not rerun for this guide. No live deployment, airline service, payment service, or account service was verified. The older `FLIGHT_KNOWLEDGE .pages` document was not used as evidence for its written contents.

## Contents

1. [Explain the project in an interview](#1-explain-the-project-in-an-interview)
2. [Purpose and actual scope](#2-purpose-and-actual-scope)
3. [Architecture and file responsibilities](#3-architecture-and-file-responsibilities)
4. [Technology choices](#4-technology-choices)
5. [Dataset and cleaning](#5-dataset-and-cleaning)
6. [Feature engineering and encoding](#6-feature-engineering-and-encoding)
7. [Training and validation](#7-training-and-validation)
8. [Models and hyperparameters](#8-models-and-hyperparameters)
9. [Log transformation and ensemble](#9-log-transformation-and-ensemble)
10. [Classification and display groups](#10-classification-and-display-groups)
11. [Results and metric interpretation](#11-results-and-metric-interpretation)
12. [Backend, API, and inference](#12-backend-api-and-inference)
13. [React interface and data flow](#13-react-interface-and-data-flow)
14. [Globe, animation, and mobile behaviour](#14-globe-animation-and-mobile-behaviour)
15. [Booking, accounts, and PDF tickets](#15-booking-accounts-and-pdf-tickets)
16. [Errors, fallbacks, and limitations](#16-errors-fallbacks-and-limitations)
17. [Running, testing, and deployment](#17-running-testing-and-deployment)
18. [Hard interview questions and future work](#18-hard-interview-questions-and-future-work)
19. [Quick revision sheet](#19-quick-revision-sheet)
20. [Source map](#20-source-map)

---

## 1. Explain the project in an interview

### One-line answer

"FlyFinder is a flight fare prediction project that combines XGBoost and CatBoost models with a React interface to compare estimated fares for sample flight options."

### 30-second answer

"My project is FlyFinder, a flight fare prediction application. It uses flight details such as airline, route, departure hour, duration, stops, and journey date to estimate ticket prices. The Python backend combines XGBoost and CatBoost regression predictions, while a React frontend displays the results in price groups and visualizes the route on a 3D globe. It also includes a demo booking flow and downloadable sample tickets. The prices are model estimates from historical data, and the booking features are simulations."

### 90-second answer

"FlyFinder connects machine learning with a user-facing web application. The goal is to make fare estimates easy to compare for selected Indian routes.

"The training script reads a flight fare CSV, removes duplicates and incomplete records, normalizes category names, and converts fields like duration and departure time into numerical features. It creates journey day, journey month, estimated arrival hour, and a day-or-night departure indicator. Categorical features use one-hot encoding.

"For price prediction, I use XGBoost and CatBoost regressors trained on log-transformed prices. Their predictions are averaged in log space and converted back into rupees. A separate XGBoost classifier predicts four price tiers. The saved ensemble results report an R-squared score of 0.9085 and an RMSE of about INR 1,375 on the held-out test set.

"The Python API loads saved models and serves predictions to the React frontend. Users choose airports and a date, compare estimated fares, and view an animated globe. There is also a simulated passenger, payment, and ticket-download journey.

"The main limitation is that the dataset contains 2019 fares, while the interface accepts later dates. The sample schedules, authentication, and payments are demos. A practical next step would be newer data, more careful validation, and a real flight-data integration."

### Longer explanation: follow this order

1. **Problem:** flight fares depend on several interacting factors, so comparing an estimate can help demonstrate a decision-support application.
2. **Data:** local historical flight records, with price as the regression target.
3. **Preparation:** cleaning, duration conversion, date/time features, and categorical encoding.
4. **Models:** two regressors for price and one classifier for a price label.
5. **Evaluation:** held-out metrics plus five-fold cross-validation.
6. **Integration:** saved models -> Python API -> React results.
7. **Experience:** route selection, globe, grouped fare cards, and demo tickets.
8. **Limitations:** old data, restricted route coverage, sample schedules, demo accounts and payments.
9. **Next step:** improve data and validation before adding more visual features.

### How to explain your contribution

Say which parts you personally worked on: data preparation, model training, API integration, React screens, visualization, or testing. Explain one concrete example from each part you claim. If a component was adapted or built with assistance, describe your actual implementation, verification, and learning rather than claiming every line was independently written.

---

## 2. Purpose and actual scope

### Q1. What is the purpose of this project?

The purpose is to estimate a flight fare from flight details and present the estimate in an understandable interface. It also demonstrates an end-to-end workflow: preparing data, training models, saving them, serving predictions, and showing them in a web application.

### Q2. Why choose flight fare prediction?

It is a useful regression problem because the output is a number and the inputs contain both numerical and categorical information. It provides opportunities to learn cleaning, encoding, nonlinear prediction, evaluation, API development, and frontend integration in one project. This explains the choice technically; describe your own personal reason separately.

### Q3. What is implemented, and what is a demo?

Implemented components include model training code, saved model files, a Python inference API, React route selection, estimated fare results, a 3D globe, and browser PDF generation. The flight schedule options are hardcoded templates. Login, account creation, payment, seats, booking identifiers, and tickets are simulated. There is no implemented airline reservation connection or account database.

### Q4. Is this a real-time flight booking system?

No. It can run model inference when a request arrives, but that is different from retrieving live airline fares or available seats. The current search API evaluates eight predefined flight templates. It does not query airline inventory, reserve seats, or issue travel-valid tickets.

### Q5. Which places are supported?

The application accepts Delhi, Kolkata, Mumbai, Chennai, Bengaluru using the dataset spelling `Banglore`, Cochin, and Hyderabad. These are the union of cities appearing in the training data. However, not every pair or direction between these cities appears in that data. Accepting a city name is not proof that the selected route is well supported by training examples.

### Q6. What should I avoid claiming?

Avoid claiming live airline schedules, actual payments, secure account authentication, guaranteed future prices, global route coverage, or automatic fare-alert emails. Do not describe R-squared as price-prediction accuracy. Do not present hardcoded feature-importance percentages as measured explanations from the saved models.

---

## 3. Architecture and file responsibilities

### Q7. What is the overall architecture?

There are three main parts:

- **Training:** `FLIGHT1.py` reads the dataset, prepares features, trains models, evaluates them, and saves artifacts.
- **Serving:** `server.py` loads those artifacts and answers HTTP requests.
- **Interface:** the React application requests estimates and displays results, visualization, and demo booking screens.

Training happens separately from normal prediction requests. A user search does not retrain the models.

### Q8. Explain the complete prediction flow.

```text
Historical CSV
    -> cleaning and feature engineering
    -> model training and evaluation
    -> saved models + feature columns + class names

User selects airports and date
    -> React fare helper sends POST /api/search
    -> Python validates and normalizes inputs
    -> prepares one feature row for each sample flight
    -> regressors estimate prices; classifier predicts labels
    -> JSON response
    -> frontend sorts and groups options
    -> user can open the simulated booking flow
```

### Q9. Which frontend files are important?

- `src/App.jsx`: shared route/date state, screen transitions, user demo state, and modals.
- `src/components/ConstellationView.jsx`: introductory screen.
- `src/components/HeroSection.jsx`: route and date controls.
- `src/components/CoherentView.jsx`: loads and displays grouped fare results.
- `src/utils/farePredictor.js`: API requests, response mapping, sorting, grouping, and offline sample estimates.
- `src/components/Globe3D.jsx`: route globe and animated airplane.
- `src/components/FlightResultsModal.jsx`: passenger/payment demo and PDF ticket generation.
- `src/data/airports.js`: airport names, codes, coordinates, and lookup helpers.

### Q10. Which files exist but are not fully connected to the main flow?

`BlueprintView.jsx` contains a prediction workbench, but `App.jsx` does not render it. `HowItWorks.jsx` is also not rendered by the current app. `MLInsightsModal.jsx` is mounted with an open-state variable, but the current App does not provide a reachable action that sets that state to true. The geometric helpers in `src/utils/geo.js` and the airport distance helper are not used by the active components found in the source.

### Q11. Why save metadata alongside the models?

The model needs inputs with the same feature names and order used during training. `reg_columns.pkl` stores that schema. `clf_columns.pkl` contains the same schema in the current artifacts. `label_encoder_classes.pkl` maps classifier outputs back to readable names. Saving only the model would leave important information about input preparation and output interpretation missing.

---

## 4. Technology choices

### Q12. What technologies does the project use?

The frontend uses React 18, Vite 6, Tailwind CSS 4, Lucide icons, `react-globe.gl`, and jsPDF. `canvas-confetti` is used in the account demo. The Python side uses pandas, NumPy, scikit-learn, XGBoost, CatBoost, joblib, and the standard-library HTTP server modules. Version details come from `package.json` and `requirements.txt`, not from assumptions about the latest versions.

### Q13. Why React?

React fits an interface with several screens, shared route state, loading states, result cards, and modals. Components separate responsibilities, and state updates keep the interface synchronized with user choices. This does not make React the only valid option; it is a practical choice for the application already implemented.

### Q14. Why Vite and Tailwind?

Vite provides the development server and frontend build commands. Tailwind supplies utility classes for responsive layouts, spacing, typography, colors, and visibility. They help build the existing component-based interface without maintaining a large custom build setup or stylesheet for every element.

### Q15. Why Python, pandas, and NumPy?

Python connects directly to the chosen ML libraries. pandas handles CSV loading, cleaning, column operations, and one-hot encoding. NumPy handles numerical transformations such as `log1p` and `expm1`. The frontend remains JavaScript because it runs in the browser; the models stay in Python because that is where they are trained and loaded.

### Q16. Why use joblib?

joblib saves and loads the fitted models and metadata so requests can perform inference without training again. This makes startup depend on existing artifacts. Only trusted artifact files should be loaded: pickle-based formats can execute code during loading and are not safe formats for arbitrary uploaded models.

### Q17. Why use a standard-library server instead of Flask or FastAPI?

The current API is small enough to implement with `http.server` and `socketserver`, avoiding an additional web framework. That is a reasonable prototype choice. A framework could become useful for structured request validation, centralized errors, API documentation, and production maintenance. Do not claim this server provides those framework features already.

### Q18. Why use only these tools? Are the alternatives worse?

No. Explain that the tools fit the task, the data, and the current implementation. React could be replaced by another frontend approach; boosting could be compared with simpler models; a framework could replace the HTTP server. The repository does not contain experiments proving that every selected technology is better than all alternatives.

Some installed packages, including Framer Motion, React Three Fiber, Drei, clsx, and tailwind-merge, have no direct imports in the examined application source. A dependency being listed does not mean you actively used it.

---

## 5. Dataset and cleaning

### Q19. What dataset is used?

The project uses the local `Flight_Fare.csv`. It contains **10,683 rows** and **11 columns**. The recorded journey dates are in **March, April, May, and June 2019**. The repository does not establish a verified original publisher or license, so do not confidently attribute it to a particular website without checking your original source.

### Q20. What are the original columns?

They are `Airline`, `Date_of_Journey`, `Source`, `Destination`, `Route`, `Dep_Time`, `Arrival_Time`, `Duration`, `Total_Stops`, `Additional_Info`, and `Price`. `Price` is the regression target. The other columns provide information about the journey; some are transformed or removed before model training.

### Q21. What cleaning is performed?

The script removes duplicate rows, removes rows missing `Route` or `Total_Stops`, normalizes `New Delhi` to `Delhi`, normalizes `No info` to `No Info`, removes the record with duration `5m`, and groups airlines with fewer than ten remaining records into `other`. The local data goes from 10,683 rows to 10,463 after deduplication and **10,461 after the remaining row removals**.

### Q22. Why remove duplicates and missing records?

Duplicates can give repeated observations extra influence and can create misleading evaluation if equivalent records occur in train and test sets. Missing stops prevent the current parser from building the required numerical feature. Missing route rows are removed even though Route is later dropped; that is the implemented cleaning policy, rather than proof that every such row must always be discarded.

### Q23. Why normalize names and group rare airlines?

Normalization prevents the same meaning from being treated as different categories. For example, Delhi and New Delhi are combined. Rare categories have very few examples, making their separate estimates unreliable; grouping them provides a shared representation. This loses differences between those airlines, so it is a tradeoff rather than a perfect solution.

### Q24. What important dataset limitations should I know?

The data is old, covers a limited set of directed routes, and contains only four journey months. The current UI's 2026-2027 dates do not add newer knowledge to the model. There is no booking lead-time feature, seat availability, current demand, holiday calendar, fuel price, or weather input. The observed cleaned price range is INR 1,759 to INR 79,512; that range does not guarantee future predictions remain within it.

---

## 6. Feature engineering and encoding

### Q25. What is feature engineering?

It means converting raw information into inputs that a model can use. This project converts text durations to minutes, extracts day and month, reduces departure time to the hour, calculates estimated arrival hour, converts stops to integers, and creates a day/night bucket. These changes make the raw CSV suitable for the selected models.

### Q26. How is duration converted, and why?

`convert_duration` converts a string such as `2h 30m` into 150 minutes. A consistent numerical unit lets the model compare durations directly. Keeping `2h 30m` as plain text would make it a category rather than an ordered amount. The function assumes the dataset's duration format; a public API accepting free-form duration strings would need stronger parsing.

### Q27. How are date, departure time, and stops processed?

`Date_of_Journey` is split into `Journey_Date` and `Journey_Month`. `Dep_Time` becomes an integer hour, so departure minutes are discarded. `non-stop` becomes zero, while strings such as `1 stop` become one. The model does not use journey year or day of week. A date shown on a ticket can therefore be more detailed than the model's actual date inputs.

### Q28. How are arrival hour and night departure calculated?

Estimated arrival hour is:

```text
((departure_hour * 60 + duration_minutes) // 60) % 24
```

For departure hour 21 and duration 180, the result is 0: midnight. Modulo 24 wraps the hour into the next day, but does not retain the arrival date. Night is defined as 18:00-23:59 or 00:00-05:59; departure hours 6 through 17 are Day. Training and inference use the same definitions.

### Q29. Why drop Route, Arrival_Time, and Date_of_Journey?

The implemented representation uses source, destination, duration, stops, extracted date parts, and estimated arrival hour instead. Dropping the original columns avoids feeding unsupported raw strings into the models. It also loses information: intermediate airports, exact arrival minutes, and journey year are not preserved. An interview answer should mention that tradeoff.

### Q30. What is one-hot encoding, and how many features are there?

One-hot encoding creates separate indicator columns for categories, such as `Airline_IndiGo`. An IndiGo row sets that column to 1 and other airline indicators to 0. The code uses `pd.get_dummies(..., drop_first=True, dtype=int)` for airline, source, destination, additional information, and Day/Night. The saved schema contains **32 features: six numerical features and 26 indicator columns**.

### Q31. Why drop the first dummy category? Does it remove that category?

It represents one reference category as all zeros instead of creating an indicator for it. That reduces redundant columns. The category still exists logically. This matters in `prepare_input`: an airline without its own column is not automatically unknown. The reference airline Air Asia has no explicit airline indicator in the saved schema. Trees do not require the same multicollinearity treatment as linear models, so `drop_first` is a representation choice, not a strict boosting requirement.

### Q32. Why is feature alignment important, and why is scaling absent?

The test input is reindexed to the training schema with missing columns filled by zero. The API also starts with a zero-filled row using that schema. This keeps feature positions consistent. Tree models split features by thresholds, so standardization is generally unnecessary here. The code does not implement a StandardScaler, and you should not claim it does.

---

## 7. Training and validation

### Q33. How is the dataset split?

After cleaning and feature construction, the script uses an 80/20 split with `random_state=42`. With the local cleaned dataset, that gives **8,368 training rows and 2,093 test rows**. A further 15% of the training portion is reserved as validation data for early stopping. The final fitted models use that smaller training portion rather than refitting on all 8,368 rows afterward.

### Q34. Why separate training, validation, and test data?

Training data fits the model. Validation data helps decide when to stop training. The held-out test data estimates performance after that fitting process. Using test performance repeatedly to choose models or settings can make the final score optimistic, because the test set starts influencing decisions.

### Q35. What is five-fold cross-validation?

The training portion is divided into five folds. Each run trains on four and evaluates on the remaining one. The code uses shuffled `KFold` with seed 42 and averages the scores. It reports log-space RMSE for regressors and accuracy for the classifier. This checks performance across several splits instead of relying only on one split.

### Q36. What is early stopping?

Training checks performance on the validation set and stops after 50 rounds without improvement. The maximum training budgets are 1,000 rounds for each regressor and 600 for the classifier. Those maximum values are not proof that the saved models used every round; the exact selected iteration counts were not inspected for this guide.

### Q37. Has all data leakage been eliminated?

No. The code improves separation by splitting before dummy encoding and deriving held-out classification boundaries from training prices. However, rare-airline grouping is calculated before the split. Encoding and classification bin boundaries are also prepared before cross-validation, rather than being learned within each fold. These are evaluation limitations. A safer pipeline would fit learned preprocessing separately inside each training split or fold.

### Q38. What is another encoding issue to understand?

Train and test dummy encoding are run separately with `drop_first=True`. If their category sets differ, their reference categories can differ too; merely reindexing afterward cannot always recover a dropped indicator. The current code aligns column names but is not a fully fitted categorical transformer. A fitted encoder with explicit unknown-category handling would make the behaviour more dependable.

### Q39. Why use random_state=42?

It makes the chosen random splits and model randomness more repeatable under the same environment. Forty-two has no special predictive advantage. Reproducibility also depends on library versions, data, hardware, and execution settings; a seed alone does not guarantee identical outputs everywhere.

---

## 8. Models and hyperparameters

### Q40. Why is price prediction regression?

Regression predicts a numerical value, such as INR 8,000. Classification predicts a label, such as Medium. FlyFinder uses both: regressors estimate fare amounts and a classifier predicts a price tier. These are related tasks with different targets and evaluation measures.

### Q41. What is gradient boosting?

It builds an ensemble of trees in stages, with later trees improving the current model's errors according to the loss being optimized. It can learn interactions such as how airline, stops, and route jointly affect price. XGBoost and CatBoost are boosting implementations; they are not neural networks.

### Q42. Why XGBoost?

It is a reasonable choice for structured tabular data with nonlinear relationships and mixed encoded inputs. The recorded results show that its regressor performs well on this project's held-out split. The code does not include a complete benchmark against linear regression, random forests, or neural networks, so the honest claim is that it worked well here, not that it is universally best.

### Q43. Why CatBoost if XGBoost is already present?

CatBoost provides another boosting model to compare with XGBoost and combine in an ensemble. Models can make different errors even with the same inputs. CatBoost can support categorical features directly, but **this project gives it the already one-hot-encoded matrix**. Do not say its native categorical processing is being used in this implementation.

### Q44. What are the actual regression settings?

XGBoost uses up to 1,000 estimators, learning rate 0.05, maximum depth 7, row subsampling 0.8, feature subsampling 0.8, seed 42, available CPU parallelism, and early stopping patience 50. CatBoost uses up to 1,000 iterations, learning rate 0.05, depth 7, seed 42, and patience 50. Cross-validation uses separate 300-round regressor configurations.

### Q45. What do learning rate, depth, and subsampling mean?

Learning rate controls how strongly each new tree changes the ensemble. A lower rate usually requires more trees. Depth controls how complex each tree can become. Row and feature subsampling introduce variation and can reduce overfitting. These are practical settings used by the script; no automatic hyperparameter search is implemented to prove they are optimal.

### Q46. What settings does the classifier use?

It uses up to 600 estimators, depth 5, learning rate 0.04, row and feature subsampling 0.8, `reg_lambda=2`, `min_child_weight=3`, seed 42, CPU parallelism, and patience 50. Its cross-validation estimator uses 200 trees. Regularization and minimum child weight constrain complexity; they do not guarantee the model will generalize to unseen routes or future years.

---

## 9. Log transformation and ensemble

### Q47. Why transform the price with log1p?

Flight prices span a wide range, including much higher premium fares. `log1p(price)` compresses that range so large values dominate the fitting objective less strongly. This is a reasonable way to model skewed positive prices. It changes the training objective, so improvement in log-space error is not automatically improvement in every rupee-space metric.

### Q48. How is a prediction converted back into rupees?

The model predicts `z = log(1 + price)`. The code uses `expm1(z)`, which computes `exp(z) - 1`, to return to the price scale. The regressor output itself is not already a rupee amount. `log1p` and `expm1` are matched forward and inverse transformations.

### Q49. How is the ensemble calculated?

The project averages the two model outputs **in log space**, then converts that average back to rupees:

```text
ensemble_price = expm1((xgb_log_prediction + catboost_log_prediction) / 2)
```

This is not the arithmetic average of the two rupee predictions. Equivalently, it takes the geometric mean of the two predicted `price + 1` values, then subtracts one.

### Q50. Can you explain that with a small example?

Suppose one model predicts INR 4,999 and the other INR 19,999. Their predicted `price + 1` values are 5,000 and 20,000. Their geometric mean is 10,000, so the log-average ensemble returns INR 9,999. A direct arithmetic average would return INR 12,499. The two methods can differ substantially.

### Q51. Why use equal weights? Is the ensemble always better?

Equal weights are a simple way to combine the models without learning an extra weighting scheme. The repository does not show weight optimization. The saved ensemble slightly improves RMSE and R-squared compared with XGBoost, but has a worse MAE. It is better by some recorded measures, not by every measure. Log inversion also does not automatically produce an unbiased estimate of mean fare.

---

## 10. Classification and display groups

### Q52. How are the classifier labels created?

The script divides training prices into four quantile groups using `pd.qcut`: Low, Medium, High, and Premium. Those training-derived boundaries are then applied to test prices with `pd.cut`. The lowest and highest edges are extended to negative and positive infinity so test values outside the training price range still receive labels.

### Q53. What are the approximate boundaries in this dataset?

Recomputing the quartiles from the current cleaned data and split gives boundaries at **INR 5,277**, **INR 8,366**, and **INR 12,373**. With the implemented right-closed intervals, Low is at or below 5,277; Medium is above 5,277 up to 8,366; High is above 8,366 up to 12,373; Premium is above 12,373. These are data-derived boundaries, not universal fare definitions. The edges themselves are not saved as a deployment artifact.

### Q54. Why use quantiles instead of manually chosen thresholds?

Quantiles create groups with roughly similar training counts, making the classification task less dominated by one broad price range. Their meaning depends on this dataset. A fare classified as Premium here may not be premium for another route or a newer market. The classification target is a price bracket, not a verified cabin class.

### Q55. Why does the saved class order look unusual?

`LabelEncoder` stores labels in alphabetical order: **High, Low, Medium, Premium**. That is not ascending price order. The API uses the saved class list to map predicted integer IDs and probability positions back to names. Assuming index zero means Low would be wrong.

### Q56. Why does the frontend show only three price groups?

The frontend does not place flight cards directly into the classifier's four labels. It sorts all options by `numericPrice` and partitions them into three relative display groups: Low Pricing, Medium Pricing, and High Pricing. The classifier's `predictedTier` is kept in the mapped data, but the displayed group is based on price rank.

### Q57. What is the grouping rule for the eight sample options?

For more than three results, Low gets `max(2, floor(n * 0.30))` options and Medium gets `max(2, floor(n * 0.35))`; High gets the rest. With eight options, this gives **2 Low, 2 Medium, and 4 High**. Sorting keeps earlier groups no more expensive than later groups, but equal prices can cross a group boundary. The code's claim of strict less-than ordering is therefore stronger than what ties allow.

---

## 11. Results and metric interpretation

### Q58. What results can I quote?

The repository's saved held-out results are:

- **XGBoost regressor:** RMSE INR 1,378.52; MAE INR 742.73; R-squared 0.9081.
- **CatBoost regressor:** RMSE INR 1,432.18; MAE INR 824.90; R-squared 0.9008.
- **Ensemble:** RMSE INR 1,375.46; MAE INR 767.81; R-squared 0.9085.
- **XGBoost classifier:** accuracy 85.71%; weighted F1 0.8570.

Describe these as recorded test-set results. They were not independently reproduced by retraining for this guide.

### Q59. What is MAE?

Mean absolute error is the average absolute difference between a predicted price and the true price. The ensemble's recorded MAE of INR 767.81 means that its absolute error averaged that amount across the test examples. It does not mean every estimate is within INR 768 or that future predictions have the same average error.

### Q60. What is RMSE?

Root mean squared error squares each error, averages those values, and takes the square root. Squaring gives large errors more influence. RMSE is useful here because a few very inaccurate premium-fare estimates matter. It remains on the rupee scale when calculated after inverse-transforming predictions, as the held-out report does.

### Q61. What is R-squared? Is 0.9085 equal to 90.85% accuracy?

R-squared compares the model's squared errors with those of predicting the test target's mean. A value of 0.9085 indicates that the model accounts for about 90.85% of test-set price variation under that measure. It is **not** the percentage of exact prices predicted correctly, and it is **not** a guarantee that each fare is 90.85% accurate.

### Q62. How much better is the ensemble?

Its recorded RMSE is only INR 3.06 lower than XGBoost's, while its MAE is INR 25.08 higher. Its R-squared improves by 0.0004. The benefit is small on this split, and there is no uncertainty analysis demonstrating that it is statistically significant. Keeping a single XGBoost model could be reasonable if lower inference cost mattered more than that small RMSE improvement.

### Q63. What do classifier accuracy, F1, and the confusion matrix mean?

Accuracy is the proportion of labels predicted correctly. F1 combines precision and recall; the weighted F1 averages class results according to their support. In the saved matrix, rows are true classes and columns are predicted classes, both ordered High, Low, Medium, Premium. The diagonal counts are 416, 552, 420, and 406. Their sum is 1,794 correct predictions out of 2,093 test rows.

### Q64. What are the recorded cross-validation results?

XGBoost regressor log RMSE is 0.1313, CatBoost regressor log RMSE is 0.1585, and classifier accuracy is 0.8322. The log RMSE values cannot be directly compared with the held-out RMSE values in rupees. Cross-validation also uses smaller model budgets than final training, so it is not evaluating an identical final-model configuration.

---

## 12. Backend, API, and inference

### Q65. Which API endpoints exist?

- `GET /`, `GET /api/status`, and `GET /api/health`: model status information.
- `POST /api/predict`: predict one supplied flight specification.
- `POST /api/search`: estimate fares for eight predefined flight templates on a selected route and date.
- `OPTIONS`: respond to browser CORS preflight requests.

Unsupported paths return 404. The backend's default port is 5001, with an environment variable `PORT` override.

### Q66. What does a prediction request look like?

```json
{
  "source": "Delhi",
  "destination": "Cochin",
  "airline": "IndiGo",
  "dep_hour": 10,
  "duration_mins": 120,
  "stops": 1,
  "day": 15,
  "month": 6,
  "additional_info": "No Info"
}
```

The API also accepts several alternate field names, such as `depHour` and `durationMins`. The response includes individual model prices, ensemble price, predicted tier, tier probabilities, and the normalized features used.

### Q67. What do get_param and validate_predict_inputs do?

`get_param` returns the first supplied non-empty value among accepted key names. `validate_predict_inputs` checks required fields, normalizes city aliases, checks supported cities, converts numerical values, and applies range checks. It returns either an error message or a normalized parameter dictionary, keeping preparation separate from validation.

### Q68. Which ranges are checked?

For `/api/predict`, departure hour must be 0-23, duration 20-1,800 minutes, stops 0-5, day 1-31, and month 1-12. The search endpoint checks city names and day/month ranges. These checks do not validate a complete calendar date, so an impossible day/month combination can pass. Integer conversion is also not a strict rejection of all fractional JSON numbers, and the backend does not explicitly reject identical source and destination.

### Q69. What does prepare_input do?

It starts with a single zero-filled pandas row using the saved regression columns. It fills six numerical features, calculates the night flag, and activates matching airline, source, destination, and additional-information indicators. Unknown airlines may use `Airline_other`; unknown additional information falls back to the No Info representation. This makes the row structurally match the saved models.

### Q70. How are aliases handled, and why does spelling matter?

Aliases map airport codes and names to training categories: DEL to Delhi, BOM to Mumbai, COK to Cochin, and Bengaluru or Bangalore to `Banglore`, for example. A human spelling improvement is not enough if it stops matching the model's feature names. The project preserves the training spelling internally while displaying a Bengaluru badge for BLR.

### Q71. What is CORS, and why is it present?

CORS tells browsers whether JavaScript from another origin can access the API response. The frontend and backend run on different local ports and can be hosted separately. The current server allows all origins with `Access-Control-Allow-Origin: *`. That supports the demo integration but is not authentication, authorization, or a rate limit.

### Q72. How does the server handle multiple requests and model loading?

Models are loaded once when `server.py` starts. A `ThreadingMixIn` server handles connections in separate threads and permits address reuse. This avoids loading models for every request, but it is not a production capacity guarantee. Missing or incompatible artifacts can prevent startup; malformed JSON shapes and model exceptions do not have comprehensive centralized handling.

---

## 13. React interface and data flow

### Q73. What state does App manage?

It manages source, destination, date, the active screen, selected flight, demo user, and modal visibility. The starting route is DEL to BOM and the starting date is `2026-09-15`. Sharing route state at this level lets the form, results, globe, and ticket flow receive the same selection.

### Q74. How does navigation work without a router?

`activeTheme` chooses which component is rendered. The states are `constellation` for the introduction, `spinner` for the route-selection screen, and `coherent` for results. Here, `spinner` is a screen name, not just a loading indicator. These are React state transitions rather than separate browser routes with URL history.

### Q75. When are fares fetched?

`CoherentView` uses an effect depending on source, destination, and date. It fetches when the results screen mounts or those inputs change. The Search button on the route-selection screen switches to results; the Search button inside the results screen scrolls to existing results. It does not independently force another request if the inputs remain unchanged.

### Q76. Why is there a cancelled flag in the effect?

An earlier request can finish after the route changes or the component is unmounted. The effect cleanup sets `cancelled`, so the old response does not update that instance's state. This avoids stale UI updates. It does not cancel the actual HTTP request; AbortController would be a separate improvement.

### Q77. How are loading, errors, and empty results represented?

The screen has separate loading, error, unsupported-route, and no-results branches. Loading shows a spinner and server-wakeup message. Unsupported routes show an explanation. However, most API failures are caught by the shared fare helper and replaced with offline sample data, so they may not reach the screen's error branch.

### Q78. Why keep numericPrice separate from formattedPrice?

A numerical amount is suitable for sorting and arithmetic. A formatted string, such as `INR 8,650`, is suitable for display. Sorting price strings can produce incorrect ordering. The online search response supplies both forms; the offline sample objects currently omit `numericPrice`, which creates a later booking-total problem.

---

## 14. Globe, animation, and mobile behaviour

### Q79. Why add a 3D globe?

It makes origin and destination geographically visible and gives the project a distinctive route visualization. It is a presentation feature; the globe is not an input to the fare model. Latitude, longitude, and geographical distance are not included in the current trained feature schema.

### Q80. Which library actually renders the globe?

`Globe3D.jsx` imports `react-globe.gl`. That library provides the globe, route arcs, markers, camera controls, and underlying 3D rendering. Although React Three Fiber and Drei are listed in the package file, the active globe component does not use them directly. The globe's image and bump textures are requested from external unpkg URLs.

### Q81. How does the airplane move?

`getArcPoint` interpolates between coordinates along a spherical route and adds sinusoidal altitude for the arc. `requestAnimationFrame` drives a repeating 4.2-second animation. React position updates are throttled to roughly every 50 milliseconds, or about 20 updates per second, to reduce overlay recreation. This is animated visualization, not real aircraft tracking.

### Q82. Why use useMemo and useRef?

`useMemo` retains computed midpoint, route arc, and static-marker data when their inputs do not change. `useRef` provides access to the globe instance and its camera/controls. Refs are also used elsewhere for timeout tracking. These choices reduce repeated work and let effects interact with imperative APIs without placing the API objects in React state.

### Q83. What mobile improvements are in the source?

The globe dimensions depend on viewport width, resize updates use animation frames, touch rotation/panning is disabled for coarse pointers, and the container permits vertical touch scrolling. CSS uses responsive layouts, horizontal overflow controls, safe-area padding, and at least 16-pixel mobile input fonts to avoid iOS input zoom. These are implemented accommodations, not a verified cross-device test report.

### Q84. Is accessibility complete?

No. Some controls use native inputs and titles, and smooth scrolling respects reduced-motion preference in CSS. But clickable fare cards are `div` elements without equivalent keyboard activation, modal focus management is not comprehensive, and the JavaScript globe animation does not explicitly respect reduced-motion preference. You can describe the existing measures without claiming full accessibility compliance.

---

## 15. Booking, accounts, and PDF tickets

### Q85. How does the booking demo work?

Selecting a result opens `FlightResultsModal`. The flow moves through passengers, payment, processing, and ticket states. Users can add one to six passengers. The current passenger check requires a non-empty name and an age greater than zero. The simulated processing timeout completes after 1.8 seconds.

### Q86. Are payment and identity upload real integrations?

No. Card and UPI fields demonstrate a payment interface, but no payment API is called. The identity-file input stores only the selected filename in component state; no upload, storage, or identity verification is implemented. Use made-up sample data when demonstrating these screens rather than treating them as secure collection tools.

### Q87. How are prices, seats, and booking identifiers generated?

The total is `unitPrice * passengerCount`. The sample fare breakdown uses approximately 82% base fare, 13% taxes, and the remaining amount as other charges. Those percentages are UI assumptions, not airline-provided billing. Booking reference, PNR, seat, flight number, and gate details are locally generated demo values, with no inventory verification.

### Q88. Why use jsPDF, and what does it generate?

jsPDF produces a PDF directly in the browser, without a ticket-generation backend. The code draws a boarding-pass-style page with route, passenger, date, times, fare information, and a decorative barcode. Users can download one passenger ticket or a combined PDF with one page per passenger. The PDF explicitly says it is a student/portfolio demo and not valid for travel.

### Q89. Does login authenticate a password?

No. `LoginModal` waits 500 milliseconds and calls a success callback with a fixed demo name and the entered email. Password verification, account lookup, sessions, and persistent user storage are absent. `CreateAccountModal` shows a success message and confetti without saving an account or sending an email. Security-themed interface text is not evidence of those backend capabilities.

### Q90. Why clean up timeouts?

If a modal closes or a component unmounts while a delayed action is pending, cleanup prevents that action from unnecessarily advancing the UI afterward. The payment flow tracks and clears its timeout. This is an example of managing the lifecycle of asynchronous work. It does not turn the simulated payment into a real transaction.

---

## 16. Errors, fallbacks, and limitations

### Q91. What happens when the search backend is unavailable?

The fare helper returns eight hardcoded sample estimates marked `isOfflineFallback: true`, with an offline notice in the returned data. These samples are fixed and do not use the chosen route or date to calculate a fare. The active results screen does not visibly render that offline notice, so a user may mistake the sample prices for model output. This is an important current limitation.

### Q92. Why can an offline booking show a zero total?

Offline sample objects contain formatted price strings but no `numericPrice`. The booking modal sets `unitPrice = flight.numericPrice || 0`, so it can calculate a zero amount despite displaying a sample fare string. The guide documents this issue; it does not change the code. A fix would supply valid numerical sample amounts and keep the demo status visible throughout the flow.

### Q93. Why are unknown routes or airlines risky?

The API checks city membership, not whether a particular directed route was represented during training. Unknown airlines can be mapped to `other`, but that category was learned from only a few rare historical airlines. For example, the sample options include names that do not directly match the trained airline categories. Structural input validity is not the same as statistical familiarity.

### Q94. What else should I be honest about?

The sample schedules and durations are reused across routes. No year or booking lead time is modeled. Class probabilities are not calibrated uncertainty intervals for price. Hardcoded Blueprint feature-importance percentages and MLInsights descriptions are not dynamically calculated from prediction results. The current API has no request-size limit, rate limit, authentication, or complete schema/error handling. These are concrete limits, not evidence that every demo request fails.

---

## 17. Running, testing, and deployment

### Q95. How do I run the project locally?

Use compatible Python and Node environments. Install the Python packages from `requirements.txt` and frontend packages from the existing lockfile. The saved model artifacts must be present before starting the server.

```bash
# Terminal 1: Python backend
python3 -m pip install -r requirements.txt
python3 server.py

# Terminal 2: React frontend
npm ci
npm run dev
```

Vite is configured for port **5174**, and the frontend uses `http://localhost:5001` for API calls on localhost. If port 5174 is busy, Vite may select another port. The API URL does not automatically follow a changed backend port.

### Q96. How do I train and test it?

```bash
# Retrains models and overwrites saved artifacts and reports
python3 FLIGHT1.py

# Checks HTTP status codes against a running local server
python3 verify_api.py

# Builds frontend output into dist
npm run build
```

The API verification script checks ten valid/invalid cases, including missing fields, numerical ranges, fake cities, and search. It imports `requests`, which is not listed in the current requirements file. It checks status codes rather than full prediction correctness, and prints a result without setting a failing process exit code when checks fail. These commands were inspected, not executed for this guide.

### Q97. What deployment configuration exists?

`render.yaml` specifies Python dependency installation and `python server.py`, with Python 3.9.6 configured. `Procfile` also starts the backend. Vercel and Netlify configurations build the Vite frontend into `dist`; Netlify includes a single-page-app redirect. On non-localhost domains, the frontend uses a hardcoded Render backend URL. These files establish deployment intent, not proof that the hosts are currently online or that all pinned packages install on that Python version.

### Q98. What tests would matter before presenting or releasing it?

Check that feature preparation agrees between training and inference; aliases and reference categories map correctly; an actual online request returns valid prices and class mappings; and sorted groups preserve numerical order. Test offline status visibility and booking totals, malformed/non-object JSON, invalid full dates, rapid route changes, and keyboard access. For model quality, evaluate unseen routes and newer dates separately. A frontend build alone cannot verify these behaviours.

---

## 18. Hard interview questions and future work

### Q99. Why not use a simpler model?

"Boosted trees are reasonable for nonlinear tabular relationships, but I should compare them against a simple baseline before claiming that the extra complexity is necessary. The current repository records XGBoost, CatBoost, and their ensemble; it does not include a full simpler-model benchmark."

This answer shows judgment: a strong developer can explain the chosen model without pretending unperformed experiments exist.

### Q100. How would you improve the project first?

"I would first make the output trustworthy: clearly label demo schedules and offline estimates, fix missing numerical fallback prices, and restrict or flag routes with weak training coverage. Then I would use newer data, a fitted preprocessing pipeline, chronological or route-based evaluation, and saved tier boundaries. Real airline inventory, secure authentication, persistent bookings, and a payment gateway would be later integrations with their own validation and error handling."

### Follow-up: how would you check future-date performance?

Use earlier records for training and later records for testing instead of mixing dates randomly. Evaluate each route and price range, not only an overall score. March-June 2019 data cannot establish performance for 2026 fares. Newer months and years, plus booking lead time, would be needed to support stronger forecasting claims.

### Follow-up: can you explain why a fare is high?

The inputs can suggest relevant factors, but a particular prediction needs model-derived explanation rather than a hardcoded percentage. Feature importance or SHAP could be added and validated. Even then, statistical associations do not establish that a factor causally increased the airline's actual fare.

### Follow-up: how would you make it faster?

Measure first. `/api/search` currently prepares and predicts eight one-row examples separately. Batch preparation and inference could reduce repeated overhead. The globe already memoizes static data and throttles marker updates. Whether to cache responses or simplify the ensemble depends on measured latency and model/data freshness; those optimizations are not implemented in the current code.

### Follow-up: what was the hardest part?

A defensible technical example is keeping the training feature representation consistent with API inputs: city aliases, dummy baselines, column ordering, arrival-hour calculation, and class ordering. Only describe this as your personal hardest challenge if it actually was. Be ready to show `prepare_input` and explain one feature row rather than memorizing a story.

### Follow-up: what did you learn?

"I learned that model quality and application correctness are different problems. A good recorded score does not prevent wrong category mapping, stale data, unclear fallback behaviour, or incorrect UI totals. I also learned how preprocessing, saved metadata, API validation, and React state connect a trained model to an interactive application."

### Follow-up: what makes the project different?

Its combination of regression, classification, an interactive route globe, API integration, and a browser ticket demo creates a complete portfolio demonstration. The distinction is the integration and learning demonstrated, not an unsupported claim that it beats commercial booking systems.

### Suggested live interview demonstration

1. Explain the purpose and state that schedules and booking are demos.
2. Show origin, destination, date selection, swap, and the globe.
3. Explain how the results request reaches `/api/search`.
4. Show the three relative price groups; distinguish them from four classifier labels.
5. Walk through a sample passenger and ticket download using fictional details.
6. Show the recorded metrics and explain one error metric correctly.
7. Finish with one concrete limitation and your highest-priority improvement.

---

## 19. Quick revision sheet

### Facts to remember

- **Name:** FlyFinder.
- **Purpose:** fare estimation and a flight-intelligence portfolio demo.
- **Data:** 10,683 raw rows, 10,461 cleaned rows; journey dates from March-June 2019.
- **Split:** 8,368 train and 2,093 test rows; extra validation split within training.
- **Features:** 32 saved inputs; six numerical and 26 indicator features.
- **Regression:** XGBoost and CatBoost trained on `log1p(Price)`.
- **Ensemble:** average predicted logs, then `expm1`.
- **Classification:** XGBoost; Low, Medium, High, Premium from training-price quartiles.
- **Saved class order:** High, Low, Medium, Premium.
- **UI grouping:** sort by numerical fare, then partition into three relative groups.
- **Recorded ensemble results:** RMSE INR 1,375.46; MAE INR 767.81; R-squared 0.9085.
- **Recorded classifier accuracy:** 85.71%; weighted F1 0.8570.
- **Backend:** Python standard-library HTTP server; default port 5001.
- **Frontend:** React + Vite + Tailwind; configured dev port 5174.
- **Visualization:** react-globe.gl; animation represents a sample route.
- **Tickets:** generated in the browser with jsPDF; not valid for travel.
- **Accounts and payments:** simulated, without persistence or real transaction handling.
- **Main risk:** historical, narrow data does not establish reliable future fares.

### Terms you should understand

- **Feature:** an input the model uses.
- **Target:** what the model learns to predict.
- **Inference:** using a trained model on an input.
- **Regression:** predicting a numerical amount.
- **Classification:** predicting a category.
- **One-hot encoding:** representing categories with indicator columns.
- **Overfitting:** fitting training patterns that do not generalize well.
- **Leakage:** evaluation information improperly influences fitting or choices.
- **Cross-validation:** repeating evaluation across held-out folds.
- **Ensemble:** combining multiple model outputs.
- **API:** the request/response interface connecting frontend and backend.
- **Fallback:** alternate behaviour used when the normal service fails.
- **Distribution shift:** real usage differs from the data on which a model learned.

### Five answers worth practising aloud

1. "The project estimates fares from historical patterns; it does not retrieve live airline inventory."
2. "The regressors predict log prices, and the ensemble averages in log space before converting back into rupees."
3. "R-squared 0.9085 is a test-set variation measure, not 90.85% price accuracy."
4. "The classifier has four learned tiers, but the frontend uses three price-ranked display groups."
5. "My next priority is newer data, better evaluation, and clearer separation of model output and demo behaviour."

### Final practice prompt

Without looking at the guide, explain the journey from one CSV row to one displayed fare. Include cleaning, features, saved columns, model outputs, inverse transformation, JSON, and React rendering. Then explain what happens when the API is unavailable. If you can do both clearly, you understand the project's central workflow.

---

## 20. Source map

These are the local project sources used to prepare this guide. Links are relative to this Markdown file.

- [FLIGHT1.py](FLIGHT1.py): data preparation, split, encoding, model settings, log targets, ensemble, classification bins, evaluation, and artifact generation.
- [Flight_Fare.csv](Flight_Fare.csv): raw columns, row counts, date coverage, category coverage, and price observations. Counts and quartiles were checked against the local file.
- [server.py](server.py): artifact loading, aliases, validation, feature preparation, endpoints, sample schedules, inference, CORS, and threaded serving.
- [metrics.json](metrics.json) and [metrics.md](metrics.md): saved numerical performance results. These report historical runs; training was not repeated for this guide.
- `reg_columns.pkl`, `clf_columns.pkl`, and `label_encoder_classes.pkl`: checked feature count, shared schema, and class order.
- [package.json](package.json) and [requirements.txt](requirements.txt): declared tools, scripts, and versions.
- [src/App.jsx](src/App.jsx): shared state, active screens, modal wiring, and reachable flow.
- [src/utils/farePredictor.js](src/utils/farePredictor.js): backend address selection, requests, date extraction, price grouping, and fallback records.
- [src/components/CoherentView.jsx](src/components/CoherentView.jsx): effects, loading/error branches, result ordering, and clickable cards.
- [src/components/HeroSection.jsx](src/components/HeroSection.jsx): airport and date selection, including the 2026-2027 date range.
- [src/components/Globe3D.jsx](src/components/Globe3D.jsx): spherical interpolation, markers, camera, resize/touch handling, and animation.
- [src/components/FlightResultsModal.jsx](src/components/FlightResultsModal.jsx): passenger checks, payment simulation, price calculations, upload filename handling, and ticket PDFs.
- [src/components/LoginModal.jsx](src/components/LoginModal.jsx) and [src/components/CreateAccountModal.jsx](src/components/CreateAccountModal.jsx): simulated account actions.
- [src/components/BlueprintView.jsx](src/components/BlueprintView.jsx), [src/components/MLInsightsModal.jsx](src/components/MLInsightsModal.jsx), and [src/components/HowItWorks.jsx](src/components/HowItWorks.jsx): auxiliary UI and static explanatory content, with reachability checked in App.
- [src/data/airports.js](src/data/airports.js), [src/utils/geo.js](src/utils/geo.js), and [src/index.css](src/index.css): airport metadata, geometry helpers, and mobile styling.
- [verify_api.py](verify_api.py): existing status-code verification cases and their limits.
- [vite.config.js](vite.config.js), [render.yaml](render.yaml), [netlify.toml](netlify.toml), [vercel.json](vercel.json), and [Procfile](Procfile): local startup and intended deployment configuration.

**Guide verification:** source files, dataset counts, training split sizes, quartile values, saved feature schema, saved class order, and recorded metrics were checked. Application code was not changed. Full training, runtime API checks, payment/account integrations, and hosted deployment were not executed or verified.
