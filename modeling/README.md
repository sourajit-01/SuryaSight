# SuryaSight local model lab

This optional Python project compares a month-of-year median baseline with an interpretable L2-regularised regression (Ridge). It is independent of the website, which uses its own deterministic calculation and does not call this API.

## Run with the synthetic fixture

From the website repository root, with Python 3.10+:

```sh
python -m venv .venv
# macOS/Linux: source .venv/bin/activate
# Windows cmd: .venv\Scripts\activate.bat
python -m pip install -r modeling/requirements.txt
python -m modeling.evaluate
python -m modeling.evaluate --cutoff 2025-01
python -m unittest discover -s modeling/tests -v
python -m uvicorn modeling.api:app --host 127.0.0.1 --port 8000
```

Use GET `http://127.0.0.1:8000/health` to check status. POST `http://127.0.0.1:8000/predict` accepts JSON:

```json
{"month":3,"capacity_kw":3,"synthetic_solar_index":128}
```

It returns two point estimates in kWh, data mode, limitations and model version. The solar index is a fabricated fixture feature, not a measured district value or an official weather input. The API deliberately cannot access evaluation files and should remain local. No prediction intervals are fitted.

## Evaluate authorised data privately

Only in the environment authorised by the organiser: inspect the supplied data dictionary locally before mapping any fields. Do not share the files, field examples, derived summaries, reports or trained models with AI tools or include them in a repo or deployment. Keep all restricted inputs and outputs **outside** this project. The checked-in fixture is completely fabricated and can be regenerated via `python -m modeling.fixture`.

Prepare a mapping JSON with these keys, mapping each to its verified column name in your private CSV:

| Key | Expected value |
| --- | --- |
| `household` | Stable pseudonymous group identifier; string. |
| `month` | Observation month, YYYY-MM. One row per household per month. |
| `capacity_kw` | Installed system capacity, positive kW. |
| `generation_kwh` | Monthly solar generation in kWh; explicitly measure or designate a proxy. Never substitute household consumption or grid exports for generation. |
| `irradiance` (optional) | Finite nonnegative site/month covariate in consistent units. Omit if unavailable at prediction time. |

Resolve units, duplicates and unavoidable missingness per the authorised data dictionary before invoking the workflow. No organiser field name is assumed. Example command with hypothetical private locations:

```sh
python -m modeling.evaluate --csv /private/monthly.csv --mapping /private/mapping.json --target-kind measured --cutoff 2025-01
```

Use `--target-kind proxy` for inferred generation and interpret its errors as proxy errors, not measured performance. Omit the cutoff when the eligible dates do not support a temporal holdout.

### Evaluation terms

A deterministic household-level split holds out 25% of households with no group overlap. With an optional cutoff, the model fits only earlier months of training households and evaluates only later months of held-out households. The baseline uses training-only month medians (training global median for an unseen month). Ridge learns yield (generation divided by kW) from month indicators and the optional covariate. Monthly generation MAE is computed only after converting both models' outputs back to kWh. The default Ridge penalty is fixed beforehand, not tuned on the held-out rows. Use group-aware validation within the training side if tuning later. Synthetic results demonstrate the evaluation procedure, not Odisha field performance.
