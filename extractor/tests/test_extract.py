import json
import tempfile
import unittest
from pathlib import Path

from extract import load_resume_records, sha256
from ibl_extract import __version__


class ResumeTest(unittest.TestCase):
    def test_resume_reprocesses_stale_version_and_changed_source(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "report.pdf"
            source.write_bytes(b"current")
            raw_dir = root / "raw_reports"
            raw_dir.mkdir()

            stale_version = {
                "source_path": str(source),
                "source_sha256": sha256(source),
                "extractor_version": "stale-test-version",
                "parse_status": "parsed",
                "pages": [],
            }
            (raw_dir / "stale-version.json").write_text(
                json.dumps(stale_version), encoding="utf-8"
            )
            records, existing_paths = load_resume_records(
                raw_dir, [source], set()
            )

            self.assertEqual(records, [])
            self.assertEqual(existing_paths, set())
            current_source_record = {
                "source_path": str(source),
                "source_sha256": sha256(source),
                "extractor_version": __version__,
                "parse_status": "parsed",
            }
            (raw_dir / "current-source.json").write_text(
                json.dumps(current_source_record), encoding="utf-8"
            )
            records, existing_paths = load_resume_records(
                raw_dir, [source], set()
            )
            self.assertEqual(len(records), 1)
            self.assertEqual(existing_paths, {str(source)})

            source.write_bytes(b"changed")

            records, existing_paths = load_resume_records(
                raw_dir, [source], set()
            )

            self.assertEqual(records, [])
            self.assertEqual(existing_paths, set())

    def test_resume_drops_checkpoint_for_removed_source(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "removed.pdf"
            source.write_bytes(b"old")
            raw_dir = root / "raw_reports"
            raw_dir.mkdir()
            record = {
                "source_path": str(source),
                "source_sha256": sha256(source),
                "extractor_version": __version__,
                "parse_status": "parsed",
            }
            (raw_dir / "removed.json").write_text(
                json.dumps(record), encoding="utf-8"
            )

            records, existing_paths = load_resume_records(
                raw_dir, [], set()
            )

            self.assertEqual(records, [])
            self.assertEqual(existing_paths, set())


if __name__ == "__main__":
    unittest.main()
