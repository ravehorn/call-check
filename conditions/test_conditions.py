"""Independent expectations for this two-extension demonstration."""
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

from check import BUILDS, HORN, LAMP, findings, fixture, parse


class Conditions(unittest.TestCase):
    def test_all_visibility_decisions(self):
        # Expected source lines in output order, authored separately from the parser.
        expected = {
            "harbour": {
                "none": [1, 29, 32, 36],
                "lamp": [1, 4, 11, 22, 36],
                "horn": [1, 15, 22, 25, 29, 36],
                "both": [1, 4, 7, 15, 18, 22],
            },
            "leaks": {
                "none": [1, 6],
                "lamp": [1, 3, 6, 10],
                "horn": [1, 10, 15],
                "both": [1, 3, 10],
            },
        }
        for name, builds in expected.items():
            rows = parse(fixture(name))
            self.assertEqual({k: [r.line for r in rows if k in r.builds] for k in BUILDS}, builds)

    def test_valid_guards(self):
        self.assertEqual(list(findings(parse(fixture("harbour")))), [])

    def test_exact_counterexamples(self):
        self.assertEqual(list(findings(parse(fixture("leaks")))), [
            (1, "none", LAMP), (1, "horn", LAMP),
            (3, "lamp", HORN),
            (6, "none", HORN), (6, "lamp", HORN),
            (10, "lamp", HORN), (10, "horn", LAMP),
            (15, "horn", LAMP),
        ])

    def test_one_character_repair(self):
        pair = f"ifdef::{LAMP},{HORN}[Pair {LAMP} with {HORN}.]"
        self.assertEqual(len(list(findings(parse(pair)))), 2)
        fixed = parse(pair.replace(",", "+"))
        self.assertEqual(list(findings(fixed)), [])
        self.assertEqual(fixed[0].builds, {"both"})

    def test_inline_guard_does_not_escape_its_line(self):
        rows = parse(f"ifndef::{LAMP}[First.]\n\nSecond.")
        self.assertEqual(rows[0].builds, {"none", "horn"})
        self.assertEqual(rows[1].builds, set(BUILDS))

    def test_contradiction_is_hidden(self):
        source = f"ifdef::{HORN}[]\nifndef::{HORN}[Use {LAMP}.]\nendif::[]"
        self.assertFalse(parse(source)[0].builds)
        self.assertFalse(list(findings(parse(source))))

    def test_reject_unsupported_or_malformed_syntax(self):
        for bad in ["endif::[]", "ifdef::[]", "ifeval::[1 == 1]", ":flag:", "A heading",
                    "XR_DEMO_unknown.", "ifdef::XR_DEMO_unknown[Text.]",
                    f"ifdef::{LAMP}[]", f"ifdef::{LAMP}[]\nendif::{HORN}[]",
                    f"ifdef::{LAMP},{HORN}+{LAMP}[Text.]", f"ifdef::{LAMP}[Text.]\nendif::[]",
                    f"ifdef::{LAMP}+{LAMP}[Text.]", "include::other.adoc[]"]:
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, "line "):
                parse(bad)

    def test_only_reviewed_fixtures(self):
        with patch.object(Path, "read_text", return_value="Changed."):
            with self.assertRaisesRegex(ValueError, "changed"):
                fixture("harbour")

    def test_cli(self):
        entry = Path(__file__).with_name("check.py")
        for name, code, message in [("harbour", 0, "0 leaks"), ("leaks", 1, "8 leaks"),
                                    ("other.adoc", 2, "invalid choice")]:
            result = subprocess.run([sys.executable, "-B", str(entry), name, "--matrix"],
                                    text=True, capture_output=True, timeout=10)
            self.assertEqual(result.returncode, code)
            self.assertIn(message, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
