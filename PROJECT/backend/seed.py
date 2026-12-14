import argparse
from db import seed_database, DB_PATH


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed the SensorReliability AI SQLite database.")
    parser.add_argument("--reset", action="store_true", help="Clear existing records and re-seed 672 demo records.")
    parser.add_argument("--db", type=str, default=DB_PATH, help="Optional path to SQLite DB file.")
    args = parser.parse_args()

    count = seed_database(db_path=args.db, force_reset=args.reset)
    print(f"Database ready at {args.db} with {count} records.")


if __name__ == "__main__":
    main()
