import math
from typing import Any
import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar
from scipy.stats import binom, norm

CLUSTER_N = 10


def classify_reliability_level(x: float) -> str:
    """Classify working sensor count or mean availability into control-room severity levels."""
    if x >= 9.0:
        return "Healthy"
    if x >= 8.0:
        return "Degraded"
    if x >= 7.0:
        return "Critical"
    return "Failure risk"


def level_color(level: str) -> str:
    return {
        "Healthy": "#2E9E5B",
        "Degraded": "#EAB308",
        "Critical": "#E8871E",
        "Failure risk": "#DC2626",
    }.get(level, "#64748B")


def compute_pmf(df: pd.DataFrame, n_nodes: int = CLUSTER_N) -> dict[str, Any]:
    total = int(len(df))
    counts_map = {x: 0 for x in range(n_nodes + 1)}
    if total > 0:
        vc = df["nodes_active"].value_counts().to_dict()
        for k, v in vc.items():
            idx = int(k)
            if 0 <= idx <= n_nodes:
                counts_map[idx] = int(v)

    mean_x = float(sum(x * (counts_map[x] / total) for x in range(n_nodes + 1))) if total > 0 else 0.0
    p_hat = mean_x / n_nodes if n_nodes > 0 else 0.0

    rows = []
    cum_prob = 0.0
    for x in range(n_nodes + 1):
        freq = counts_map[x]
        prob = (freq / total) if total > 0 else 0.0
        cum_prob += prob
        binom_prob = float(binom.pmf(x, n_nodes, p_hat)) if total > 0 else 0.0
        level = classify_reliability_level(float(x))
        rows.append(
            {
                "x": x,
                "frequency": freq,
                "probability": round(prob, 6),
                "cumulative_probability": round(min(1.0, cum_prob), 6),
                "binomial_pmf": round(binom_prob, 6),
                "level": level,
                "color": level_color(level),
            }
        )

    pmf_sum = round(sum(r["frequency"] / total for r in rows), 6) if total > 0 else 0.0
    mae = float(np.mean([abs(r["probability"] - r["binomial_pmf"]) for r in rows])) if total > 0 else 0.0
    rmse = float(np.sqrt(np.mean([(r["probability"] - r["binomial_pmf"]) ** 2 for r in rows]))) if total > 0 else 0.0

    return {
        "n_nodes": n_nodes,
        "total_records": total,
        "p_hat": round(p_hat, 6),
        "pmf_sum": pmf_sum,
        "binomial_fit_mae": round(mae, 6),
        "binomial_fit_rmse": round(rmse, 6),
        "distribution": rows,
    }


def compute_moments(df: pd.DataFrame, n_nodes: int = CLUSTER_N) -> dict[str, Any]:
    pmf_data = compute_pmf(df, n_nodes=n_nodes)
    dist = pmf_data["distribution"]
    total = pmf_data["total_records"]
    if total == 0:
        return {
            "total_records": 0,
            "n_nodes": n_nodes,
            "expected_x": 0.0,
            "expected_x2": 0.0,
            "variance": 0.0,
            "std_dev": 0.0,
            "skewness": 0.0,
            "excess_kurtosis": 0.0,
            "p_hat": 0.0,
            "binomial_variance": 0.0,
            "min_x": 0,
            "max_x": 0,
            "median_x": 0.0,
            "iqr_x": 0.0,
        }

    xs = np.array([r["x"] for r in dist], dtype=float)
    ps = np.array([r["frequency"] / total for r in dist], dtype=float)

    e_x = float(np.sum(xs * ps))
    e_x2 = float(np.sum((xs ** 2) * ps))
    var_x = max(0.0, e_x2 - (e_x ** 2))
    std_x = math.sqrt(var_x)

    if std_x > 1e-12:
        skew = float(np.sum(((xs - e_x) ** 3) * ps) / (std_x ** 3))
        kurt = float(np.sum(((xs - e_x) ** 4) * ps) / (std_x ** 4) - 3.0)
    else:
        skew = 0.0
        kurt = 0.0

    p_hat = e_x / n_nodes
    binom_var = n_nodes * p_hat * (1.0 - p_hat)

    vals = df["nodes_active"].to_numpy(dtype=float)
    q25, q50, q75 = np.percentile(vals, [25, 50, 75])

    return {
        "total_records": total,
        "n_nodes": n_nodes,
        "expected_x": round(e_x, 6),
        "expected_x2": round(e_x2, 6),
        "variance": round(var_x, 6),
        "std_dev": round(std_x, 6),
        "skewness": round(skew, 6),
        "excess_kurtosis": round(kurt, 6),
        "p_hat": round(p_hat, 6),
        "binomial_variance": round(binom_var, 6),
        "min_x": int(np.min(vals)),
        "max_x": int(np.max(vals)),
        "median_x": round(float(q50), 4),
        "iqr_x": round(float(q75 - q25), 4),
    }


