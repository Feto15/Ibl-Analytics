from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from .core import normalize_name


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CONFIG_PATH = PROJECT_ROOT / "reference" / "player-identities.json"


@dataclass(frozen=True)
class PlayerIdentityConfig:
    version: int
    aliases: dict[str, str]
    display_names: dict[str, str]
    foreign_player_names: frozenset[str]

    def canonical_name(self, value: str) -> str:
        normalized = normalize_name(value)
        seen: set[str] = set()
        while normalized in self.aliases:
            if normalized in seen:
                raise ValueError(
                    f"Cyclic player identity alias: {normalized}"
                )
            seen.add(normalized)
            normalized = self.aliases[normalized]
        return normalized

    def category_for_name(self, value: str) -> str:
        return (
            "import"
            if self.canonical_name(value) in self.foreign_player_names
            else "local"
        )

    def display_name_for(self, value: str, fallback: str | None = None) -> str:
        canonical = self.canonical_name(value)
        return self.display_names.get(canonical, fallback or canonical.title())


def load_player_identity_config(
    path: Path | None = None,
) -> PlayerIdentityConfig:
    config_path = path or DEFAULT_CONFIG_PATH
    payload = json.loads(config_path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise ValueError("Player identity config must be a JSON object")

    version = payload.get("version")
    if not isinstance(version, int) or version < 1:
        raise ValueError("Player identity config version must be a positive integer")

    raw_aliases = payload.get("aliases")
    raw_display_names = payload.get("display_names")
    raw_foreign_names = payload.get("foreign_player_names")
    if not isinstance(raw_aliases, dict):
        raise ValueError("Player identity config aliases must be an object")
    if not isinstance(raw_display_names, dict):
        raise ValueError("Player identity config display_names must be an object")
    if not isinstance(raw_foreign_names, list):
        raise ValueError("Player identity config foreign_player_names must be an array")

    aliases: dict[str, str] = {}
    for raw_alias, raw_canonical in raw_aliases.items():
        if not isinstance(raw_alias, str) or not isinstance(raw_canonical, str):
            raise ValueError("Player identity aliases must map strings to strings")
        alias = normalize_name(raw_alias)
        canonical = normalize_name(raw_canonical)
        if not alias or not canonical:
            raise ValueError("Player identity aliases cannot be empty")
        if alias == canonical:
            raise ValueError(f"Player identity alias cannot target itself: {alias}")
        existing = aliases.get(alias)
        if existing and existing != canonical:
            raise ValueError(f"Conflicting player identity alias: {alias}")
        aliases[alias] = canonical

    def resolve_alias(normalized: str) -> str:
        current = normalized
        seen: set[str] = set()
        while current in aliases:
            if current in seen:
                raise ValueError(f"Cyclic player identity alias: {current}")
            seen.add(current)
            current = aliases[current]
        return current

    for alias in aliases:
        resolve_alias(alias)

    display_names: dict[str, str] = {}
    for raw_name, raw_display_name in raw_display_names.items():
        if not isinstance(raw_name, str) or not isinstance(raw_display_name, str):
            raise ValueError("Player identity display_names must map strings to strings")
        normalized = resolve_alias(normalize_name(raw_name))
        display_name = raw_display_name.strip()
        if not normalized or not display_name:
            raise ValueError("Player identity display names cannot be empty")
        display_names[normalized] = display_name

    foreign_names: set[str] = set()
    for value in raw_foreign_names:
        if not isinstance(value, str):
            raise ValueError("Player identity foreign_player_names must contain strings")
        normalized = normalize_name(value)
        if not normalized:
            raise ValueError("Player identity foreign_player_names cannot be empty")
        foreign_names.add(resolve_alias(normalized))

    return PlayerIdentityConfig(
        version=version,
        aliases=aliases,
        display_names=display_names,
        foreign_player_names=frozenset(foreign_names),
    )
