"""Optional independent rendering check for the two pinned fixtures."""
from difflib import unified_diff
from subprocess import run
from xml.etree import ElementTree as ET

from check import BUILDS, FIXTURES, fixture, parse


def render(source, enabled):
    args = ["asciidoctor", "-S", "secure", "--failure-level", "WARN", "-e", "-o", "-"]
    for attribute in sorted(enabled):
        args.extend(["-a", attribute])
    result = run([*args, "-"], text=True, input=source, capture_output=True, timeout=15)
    if result.returncode:
        raise SystemExit(result.stderr or "Asciidoctor failed")
    root = ET.fromstring("<proof>" + result.stdout + "</proof>")
    if any(div.tag != "div" or len(div) != 1 or div[0].tag != "p" for div in root):
        raise SystemExit("Unexpected content in rendered paragraph fragment")
    return ["".join(div[0].itertext()) for div in root]


def main():
    version = run(["asciidoctor", "--version"], text=True, capture_output=True, check=True, timeout=10)
    print(version.stdout.splitlines()[0])
    comparisons = 0
    for name in FIXTURES:
        source = fixture(name)
        rows = parse(source)
        for build, enabled in BUILDS.items():
            predicted = [row.text for row in rows if build in row.builds]
            actual = render(source, enabled)
            if actual != predicted:
                diff = unified_diff(predicted, actual, "prediction", "render", lineterm="")
                raise SystemExit(f"{name} [{build}]\n" + "\n".join(diff))
            comparisons += len(rows)
            print(f"{name}.adoc  [{build}]  {len(actual)} paragraphs matched")
    print(f"{comparisons} visibility decisions verified across {len(FIXTURES)*len(BUILDS)} renders")


if __name__ == "__main__":
    main()