def _eval_empirical_mgf(t: float, xs: np.ndarray, ps: np.ndarray) -> float:
    return float(np.sum(np.exp(t * xs) * ps))


def compute_mgf(df: pd.DataFrame, n_nodes: int = CLUSTER_N, num_points: int = 41) -> dict[str, Any]:
    moments = compute_moments(df, n_nodes=n_nodes)
    pmf_data = compute_pmf(df, n_nodes=n_nodes)
    total = pmf_data["total_records"]
    if total == 0:
        return {
            "total_records": 0,
            "m_zero": 0.0,
            "curve": [],
            "comparison": [],
        }

    xs = np.array([r["x"] for r in pmf_data["distribution"]], dtype=float)
    ps = np.array([r["frequency"] / total for r in pmf_data["distribution"]], dtype=float)
    p_hat = moments["p_hat"]
    q_hat = 1.0 - p_hat

    t_grid = np.linspace(-1.0, 1.0, num_points)
    curve = []
    for t in t_grid:
        t_val = round(float(t), 4)
        emp_m = _eval_empirical_mgf(t_val, xs, ps)
        bin_m = float((q_hat + p_hat * math.exp(t_val)) ** n_nodes)
        curve.append(
            {
                "t": t_val,
                "empirical_mgf": round(emp_m, 6),
                "binomial_mgf": round(bin_m, 6),
                "log_empirical_mgf": round(math.log(max(emp_m, 1e-12)), 6),
                "log_binomial_mgf": round(math.log(max(bin_m, 1e-12)), 6),
            }
        )

    m0 = _eval_empirical_mgf(0.0, xs, ps)

    # High-accuracy 5-point central finite difference derivatives at t = 0
    h1 = 1e-4
    m_prime_0 = (
        -_eval_empirical_mgf(2 * h1, xs, ps)
        + 8.0 * _eval_empirical_mgf(h1, xs, ps)
        - 8.0 * _eval_empirical_mgf(-h1, xs, ps)
        + _eval_empirical_mgf(-2 * h1, xs, ps)
    ) / (12.0 * h1)

    h2 = 1e-3
    m_double_prime_0 = (
        -_eval_empirical_mgf(2 * h2, xs, ps)
        + 16.0 * _eval_empirical_mgf(h2, xs, ps)
        - 30.0 * m0
        + 16.0 * _eval_empirical_mgf(-h2, xs, ps)
        - _eval_empirical_mgf(-2 * h2, xs, ps)
    ) / (12.0 * (h2 ** 2))

    var_mgf = max(0.0, m_double_prime_0 - (m_prime_0 ** 2))
    std_mgf = math.sqrt(var_mgf)

    comparison = [
        {
            "metric": "M(0) Normalization",
            "symbol": "M_X(0)",
            "direct_value": 1.0,
            "mgf_value": round(m0, 6),
            "abs_diff": round(abs(1.0 - m0), 8),
        },
        {
            "metric": "First Moment / Expectation",
            "symbol": "E(X) = M'(0)",
            "direct_value": round(moments["expected_x"], 6),
            "mgf_value": round(m_prime_0, 6),
            "abs_diff": round(abs(moments["expected_x"] - m_prime_0), 8),
        },
        {
            "metric": "Second Moment",
            "symbol": "E(X²) = M''(0)",
            "direct_value": round(moments["expected_x2"], 6),
            "mgf_value": round(m_double_prime_0, 6),
            "abs_diff": round(abs(moments["expected_x2"] - m_double_prime_0), 8),
        },
        {
            "metric": "Variance",
            "symbol": "Var(X) = M''(0) - [M'(0)]²",
            "direct_value": round(moments["variance"], 6),
            "mgf_value": round(var_mgf, 6),
            "abs_diff": round(abs(moments["variance"] - var_mgf), 8),
        },
        {
            "metric": "Standard Deviation",
            "symbol": "σ = √Var(X)",
            "direct_value": round(moments["std_dev"], 6),
            "mgf_value": round(std_mgf, 6),
            "abs_diff": round(abs(moments["std_dev"] - std_mgf), 8),
        },
    ]

    return {
        "total_records": total,
        "m_zero": round(m0, 6),
        "m_prime_0": round(m_prime_0, 6),
        "m_double_prime_0": round(m_double_prime_0, 6),
        "var_mgf": round(var_mgf, 6),
        "std_mgf": round(std_mgf, 6),
        "curve": curve,
        "comparison": comparison,
    }


