import os
import sqlite3
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sensor_reliability.db")
DEFAULT_CLUSTER_ID = "CLUSTER-A1"
DEFAULT_N_NODES = 10


def get_connection(db_path: str | None = None) -> sqlite3.Connection:
    path = db_path or DB_PATH
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: str | None = None) -> None:
    conn = get_connection(db_path)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS readings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                cluster_id TEXT NOT NULL DEFAULT 'CLUSTER-A1',
                nodes_active INTEGER NOT NULL CHECK(nodes_active >= 0 AND nodes_active <= 10),
                pdr_percent REAL NOT NULL,
                latency_ms REAL NOT NULL,
                battery_percent REAL NOT NULL,
                source TEXT NOT NULL CHECK(source IN ('synthetic', 'user'))
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def generate_synthetic_records(n_days: int = 7, slots_per_day: int = 96, seed: int = 42) -> list[tuple]:
    """Generate 672 reproducible synthetic IoT sensor cluster readings (7 days x 96 15-min slots)."""
    rng = np.random.default_rng(seed)
    # Also keep legacy np.random.seed(42) compatible RNG sequence
    np.random.seed(seed)
    total_slots = n_days * slots_per_day
    start_time = datetime(2026, 3, 1, 0, 0, 0)

    records: list[tuple] = []
    for i in range(total_slots):
        ts = start_time + timedelta(minutes=15 * i)
        hour = ts.hour + ts.minute / 60.0

        # Diurnal reliability p(t): dips around midnight (0h) and noon (12h)
        diurnal_dip = -0.048 * np.cos(2.0 * np.pi * hour / 12.0)
        # Mild late-evening recovery asymmetry
        evening_adj = 0.008 * np.sin(2.0 * np.pi * hour / 24.0)
        # Slow battery/environmental drift across 7 days
        drift = -0.018 * (i / max(1, total_slots - 1))
        noise = np.random.normal(0.0, 0.032)

        p_t = float(np.clip(0.883 + diurnal_dip + evening_adj + drift + noise, 0.50, 0.995))
        nodes_active = int(np.random.binomial(DEFAULT_N_NODES, p_t))

        # Correlated network telemetry
        battery = float(np.clip(97.5 - 21.0 * (i / max(1, total_slots - 1)) + np.random.normal(0.0, 0.6), 15.0, 100.0))
        pdr = float(np.clip(72.0 + 27.5 * (nodes_active / DEFAULT_N_NODES) + np.random.normal(0.0, 1.2), 40.0, 100.0))
        latency = float(np.clip(22.0 + (DEFAULT_N_NODES - nodes_active) * 6.8 + 4.5 * np.cos(2.0 * np.pi * hour / 12.0) + np.random.normal(0.0, 2.2), 10.0, 180.0))

        records.append(
            (
                ts.strftime("%Y-%m-%d %H:%M:%S"),
                DEFAULT_CLUSTER_ID,
                nodes_active,
                round(pdr, 2),
                round(latency, 2),
                round(battery, 2),
                "synthetic",
            )
        )
    return records


def seed_database(db_path: str | None = None, force_reset: bool = False) -> int:
    init_db(db_path)
    conn = get_connection(db_path)
    try:
        cur = conn.execute("SELECT COUNT(*) AS cnt FROM readings")
        count = cur.fetchone()["cnt"]
        if count > 0 and not force_reset:
            return count
        if force_reset:
            conn.execute("DELETE FROM readings")
            conn.execute("DELETE FROM sqlite_sequence WHERE name='readings'")
        records = generate_synthetic_records()
        conn.executemany(
            """
            INSERT INTO readings (timestamp, cluster_id, nodes_active, pdr_percent, latency_ms, battery_percent, source)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            records,
        )
        conn.commit()
        return len(records)
    finally:
        conn.close()


def fetch_readings_df(db_path: str | None = None) -> pd.DataFrame:
    conn = get_connection(db_path)
    try:
        df = pd.read_sql_query(
            "SELECT id, timestamp, cluster_id, nodes_active, pdr_percent, latency_ms, battery_percent, source "
            "FROM readings ORDER BY timestamp ASC, id ASC",
            conn,
        )
        return df
    finally:
        conn.close()


def insert_reading(
    timestamp: str,
    nodes_active: int,
    cluster_id: str = DEFAULT_CLUSTER_ID,
    pdr_percent: float = 95.0,
    latency_ms: float = 28.0,
    battery_percent: float = 88.0,
    source: str = "user",
    db_path: str | None = None,
) -> int:
    conn = get_connection(db_path)
    try:
        cur = conn.execute(
            """
            INSERT INTO readings (timestamp, cluster_id, nodes_active, pdr_percent, latency_ms, battery_percent, source)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (timestamp, cluster_id, int(nodes_active), float(pdr_percent), float(latency_ms), float(battery_percent), source),
        )
        conn.commit()
        return int(cur.lastrowid)
    finally:
        conn.close()


def insert_readings_bulk(rows: list[tuple], db_path: str | None = None) -> int:
    conn = get_connection(db_path)
    try:
        conn.executemany(
            """
            INSERT INTO readings (timestamp, cluster_id, nodes_active, pdr_percent, latency_ms, battery_percent, source)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            rows,
        )
        conn.commit()
        return len(rows)
    finally:
        conn.close()
