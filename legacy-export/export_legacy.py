#!/usr/bin/env python3
"""Export one legacy divination Space's app.db into 星象典藏 backup JSON.

Usage:
  python3 legacy-export/export_legacy.py --space tarot --db "/path/to/app.db" --out backup.json
  python3 legacy-export/export_legacy.py --space liuyao --db "/path/to/app.db" --out backup.json --append
  python3 legacy-export/export_legacy.py --space qizheng --db "/path/to/app.db" --out backup.json --append

The script only reads the database. It never writes to the old Space.
"""

import argparse
import hashlib
import json
import os
import sqlite3
import sys
from datetime import datetime, timezone

BACKUP_FORMAT = "divination-spaces-backup"
BACKUP_VERSION = 1


def iso_from_ms(value):
    try:
        return datetime.fromtimestamp(int(value) / 1000, tz=timezone.utc).isoformat().replace("+00:00", "Z")
    except (TypeError, ValueError, OSError):
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def load_json(raw, fallback):
    try:
        return json.loads(raw) if raw else fallback
    except (TypeError, json.JSONDecodeError):
        return fallback


def stable_key(prefix, parts):
    text = json.dumps(parts, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return prefix + ":" + hashlib.sha256(text.encode("utf-8")).hexdigest()[:32]


def table_exists(conn, name):
    row = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (name,)).fetchone()
    return bool(row)


def columns(conn, table):
    return {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}


def export_tarot(conn):
    readings = []
    reading_cols = columns(conn, "readings")
    for row in conn.execute("SELECT * FROM readings ORDER BY id"):
        r = dict(row)
        created = iso_from_ms(r.get("created_at"))
        cards = load_json(r.get("cards_json"), [])
        item = {
            "sourceId": r["id"],
            "importKey": stable_key("tarot:reading", [r.get("question"), created, r.get("cards_json")]),
            "question": r.get("question", ""),
            "direction": r.get("direction", "综合"),
            "spread": r.get("spread", "threeGuide"),
            "cards": cards,
            "interpretation": load_json(r.get("interpretation_json"), {}),
            "sources": load_json(r.get("sources_json"), []),
            "style": r.get("style", "全盘合成") if "style" in reading_cols else "全盘合成",
            "spreadName": r.get("spread_name", "") if "spread_name" in reading_cols else "",
            "shuffleSeed": r.get("shuffle_seed", "") if "shuffle_seed" in reading_cols else "",
            "source": r.get("source", "抽牌") if "source" in reading_cols else "抽牌",
            "createdAt": created,
            "followups": [],
        }
        readings.append(item)
    by_id = {item["sourceId"]: item for item in readings}
    if table_exists(conn, "followups"):
        for row in conn.execute("SELECT * FROM followups ORDER BY id"):
            f = dict(row)
            parent = by_id.get(f.get("reading_id"))
            if not parent:
                continue
            parent["followups"].append({
                "id": f["id"],
                "question": f.get("question", ""),
                "answer": f.get("answer", ""),
                "sources": load_json(f.get("sources_json"), []),
                "createdAt": iso_from_ms(f.get("created_at")),
            })
    custom_spreads = []
    if table_exists(conn, "custom_spreads"):
        for row in conn.execute("SELECT * FROM custom_spreads ORDER BY id"):
            r = dict(row)
            created = iso_from_ms(r.get("created_at"))
            custom_spreads.append({
                "sourceId": r["id"],
                "importKey": stable_key("tarot:spread", [r.get("name"), r.get("positions_json"), created]),
                "name": r.get("name", ""),
                "positions": load_json(r.get("positions_json"), []),
                "createdAt": created,
            })
    daily_draws = []
    if table_exists(conn, "daily_draws"):
        for row in conn.execute("SELECT * FROM daily_draws ORDER BY date_key"):
            r = dict(row)
            daily_draws.append({
                "dateKey": r["date_key"],
                "cardId": r["card_id"],
                "reversed": bool(r.get("reversed")),
                "revealedAt": iso_from_ms(r.get("revealed_at")),
            })
    return {"readings": readings, "customSpreads": custom_spreads, "dailyDraws": daily_draws}