def compute_reliability(df: pd.DataFrame, k_sigma: float = 1.0, n_nodes: int = CLUSTER_N) -> dict[str, Any]:
    moments = compute_moments(df, n_nodes=n_nodes)
    pmf_data = compute_pmf(df, n_nodes=n_nodes)
    total = pmf_data["total_records"]
    if total == 0:
        return {
            "total_records": 0,
            "k_out_of_n": [],
            "series_reliability": 0.0,
            "parallel_reliability": 0.0,
            "r_6_of_10": 0.0,
            "r_8_of_10": 0.0,
            "mttf_summary": {},
        }

    dist = pmf_data["distribution"]
    p_hat = moments["p_hat"]
    probs = [r["frequency"] / total for r in dist]

    k_out_of_n = []
    for m in range(1, n_nodes + 1):
        emp_r = sum(probs[m:])
        bin_r = float(sum(binom.pmf(x, n_nodes, p_hat) for x in range(m, n_nodes + 1)))
        k_out_of_n.append(
            {
                "m": m,
                "label": f"{m}-of-{n_nodes}",
                "empirical_reliability": round(emp_r, 6),
                "binomial_reliability": round(bin_r, 6),
            }
        )

    series_rel = float(p_hat ** n_nodes)
    parallel_rel = float(1.0 - (1.0 - p_hat) ** n_nodes)

    r_6 = next((r["empirical_reliability"] for r in k_out_of_n if r["m"] == 6), 0.0)
    r_8 = next((r["empirical_reliability"] for r in k_out_of_n if r["m"] == 8), 0.0)

    # MTTF-style operational summary (each slot = 15 mins = 0.25 hours)
    failure_prob_6 = max(1.0 - r_6, 1.0 / max(total, 1))
    mttf_slots = 1.0 / failure_prob_6 if r_6 < 1.0 else float(total)
    mttf_hours = mttf_slots * 0.25
    expected_node_hours_day = moments["expected_x"] * 24.0

    # Level breakdown counts
    level_counts = {"Healthy": 0, "Degraded": 0, "Critical": 0, "Failure risk": 0}
    for val in df["nodes_active"]:
        lvl = classify_reliability_level(float(val))
        level_counts[lvl] += 1

    return {
        "total_records": total,
        "n_nodes": n_nodes,
        "p_hat": moments["p_hat"],
        "k_out_of_n": k_out_of_n,
        "series_reliability": round(series_rel, 6),
        "parallel_reliability": round(parallel_rel, 8),
        "r_6_of_10": round(r_6, 6),
        "r_8_of_10": round(r_8, 6),
        "level_counts": [
            {
                "level": lvl,
                "count": cnt,
                "percentage": round((cnt / total) * 100.0, 2),
                "color": level_color(lvl),
            }
            for lvl, cnt in level_counts.items()
        ],
        "mttf_summary": {
            "slot_duration_minutes": 15,
            "expected_node_hours_per_day": round(expected_node_hours_day, 2),
            "max_node_hours_per_day": n_nodes * 24,
            "mttf_slots_m6": round(mttf_slots, 2),
            "mttf_hours_m6": round(mttf_hours, 2),
            "availability_percent": round(moments["p_hat"] * 100.0, 2),
        },
    }


