from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from ibl_extract.player_identity import load_player_identity_config


class PlayerIdentityConfigTest(unittest.TestCase):
    def test_shared_config_resolves_known_alias_and_category(self) -> None:
        config = load_player_identity_config()

        self.assertEqual(
            config.canonical_name("Greans Chandra B. Tangkulung"),
            "greans chandra bartes tangkulung",
        )
        self.assertEqual(
            config.display_name_for("greans chandra b tangkulung"),
            "Greans Chandra Bartes Tangkulung",
        )
        self.assertEqual(
            config.category_for_name("Darnell D. Cowart Junior"),
            "import",
        )
        for name in (
            "Yesaya A. Saudale",
            "Yesaya Alessandro M J Saudale",
            "Yesaya Alessandro Michael Joseph Saudale",
            "Yesaya Alessandro Saudale",
        ):
            self.assertEqual(
                config.canonical_name(name),
                "yesaya alessandro saudale",
            )
            self.assertEqual(
                config.display_name_for(name),
                "Yesaya Alessandro Saudale",
            )
            self.assertEqual(config.category_for_name(name), "local")

    def test_rejects_conflicting_or_invalid_aliases(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            path = Path(tmp_dir) / "player-identities.json"
            path.write_text(
                json.dumps(
                    {
                        "version": 1,
                        "aliases": {"Alias": "Alias"},
                        "display_names": {},
                        "foreign_player_names": [],
                    }
                ),
                encoding="utf-8",
            )

            with self.assertRaisesRegex(ValueError, "cannot target itself"):
                load_player_identity_config(path)

    def test_resolves_alias_chain_and_rejects_cycles(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            path = Path(tmp_dir) / "player-identities.json"
            path.write_text(
                json.dumps(
                    {
                        "version": 1,
                        "aliases": {
                            "A Player": "B Player",
                            "B Player": "C Player",
                        },
                        "display_names": {"C Player": "C. Player"},
                        "foreign_player_names": ["C Player"],
                    }
                ),
                encoding="utf-8",
            )
            config = load_player_identity_config(path)
            self.assertEqual(config.canonical_name("A Player"), "c player")
            self.assertEqual(config.display_name_for("A Player"), "C. Player")
            self.assertEqual(config.category_for_name("A Player"), "import")

            path.write_text(
                json.dumps(
                    {
                        "version": 1,
                        "aliases": {
                            "A Player": "B Player",
                            "B Player": "A Player",
                        },
                        "display_names": {},
                        "foreign_player_names": [],
                    }
                ),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "Cyclic"):
                load_player_identity_config(path)
