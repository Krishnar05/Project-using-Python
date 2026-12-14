import io
import math
from datetime import datetime
from flask import Flask, jsonify, request
from flask_cors import CORS
import pandas as pd

from db import (
    DEFAULT_CLUSTER_ID,
    fetch_readings_df,
    get_connection,
    insert_reading,
    insert_readings_bulk,
    seed_database,
)
from stats_engine import (
    CLUSTER_N,
    classify_reliability_level,
    compute_alerts,
    compute_chernoff,
    compute_heatmap,
    compute_hourly,
    compute_mgf,
    compute_moments,
    compute_pmf,
    compute_reliability,
    compute_summary,
    level_color,
    optimize_power,
    optimize_redundancy,
)


def create_app(db_path: str | None = None) -> Flask:
    app = Flask(__name__)
    CORS(app)
    app.config["DB_PATH"] = db_path

    # Seed database on startup if empty
    seed_database(db_path=db_path, force_reset=False)

    def _df() -> pd.DataFrame:
        return fetch_readings_df(db_path=app.config["DB_PATH"])

    def _parse_float(name: str, default: float) -> float:
        raw = request.args.get(name, None)
        if raw is None or raw == "":
            return default
        try:
            val = float(raw)
            if math.isnan(val) or math.isinf(val):
                return default
            return val
        except ValueError:
            return default

    def _parse_int(name: str, default: int) -> int:
        raw = request.args.get(name, None)
        if raw is None or raw == "":
            return default
        try:
            return int(float(raw))
        except ValueError:
            return default

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok", "service": "SensorReliability AI"})

    @app.route("/api/summary", methods=["GET"])
    def api_summary():
        k_sigma = _parse_float("k", 1.0)
        m_req = _parse_int("m", 6)
        n_nodes = _parse_int("n", CLUSTER_N)
        df = _df()
        return jsonify(compute_summary(df, k_sigma=k_sigma, m_required=m_req, n_nodes=n_nodes))

    @app.route("/api/readings", methods=["GET"])
    def api_get_readings():
        limit = max(1, min(_parse_int("limit", 50), 2000))
        offset = max(0, _parse_int("offset", 0))
        search = (request.args.get("search") or "").strip().lower()
        level_filter = (request.args.get("level") or "").strip()
        source_filter = (request.args.get("source") or "").strip()
        order = (request.args.get("order") or "desc").strip().lower()

        df = _df()
        if len(df) > 0:
            df["level"] = df["nodes_active"].apply(lambda v: classify_reliability_level(float(v)))
            df["color"] = df["level"].apply(level_color)

            if search:
                mask = (
                    df["timestamp"].str.lower().str.contains(search, na=False)
                    | df["cluster_id"].str.lower().str.contains(search, na=False)
                    | df["source"].str.lower().str.contains(search, na=False)
                    | df["nodes_active"].astype(str).str.contains(search, na=False)
                )
                df = df[mask]

            if level_filter and level_filter.lower() != "all":
                df = df[df["level"].str.lower() == level_filter.lower()]

            if source_filter and source_filter.lower() != "all":
                df = df[df["source"].str.lower() == source_filter.lower()]

            ascending = order == "asc"
            df = df.sort_values(by=["timestamp", "id"], ascending=[ascending, ascending])

        total_filtered = int(len(df))
        page_df = df.iloc[offset : offset + limit]
        items = page_df.to_dict(orient="records")

        return jsonify(
            {
                "total": total_filtered,
                "limit": limit,
                "offset": offset,
                "readings": items,
            }
        )

    @app.route("/api/readings", methods=["POST"])
    def api_post_reading():
        payload = request.get_json(silent=True) or {}
        try:
            nodes_active = int(payload.get("nodes_active"))
        except (TypeError, ValueError):
            return jsonify({"error": "nodes_active must be an integer between 0 and 10."}), 400

        if not (0 <= nodes_active <= CLUSTER_N):
            return jsonify({"error": f"nodes_active must be between 0 and {CLUSTER_N}."}), 400

        timestamp = str(payload.get("timestamp") or datetime.now().strftime("%Y-%m-%d %H:%M:%S")).strip()
        # Normalize ISO T separator if submitted from datetime-local input
        if "T" in timestamp:
            timestamp = timestamp.replace("T", " ")
        if len(timestamp) == 16:
            timestamp = f"{timestamp}:00"

        cluster_id = str(payload.get("cluster_id") or DEFAULT_CLUSTER_ID).strip() or DEFAULT_CLUSTER_ID
        try:
            pdr_percent = float(payload.get("pdr_percent", 95.0))
            latency_ms = float(payload.get("latency_ms", 28.0))
            battery_percent = float(payload.get("battery_percent", 85.0))
        except (TypeError, ValueError):
            return jsonify({"error": "pdr_percent, latency_ms, and battery_percent must be numeric."}), 400

        if not (0 <= pdr_percent <= 100):
            return jsonify({"error": "pdr_percent must be between 0 and 100."}), 400
        if latency_ms < 0:
            return jsonify({"error": "latency_ms must be non-negative."}), 400
        if not (0 <= battery_percent <= 100):
            return jsonify({"error": "battery_percent must be between 0 and 100."}), 400

        new_id = insert_reading(
            timestamp=timestamp,
            nodes_active=nodes_active,
            cluster_id=cluster_id,
            pdr_percent=pdr_percent,
            latency_ms=latency_ms,
            battery_percent=battery_percent,
            source="user",
            db_path=app.config["DB_PATH"],
        )

        df = _df()
        return (
            jsonify(
                {
                    "message": "Reading added and statistics recomputed.",
                    "id": new_id,
                    "summary": compute_summary(df),
                }
            ),
            201,
        )

    @app.route("/api/upload-csv", methods=["POST"])
    def api_upload_csv():
        if "file" not in request.files:
            return jsonify({"error": "No CSV file uploaded under form field 'file'."}), 400

        file = request.files["file"]
        if not file.filename:
            return jsonify({"error": "Empty filename."}), 400

        try:
            content = file.read().decode("utf-8-sig")
            upload_df = pd.read_csv(io.StringIO(content))
        except Exception as exc:
            return jsonify({"error": f"Failed to parse CSV: {exc}"}), 400

        upload_df.columns = [c.strip().lower() for c in upload_df.columns]
        if "nodes_active" not in upload_df.columns:
            return jsonify({"error": "CSV must contain a 'nodes_active' column (values 0-10)."}), 400

        rows_to_insert = []
        base_dt = datetime.now()
        for idx, row in upload_df.iterrows():
            try:
                nodes_val = int(float(row["nodes_active"]))
            except (TypeError, ValueError):
                continue
            if not (0 <= nodes_val <= CLUSTER_N):
                continue

            ts_raw = row.get("timestamp", None)
            if pd.isna(ts_raw) or not str(ts_raw).strip():
                ts_str = base_dt.strftime("%Y-%m-%d %H:%M:%S")
            else:
                ts_str = str(ts_raw).strip().replace("T", " ")
                if len(ts_str) == 16:
                    ts_str = f"{ts_str}:00"

            cluster_val = str(row.get("cluster_id") or DEFAULT_CLUSTER_ID).strip()
            if cluster_val.lower() == "nan" or not cluster_val:
                cluster_val = DEFAULT_CLUSTER_ID

            pdr_val = float(row["pdr_percent"]) if "pdr_percent" in upload_df.columns and not pd.isna(row["pdr_percent"]) else 94.0
            lat_val = float(row["latency_ms"]) if "latency_ms" in upload_df.columns and not pd.isna(row["latency_ms"]) else 30.0
            bat_val = float(row["battery_percent"]) if "battery_percent" in upload_df.columns and not pd.isna(row["battery_percent"]) else 85.0

            rows_to_insert.append(
                (
                    ts_str,
                    cluster_val,
                    nodes_val,
                    max(0.0, min(100.0, pdr_val)),
                    max(0.0, lat_val),
                    max(0.0, min(100.0, bat_val)),
                    "user",
                )
            )

        if not rows_to_insert:
            return jsonify({"error": "No valid rows found in CSV (nodes_active must be 0..10)."}), 400

        inserted = insert_readings_bulk(rows_to_insert, db_path=app.config["DB_PATH"])
        df = _df()
        return jsonify(
            {
                "message": f"Uploaded {inserted} records and recomputed analytics.",
                "inserted_count": inserted,
                "summary": compute_summary(df),
            }
        )

    @app.route("/api/reset", methods=["POST"])
    def api_reset():
        count = seed_database(db_path=app.config["DB_PATH"], force_reset=True)
        df = _df()
        return jsonify(
            {
                "message": f"Database reset to {count} reproducible synthetic demo records.",
                "total_records": count,
                "summary": compute_summary(df),
            }
        )

    @app.route("/api/hourly", methods=["GET"])
    def api_hourly():
        k_sigma = _parse_float("k", 1.0)
        return jsonify(compute_hourly(_df(), k_sigma=k_sigma))

    @app.route("/api/pmf", methods=["GET"])
    def api_pmf():
        return jsonify(compute_pmf(_df()))

    @app.route("/api/moments", methods=["GET"])
    def api_moments():
        return jsonify(compute_moments(_df()))

    @app.route("/api/mgf", methods=["GET"])
    def api_mgf():
        return jsonify(compute_mgf(_df()))

    @app.route("/api/reliability", methods=["GET"])
    def api_reliability():
        k_sigma = _parse_float("k", 1.0)
        return jsonify(compute_reliability(_df(), k_sigma=k_sigma))

    @app.route("/api/chernoff", methods=["GET"])
    def api_chernoff():
        return jsonify(compute_chernoff(_df()))

    @app.route("/api/alerts", methods=["GET"])
    def api_alerts():
        k_sigma = _parse_float("k", 1.0)
        limit = max(1, min(_parse_int("limit", 25), 200))
        return jsonify(compute_alerts(_df(), k_sigma=k_sigma, limit=limit))

    @app.route("/api/heatmap", methods=["GET"])
    def api_heatmap():
        return jsonify(compute_heatmap(_df()))

    @app.route("/api/optimize/redundancy", methods=["GET"])
    def api_opt_redundancy():
        m_req = _parse_int("m", 6)
        target = _parse_float("target", 0.99)
        p_raw = request.args.get("p", None)
        p_val = float(p_raw) if p_raw not in (None, "") else None
        return jsonify(optimize_redundancy(m_required=m_req, target_reliability=target, p_node=p_val, df=_df()))

    @app.route("/api/optimize/power", methods=["GET"])
    def api_opt_power():
        m_req = _parse_int("m", 8)
        n_nodes = _parse_int("n", CLUSTER_N)
        target = _parse_float("target", 0.95)
        power = _parse_float("power", 0.65)
        return jsonify(optimize_power(m_required=m_req, n_nodes=n_nodes, target_reliability=target, current_power=power))

    @app.route("/api/report", methods=["GET"])
    def api_report():
        k_sigma = _parse_float("k", 1.0)
        m_req = _parse_int("m", 6)
        target = _parse_float("target", 0.99)
        df = _df()
        return jsonify(
            {
                "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                "project_title": "Modelling and Optimization of Reliability in IoT-Based Sensor Networks Using Random Variables, Moment Generating Functions and Statistical Performance Measures",
                "summary": compute_summary(df, k_sigma=k_sigma, m_required=m_req),
                "moments": compute_moments(df),
                "pmf": compute_pmf(df),
                "mgf": compute_mgf(df),
                "reliability": compute_reliability(df, k_sigma=k_sigma),
                "chernoff": compute_chernoff(df),
                "alerts": compute_alerts(df, k_sigma=k_sigma, limit=15),
                "hourly": compute_hourly(df, k_sigma=k_sigma),
                "optimization": {
                    "redundancy": optimize_redundancy(m_required=m_req, target_reliability=target, df=df),
                    "power": optimize_power(m_required=8, n_nodes=CLUSTER_N, target_reliability=0.95),
                },
            }
        )

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