def compute_chernoff(df: pd.DataFrame, n_nodes: int = CLUSTER_N) -> dict[str, Any]:
    pmf_data = compute_pmf(df, n_nodes=n_nodes)
    total = pmf_data["total_records"]
    if total == 0:
        return {"total_records": 0, "bounds": []}

    xs = np.array([r["x"] for r in pmf_data["distribution"]], dtype=float)
    ps = np.array([r["frequency"] / total for r in pmf_data["distribution"]], dtype=float)
    p_hat = pmf_data["p_hat"]

    bounds = []
    for a in range(3, 8):
        exact_tail = float(np.sum(ps[xs <= a]))
        binom_tail = float(binom.cdf(a, n_nodes, p_hat))

        # Minimize e^(t*a) * M_X(-t) = sum(ps * exp(t*(a - xs))) for t > 0
        def obj(t: float) -> float:
            return float(np.sum(ps * np.exp(np.clip(t * (a - xs), -500.0, 500.0))))

        res = minimize_scalar(obj, bounds=(1e-5, 25.0), method="bounded")
        t_star = float(res.x)
        chernoff_val = min(1.0, max(exact_tail, float(res.fun)))

        # Also compute Binomial MGF Chernoff bound if a < n_nodes * p_hat
        def obj_bin(t: float) -> float:
            m_neg_t = ((1.0 - p_hat) + p_hat * math.exp(-t)) ** n_nodes
            return math.exp(min(500.0, t * a)) * m_neg_t

        res_bin = minimize_scalar(obj_bin, bounds=(1e-5, 25.0), method="bounded")
        bin_chernoff = min(1.0, float(res_bin.fun))

        bounds.append(
            {
                "a": a,
                "exact_tail": round(exact_tail, 6),
                "chernoff_bound": round(chernoff_val, 6),
                "optimal_t": round(t_star, 4),
                "binomial_tail": round(binom_tail, 6),
                "binomial_chernoff": round(bin_chernoff, 6),
                "slack": round(max(0.0, chernoff_val - exact_tail), 6),
            }
        )

    return {"total_records": total, "bounds": bounds}


def compute_alerts(df: pd.DataFrame, k_sigma: float = 1.0, limit: int = 25, n_nodes: int = CLUSTER_N) -> dict[str, Any]:
    moments = compute_moments(df, n_nodes=n_nodes)
    total = moments["total_records"]
    if total == 0:
        return {
            "total_records": 0,
            "k_sigma": k_sigma,
            "threshold": 0.0,
            "alert_count": 0,
            "alert_percentage": 0.0,
            "normal_approx_prob": 0.0,
            "normal_curve": [],
            "recent_alerts": [],
        }

    mu = moments["expected_x"]
    sigma = moments["std_dev"]
    threshold = mu - k_sigma * sigma

    alert_df = df[df["nodes_active"] < threshold].copy()
    alert_count = int(len(alert_df))
    alert_pct = (alert_count / total) * 100.0

    if sigma > 1e-9:
        normal_prob = float(norm.cdf(threshold, loc=mu, scale=sigma))
        xs_curve = np.linspace(max(0.0, mu - 4.0 * sigma), min(float(n_nodes) + 1.0, mu + 4.0 * sigma), 81)
        normal_curve = [
            {
                "x": round(float(xv), 3),
                "pdf": round(float(norm.pdf(xv, loc=mu, scale=sigma)), 6),
                "alert_pdf": round(float(norm.pdf(xv, loc=mu, scale=sigma)), 6) if xv <= threshold else 0.0,
            }
            for xv in xs_curve
        ]
    else:
        normal_prob = 0.0
        normal_curve = []

    recent_df = alert_df.sort_values(by=["timestamp", "id"], ascending=[False, False]).head(limit)
    recent_alerts = []
    for _, row in recent_df.iterrows():
        x_val = int(row["nodes_active"])
        lvl = classify_reliability_level(float(x_val))
        recent_alerts.append(
            {
                "id": int(row["id"]),
                "timestamp": str(row["timestamp"]),
                "cluster_id": str(row["cluster_id"]),
                "nodes_active": x_val,
                "pdr_percent": float(row["pdr_percent"]),
                "latency_ms": float(row["latency_ms"]),
                "battery_percent": float(row["battery_percent"]),
                "level": lvl,
                "color": level_color(lvl),
            }
        )

    return {
        "total_records": total,
        "k_sigma": round(float(k_sigma), 3),
        "expected_x": moments["expected_x"],
        "std_dev": moments["std_dev"],
        "threshold": round(threshold, 4),
        "alert_count": alert_count,
        "alert_percentage": round(alert_pct, 2),
        "normal_approx_prob": round(normal_prob, 6),
        "normal_curve": normal_curve,
        "recent_alerts": recent_alerts,
    }


