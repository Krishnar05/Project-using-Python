import io
import os
import sys
import tempfile
import pytest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from db import fetch_readings_df, seed_database
from stats_engine import (
    classify_reliability_level,
    compute_alerts,
    compute_chernoff,
    compute_mgf,
    compute_moments,
    compute_pmf,
    compute_reliability,
    optimize_power,
    optimize_redundancy,
)


@pytest.fixture()
def temp_db_path():
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    seed_database(db_path=path, force_reset=True)
    yield path
    if os.path.exists(path):
        os.remove(path)


def test_seed_count_and_demo_metrics(temp_db_path):
    df = fetch_readings_df(temp_db_path)
    assert len(df) == 672
    assert (df["source"] == "synthetic").all()
    assert df["nodes_active"].between(0, 10).all()

    moments = compute_moments(df)
    assert 8.5 <= moments["expected_x"] <= 9.2
    assert 0.8 <= moments["variance"] <= 1.4
    assert 0.85 <= moments["std_dev"] <= 1.25

    rel = compute_reliability(df)
    assert rel["r_6_of_10"] >= 0.98

    opt = optimize_redundancy(m_required=6, target_reliability=0.99, df=df)
    assert opt["min_n"] == 10


def test_pmf_sums_to_one(temp_db_path):
    df = fetch_readings_df(temp_db_path)
    pmf = compute_pmf(df)
    assert abs(pmf["pmf_sum"] - 1.0) < 1e-5
    total_prob = sum(row["probability"] for row in pmf["distribution"])
    assert abs(total_prob - 1.0) < 1e-5
    assert pmf["distribution"][-1]["cumulative_probability"] == pytest.approx(1.0, abs=1e-5)


def test_mgf_normalization_and_moment_equivalence(temp_db_path):
    df = fetch_readings_df(temp_db_path)
    moments = compute_moments(df)
    mgf = compute_mgf(df)

    assert mgf["m_zero"] == pytest.approx(1.0, abs=1e-6)
    assert mgf["m_prime_0"] == pytest.approx(moments["expected_x"], abs=1e-4)
    assert mgf["m_double_prime_0"] == pytest.approx(moments["expected_x2"], abs=1e-4)
    assert mgf["var_mgf"] == pytest.approx(moments["variance"], abs=1e-4)


def test_chernoff_bounds_hold(temp_db_path):
    df = fetch_readings_df(temp_db_path)
    chernoff = compute_chernoff(df)
    assert len(chernoff["bounds"]) == 5
    for row in chernoff["bounds"]:
        assert 3 <= row["a"] <= 7
        assert row["chernoff_bound"] >= row["exact_tail"] - 1e-6
        assert 0.0 <= row["chernoff_bound"] <= 1.0


def test_reliability_levels_and_alerts(temp_db_path):
    assert classify_reliability_level(10) == "Healthy"
    assert classify_reliability_level(9) == "Healthy"
    assert classify_reliability_level(8) == "Degraded"
    assert classify_reliability_level(7) == "Critical"
    assert classify_reliability_level(6) == "Failure risk"
    assert classify_reliability_level(0) == "Failure risk"

    df = fetch_readings_df(temp_db_path)
    alerts_k1 = compute_alerts(df, k_sigma=1.0)
    alerts_k2 = compute_alerts(df, k_sigma=2.0)
    assert alerts_k1["alert_count"] >= alerts_k2["alert_count"]
    assert 0.0 < alerts_k1["normal_approx_prob"] < 0.5


def test_power_optimization():
    res = optimize_power(m_required=8, n_nodes=10, target_reliability=0.95, current_power=0.65)
    assert res["optimal"]["feasible"] is True
    assert 0.0 < res["optimal"]["optimal_power"] <= 1.0
    assert res["optimal"]["reliability"] >= 0.95
    # Verify lifetime strictly decreases as power increases
    lifetimes = [pt["relative_lifetime_pct"] for pt in res["curve"]]
    assert all(lifetimes[i] > lifetimes[i + 1] for i in range(len(lifetimes) - 1))


def test_api_crud_and_recomputation(temp_db_path):
    app = create_app(db_path=temp_db_path)
    client = app.test_client()

    res_summary_before = client.get("/api/summary").get_json()
    assert res_summary_before["total_records"] == 672

    # Add a low-node reading and verify summary updates dynamically
    post_res = client.post(
        "/api/readings",
        json={
            "timestamp": "2026-03-08 00:15:00",
            "cluster_id": "CLUSTER-A1",
            "nodes_active": 2,
            "pdr_percent": 75.0,
            "latency_ms": 80.0,
            "battery_percent": 65.0,
        },
    )
    assert post_res.status_code == 201
    after_add = post_res.get_json()["summary"]
    assert after_add["total_records"] == 673
    assert after_add["user_records"] == 1
    assert after_add["expected_x"] < res_summary_before["expected_x"]

    # Upload CSV
    csv_bytes = b"timestamp,cluster_id,nodes_active,pdr_percent,latency_ms,battery_percent\n2026-03-08 00:30:00,CLUSTER-A1,10,99.1,21.0,90.0\n"
    up_res = client.post(
        "/api/upload-csv",
        data={"file": (io.BytesIO(csv_bytes), "sample.csv")},
        content_type="multipart/form-data",
    )
    assert up_res.status_code == 200
    assert up_res.get_json()["summary"]["total_records"] == 674

    # Reset back to 672
    reset_res = client.post("/api/reset")
    assert reset_res.status_code == 200
    assert reset_res.get_json()["summary"]["total_records"] == 672
