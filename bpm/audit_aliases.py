#!/usr/bin/env python3
"""
IBL Analytics - BPM/RAPM Player Alias Audit Tool
Scans player names from manifest dataset, detects potential duplicate name variations,
and verifies canonical mapping coverage in bpm/calculate_bpm.py.
"""

import argparse
import sys
import os
import json
import re
from difflib import SequenceMatcher
from pathlib import Path
from collections import defaultdict

# Add parent directory to sys.path to ensure module imports
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bpm.calculate_bpm import PLAYER_ALIAS_MAP, normalize_name


def similarity(a: str, b: str) -> float:
    """Calculate string similarity ratio between 0.0 and 1.0."""
    return SequenceMatcher(None, a, b).ratio()


def run_alias_audit(manifest_path: Path) -> int:
    print("=" * 80)
    print("  IBL ANALYTICS — PLAYER ALIAS AUDIT & DUPLICATE DETECTOR")
    print("=" * 80)
    print(f"Reading manifest file: {manifest_path} ...\n")

    if not manifest_path.exists():
        print(f"[ERROR] Manifest file not found at: {manifest_path}")
        return 1

    with manifest_path.open(encoding="utf-8") as f:
        records = [json.loads(line) for line in f if line.strip()]

    raw_names_by_norm = defaultdict(set)
    player_teams = defaultdict(set)
    player_games = defaultdict(int)

    for r in records:
        for p in r.get("player_stats", []):
            raw_n = (p.get("player_name") or p.get("display_name") or "").strip()
            if not raw_n:
                continue
            
            norm = normalize_name(raw_n)
            raw_names_by_norm[norm].add(raw_n)
            player_games[norm] += 1
            
            tcode = p.get("team_code") or (p.get("team_name", "")[:3].upper() if p.get("team_name") else "")
            if tcode:
                player_teams[norm].add(tcode)

    print(f"Total Unique Canonical Players Resolved: {len(raw_names_by_norm)}")
    print(f"Total Configured Alias Rules in PLAYER_ALIAS_MAP: {len(PLAYER_ALIAS_MAP)}\n")

    # 1. Audit Resolved Aliases
    print("-" * 80)
    print("1. ACTIVE ALIAS MAPPINGS IN USE:")
    print("-" * 80)
    active_aliases_found = 0
    for alias_src, canonical_target in sorted(PLAYER_ALIAS_MAP.items()):
        norm_target = normalize_name(canonical_target)
        if norm_target in raw_names_by_norm:
            active_aliases_found += 1
            print(f"  ✓ '{alias_src}'  -->  '{canonical_target}' ({player_games[norm_target]} games)")

    if active_aliases_found == 0:
        print("  (No configured aliases triggered in this dataset sample)")

    # 2. Audit Multi-Team Transfers
    print("\n" + "-" * 80)
    print("2. MID-SEASON MULTI-TEAM TRANSFERS:")
    print("-" * 80)
    multi_team_players = {k: v for k, v in player_teams.items() if len(v) > 1}
    for norm_name, teams in sorted(multi_team_players.items()):
        disp_name = list(raw_names_by_norm[norm_name])[0]
        team_str = " / ".join(sorted(teams))
        print(f"  ⇄ {disp_name:<32} | Teams: {team_str:<12} | Total Games: {player_games[norm_name]}")

    if not multi_team_players:
        print("  (No multi-team players detected)")

    # 3. Fuzzy Matching Audit for Potential Unmerged Duplicates
    print("\n" + "-" * 80)
    print("3. POTENTIAL UNMERGED DUPLICATES AUDIT (FUZZY MATCH SIMILARITY > 82%):")
    print("-" * 80)
    
    canonical_list = sorted(list(raw_names_by_norm.keys()))
    potential_duplicates = []

    for i in range(len(canonical_list)):
        for j in range(i + 1, len(canonical_list)):
            name1 = canonical_list[i]
            name2 = canonical_list[j]

            tokens1 = set(name1.split())
            tokens2 = set(name2.split())

            score = similarity(name1, name2)
            is_sub = name1 in name2 or name2 in name1
            overlap = len(tokens1.intersection(tokens2))

            if (score >= 0.82 or is_sub) and overlap >= 1:
                potential_duplicates.append((score, name1, name2))

    if potential_duplicates:
        potential_duplicates.sort(key=lambda x: x[0], reverse=True)
        for score, n1, n2 in potential_duplicates:
            print(f"  ⚠️ Match ({score*100:.1f}%): '{n1}' vs '{n2}'")
            print(f"     Suggestion: Consider adding '\"{n1}\": \"{n2}\"' to PLAYER_ALIAS_MAP if they are the same person.\n")
    else:
        print("  ✅ All player names are clean and distinct! No unmerged duplicates detected.\n")

    print("=" * 80)
    print("  AUDIT COMPLETED SUCCESSFULLY.")
    print("=" * 80)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit player aliases and detect potential duplicates in manifest.")
    parser.add_argument("--manifest", type=Path, default=Path("data/processed/2026/base/manifest.jsonl"), help="Path to manifest.jsonl")
    args = parser.parse_args()

    return run_alias_audit(args.manifest)


if __name__ == "__main__":
    raise SystemExit(main())