def compute_hourly(df: pd.DataFrame, k_sigma: float = 1.0) -> dict[str, Any]:
    moments = compute_moments(df)
    total = moments["total_records"]
    threshold = moments["expected_x"] - k_sigma * moments["std_dev"]

    if total == 0:
        return {"threshold": 0.0, "lowest_hours": [], "hourly": []}

    work = df.copy()
    work["hour"] = pd.to_datetime(work["timestamp"]).dt.hour

    grouped = work.groupby("hour", as_index=False).agg(
        mean_nodes=("nodes_active", "mean"),
        min_nodes=("nodes_active", "min"),
        max_nodes=("nodes_active", "max"),
        mean_pdr=("pdr_percent", "mean"),
        mean_latency=("latency_ms", "mean"),
        mean_battery=("battery_percent", "mean"),
        count=("nodes_active", "count"),
    )

    by_hour = {int(r["hour"]): r for _, r in grouped.iterrows()}
    hourly = []
    for h in range(24):
        if h in by_hour:
            r = by_hour[h]
            mean_val = float(r["mean_nodes"])
            lvl = classify_reliability_level(mean_val)
            hourly.append(
                {
                    "hour": h,
                    "label": f"{h:02d}:00",
                    "mean_nodes": round(mean_val, 3),
                    "availability_pct": round((mean_val / CLUSTER_N) * 100.0, 2),
                    "min_nodes": int(r["min_nodes"]),
                    "max_nodes": int(r["max_nodes"]),
                    "mean_pdr": round(float(r["mean_pdr"]), 2),
                    "mean_latency": round(float(r["mean_latency"]), 2),
                    "mean_battery": round(float(r["mean_battery"]), 2),
                    "count": int(r["count"]),
                    "level": lvl,
                    "color": level_color(lvl),
                    "is_below_threshold": mean_val < threshold,
                    "is_lowest": False,
                }
            )
        else:
            hourly.append(
                {
                    "hour": h,
                    "label": f"{h:02d}:00",
                    "mean_nodes": 0.0,
                    "availability_pct": 0.0,
                    "min_nodes": 0,
                    "max_nodes": 0,
                    "mean_pdr": 0.0,
                    "mean_latency": 0.0,
                    "mean_battery": 0.0,
                    "count": 0,
                    "level": "Failure risk",
                    "color": level_color("Failure risk"),
                    "is_below_threshold": False,
                    "is_lowest": False,
                }
            )

    non_empty = [h for h in hourly if h["count"] > 0]
    sorted_low = sorted(non_empty, key=lambda item: item["mean_nodes"])[:3]
    lowest_hours = [item["hour"] for item in sorted_low]
    for item in hourly:
        if item["hour"] in lowest_hours:
            item["is_lowest"] = True

    return {
        "threshold": round(threshold, 4),
        "expected_x": moments["expected_x"],
        "k_sigma": round(float(k_sigma), 3),
        "lowest_hours": lowest_hours,
        "hourly": hourly,
    }


def compute_heatmap(df: pd.DataFrame) -> dict[str, Any]:
    if len(df) == 0:
        return {"days": [], "cells": []}

    work = df.copy()
    dt = pd.to_datetime(work["timestamp"])
    work["day_str"] = dt.dt.strftime("%Y-%m-%d")
    work["day_label"] = dt.dt.strftime("%a %b %d")
    work["hour"] = dt.dt.hour

    days_df = work[["day_str", "day_label"]].drop_duplicates().sort_values("day_str")
    days = [{"day": r["day_str"], "label": r["day_label"]} for _, r in days_df.iterrows()]

    grouped = work.groupby(["day_str", "hour"], as_index=False).agg(
        mean_nodes=("nodes_active", "mean"),
        min_nodes=("nodes_active", "min"),
        count=("nodes_active", "count"),
    )

    cells = []
    for _, r in grouped.iterrows():
        mean_val = float(r["mean_nodes"])
        lvl = classify_reliability_level(mean_val)
        cells.append(
            {
                "day": str(r["day_str"]),
                "hour": int(r["hour"]),
                "mean_nodes": round(mean_val, 2),
                "min_nodes": int(r["min_nodes"]),
                "count": int(r["count"]),
                "level": lvl,
                "color": level_color(lvl),
            }
        )

    return {"days": days, "cells": cells}