def export_liuyao(conn):
    rows = []
    has_outcome = "outcome" in columns(conn, "readings")
    for row in conn.execute("SELECT * FROM readings ORDER BY id"):
        r = dict(row)
        created = iso_from_ms(r.get("created_at"))
        rows.append({
            "sourceId": r["id"],
            "importKey": stable_key("liuyao:reading", [r.get("question"), created, r.get("lines")]),
            "question": r.get("question", ""),
            "category": r.get("category", "其他"),
            "lines": load_json(r.get("lines"), []),
            "chart": load_json(r.get("chart"), {}),
            "interpretation": load_json(r.get("interpretation"), None),
            "followUps": load_json(r.get("follow_ups"), []),
            "outcome": r.get("outcome", "") if has_outcome else "",
            "outcomeNote": r.get("outcome_note", "") if has_outcome else "",
            "createdAt": created,
            "revision": 0,
            "versions": [],
        })
    return {"readings": rows}


def export_qizheng(conn):
    rows = []
    for row in conn.execute("SELECT * FROM profiles ORDER BY id"):
        r = dict(row)
        created = iso_from_ms(r.get("created_at"))
        rows.append({
            "sourceId": r["id"],
            "importKey": stable_key("qizheng:profile", [
                r.get("name"), r.get("birth_date"), r.get("birth_time"), r.get("lat"), r.get("lon"), created,
            ]),
            "name": r.get("name", ""),
            "gender": r.get("gender", "女"),
            "birthDate": r.get("birth_date", ""),
            "birthTime": r.get("birth_time", "12:00"),
            "placeName": r.get("place_name", ""),
            "lat": r.get("lat", 0),
            "lon": r.get("lon", 0),
            "tzOffsetMin": r.get("tz_offset_min", 480),
            "frame": r.get("frame", "回归"),
            "hourMode": r.get("hour_mode", "真太阳时"),
            "chart": load_json(r.get("chart"), {}),
            "question": r.get("question", ""),
            "interpretation": load_json(r.get("interpretation"), None),
            "followUps": load_json(r.get("follow_ups"), []),
            "createdAt": created,
            "revision": 0,
            "versions": [],
        })
    return {"profiles": rows}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--space", required=True, choices=["tarot", "liuyao", "qizheng"])
    parser.add_argument("--db", required=True, help="Path to the old Space app.db (read-only)")
    parser.add_argument("--out", required=True, help="Output backup JSON path")
    parser.add_argument("--append", action="store_true", help="Merge into an existing backup file")
    args = parser.parse_args()
    if not os.path.isfile(args.db):
        sys.exit("Database not found: " + args.db)
    conn = sqlite3.connect("file:" + args.db + "?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        if args.space == "tarot":
            data = export_tarot(conn)
        elif args.space == "liuyao":
            data = export_liuyao(conn)
        else:
            data = export_qizheng(conn)
    finally:
        conn.close()
    backup = None
    if args.append and os.path.isfile(args.out):
        with open(args.out, "r", encoding="utf-8") as handle:
            backup = json.load(handle)
    if not backup:
        backup = {
            "format": BACKUP_FORMAT,
            "version": BACKUP_VERSION,
            "exportedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "app": {"name": "星象典藏", "slug": "divination-spaces"},
            "domains": {},
        }
    backup.setdefault("domains", {})[args.space] = data
    with open(args.out, "w", encoding="utf-8") as handle:
        json.dump(backup, handle, ensure_ascii=False, indent=2)
    counts = {key: len(value) for key, value in data.items()}
    print(f"Exported {args.space}: " + ", ".join(f"{k}={v}" for k, v in counts.items()))
    print("Backup: " + os.path.abspath(args.out))


if __name__ == "__main__":
    main()