def optimize_redundancy(
    m_required: int = 6,
    target_reliability: float = 0.99,
    p_node: float | None = None,
    df: pd.DataFrame | None = None,
) -> dict[str, Any]:
    m_required = max(1, min(int(m_required), 20))
    target_reliability = max(0.5, min(float(target_reliability), 0.99999))

    if p_node is None:
        if df is not None and len(df) > 0:
            p_node = compute_moments(df)["p_hat"]
        else:
            p_node = 0.887
    p_node = max(0.05, min(float(p_node), 0.999))

    max_n = max(20, m_required + 14)
    curve = []
    min_n = None
    for n in range(m_required, max_n + 1):
        rel = float(sum(binom.pmf(x, n, p_node) for x in range(m_required, n + 1)))
        meets = rel >= target_reliability
        if meets and min_n is None:
            min_n = n
        curve.append(
            {
                "n": n,
                "reliability": round(rel, 6),
                "meets_target": meets,
            }
        )

    # Extend search if target still not met within max_n
    if min_n is None:
        for n in range(max_n + 1, 60):
            rel = float(sum(binom.pmf(x, n, p_node) for x in range(m_required, n + 1)))
            curve.append({"n": n, "reliability": round(rel, 6), "meets_target": rel >= target_reliability})
            if rel >= target_reliability:
                min_n = n
                break

    baseline_n = 10
    baseline_rel = float(sum(binom.pmf(x, baseline_n, p_node) for x in range(m_required, baseline_n + 1))) if baseline_n >= m_required else 0.0
    optimal_rel = next((pt["reliability"] for pt in curve if pt["n"] == min_n), None)

    return {
        "m_required": m_required,
        "target_reliability": round(target_reliability, 5),
        "p_node": round(p_node, 6),
        "min_n": min_n,
        "optimal_reliability": optimal_rel,
        "baseline_n": baseline_n,
        "baseline_reliability": round(baseline_rel, 6),
        "extra_nodes_vs_m": (min_n - m_required) if min_n is not None else None,
        "curve": curve,
    }


def _delivery_prob_from_power(power: float) -> float:
    denom = 1.0 - math.exp(-4.0)
    return 0.55 + 0.44 * (1.0 - math.exp(-4.0 * power)) / denom


def _relative_lifetime_from_power(power: float) -> float:
    # Smooth strictly decreasing battery lifetime model (0-100% scale relative to low-power baseline)
    return 100.0 * (0.25 / (0.25 + 0.75 * (power ** 1.5)))


def optimize_power(
    m_required: int = 8,
    n_nodes: int = 10,
    target_reliability: float = 0.95,
    current_power: float = 0.65,
) -> dict[str, Any]:
    n_nodes = max(1, min(int(n_nodes), 25))
    m_required = max(1, min(int(m_required), n_nodes))
    target_reliability = max(0.5, min(float(target_reliability), 0.9999))
    current_power = max(0.05, min(float(current_power), 1.0))

    powers = np.linspace(0.05, 1.0, 39)
    curve = []
    optimal_point = None

    for pw in powers:
        pw_val = round(float(pw), 4)
        p_del = _delivery_prob_from_power(pw_val)
        rel = float(sum(binom.pmf(x, n_nodes, p_del) for x in range(m_required, n_nodes + 1)))
        life = _relative_lifetime_from_power(pw_val)
        meets = rel >= target_reliability
        pt = {
            "power": pw_val,
            "p_delivery": round(p_del, 6),
            "reliability": round(rel, 6),
            "relative_lifetime_pct": round(life, 2),
            "meets_target": meets,
        }
        if meets and optimal_point is None:
            optimal_point = pt
        curve.append(pt)

    # Refine minimum power precisely via bisection if feasible at max power=1.0
    max_p_del = _delivery_prob_from_power(1.0)
    max_rel = float(sum(binom.pmf(x, n_nodes, max_p_del) for x in range(m_required, n_nodes + 1)))
    if max_rel >= target_reliability:
        lo, hi = 0.0, 1.0
        for _ in range(40):
            mid = 0.5 * (lo + hi)
            p_mid = _delivery_prob_from_power(mid)
            rel_mid = float(sum(binom.pmf(x, n_nodes, p_mid) for x in range(m_required, n_nodes + 1)))
            if rel_mid >= target_reliability:
                hi = mid
            else:
                lo = mid
        opt_pw = round(hi, 4)
        opt_p_del = _delivery_prob_from_power(opt_pw)
        opt_rel = float(sum(binom.pmf(x, n_nodes, opt_p_del) for x in range(m_required, n_nodes + 1)))
        opt_life = _relative_lifetime_from_power(opt_pw)
        optimal_summary = {
            "feasible": True,
            "optimal_power": opt_pw,
            "p_delivery": round(opt_p_del, 6),
            "reliability": round(opt_rel, 6),
            "relative_lifetime_pct": round(opt_life, 2),
        }
    else:
        optimal_summary = {
            "feasible": False,
            "optimal_power": None,
            "p_delivery": round(max_p_del, 6),
            "reliability": round(max_rel, 6),
            "relative_lifetime_pct": round(_relative_lifetime_from_power(1.0), 2),
        }

    cur_p_del = _delivery_prob_from_power(current_power)
    cur_rel = float(sum(binom.pmf(x, n_nodes, cur_p_del) for x in range(m_required, n_nodes + 1)))
    cur_life = _relative_lifetime_from_power(current_power)

    return {
        "m_required": m_required,
        "n_nodes": n_nodes,
        "target_reliability": round(target_reliability, 5),
        "current_setting": {
            "power": round(current_power, 4),
            "p_delivery": round(cur_p_del, 6),
            "reliability": round(cur_rel, 6),
            "relative_lifetime_pct": round(cur_life, 2),
            "meets_target": cur_rel >= target_reliability,
        },
        "optimal": optimal_summary,
        "curve": curve,
    }


def compute_summary(df: pd.DataFrame, k_sigma: float = 1.0, m_required: int = 6, n_nodes: int = CLUSTER_N) -> dict[str, Any]:
    total = int(len(df))
    synthetic_count = int((df["source"] == "synthetic").sum()) if total > 0 else 0
    user_count = int((df["source"] == "user").sum()) if total > 0 else 0

    moments = compute_moments(df, n_nodes=n_nodes)
    reliability = compute_reliability(df, k_sigma=k_sigma, n_nodes=n_nodes)
    alerts = compute_alerts(df, k_sigma=k_sigma, limit=10, n_nodes=n_nodes)
    mgf = compute_mgf(df, n_nodes=n_nodes, num_points=21)
    redundancy_opt = optimize_redundancy(m_required=m_required, target_reliability=0.99, p_node=moments["p_hat"] if total > 0 else None)

    r_target_m = next((r["empirical_reliability"] for r in reliability["k_out_of_n"] if r["m"] == m_required), 0.0)

    return {
        "total_records": total,
        "synthetic_records": synthetic_count,
        "user_records": user_count,
        "n_nodes": n_nodes,
        "m_required": m_required,
        "k_sigma": round(float(k_sigma), 3),
        "expected_x": moments["expected_x"],
        "expected_x2": moments["expected_x2"],
        "variance": moments["variance"],
        "std_dev": moments["std_dev"],
        "skewness": moments["skewness"],
        "excess_kurtosis": moments["excess_kurtosis"],
        "p_hat": moments["p_hat"],
        "r_m_of_n": round(r_target_m, 6),
        "r_6_of_10": reliability["r_6_of_10"],
        "series_reliability": reliability["series_reliability"],
        "parallel_reliability": reliability["parallel_reliability"],
        "alert_threshold": alerts["threshold"],
        "alert_count": alerts["alert_count"],
        "alert_percentage": alerts["alert_percentage"],
        "normal_approx_prob": alerts["normal_approx_prob"],
        "m_zero": mgf["m_zero"],
        "min_n_for_99": redundancy_opt["min_n"],
        "avg_pdr": round(float(df["pdr_percent"].mean()), 2) if total > 0 else 0.0,
        "avg_latency": round(float(df["latency_ms"].mean()), 2) if total > 0 else 0.0,
        "avg_battery": round(float(df["battery_percent"].mean()), 2) if total > 0 else 0.0,
    }
