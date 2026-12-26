"""Find a build where a sentence mentions an unavailable fictional extension."""
import argparse
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
import re
import sys

LAMP = "XR_DEMO_lamp"
HORN = "XR_DEMO_horn"
NAMES = frozenset([LAMP, HORN])
BUILDS = {"none": set(), "lamp": {LAMP}, "horn": {HORN}, "both": NAMES}
FIXTURES = {
    "harbour": "ebff5d9c0f8230a22565859884cc7d6b19bb2abf3cdf5f01f42c4f9f074f7a35",
    "leaks": "bdb63461db636ef33a99913279d155b8cd9a792990444df6efeb895b47786c21",
}
DIRECTIVE = re.compile(r"(ifdef|ifndef|endif)::([\w,+]*)\[(.*)\]")
PROSE = re.compile(r"[A-Za-z][A-Za-z0-9_, ]*\.")


def fixture(name):
    """Only these two authored examples may reach the renderer. No path or stdin."""
    digest = FIXTURES[name]
    source = Path(__file__).with_name(name + ".adoc").read_text(encoding="utf-8")
    if sha256(source.encode()).hexdigest() != digest:
        raise ValueError(f"{name}.adoc has changed since review")
    return source


@dataclass(frozen=True)
class Sentence:
    line: int
    text: str
    builds: frozenset
    references: frozenset

    def missing(self, build):
        return sorted(self.references - BUILDS[build]) if build in self.builds else []


def matches(line, kind, expression):
    """The comma means any, the plus means all. Negate the whole result for ifndef."""
    either = "," in expression
    terms = expression.split("," if either else "+")
    if not set(terms) <= NAMES or len(terms) != len(set(terms)):
        raise ValueError(f"line {line}: unsupported condition {expression!r}")
    combine = any if either else all
    return frozenset(key for key, enabled in BUILDS.items()
                     if combine(t in enabled for t in terms) == (kind == "ifdef"))


def parse(source):
    active = frozenset(BUILDS)
    stack, rows = [], []
    for line, text in enumerate(source.splitlines(), 1):
        if not text:
            continue
        visible = active
        match = DIRECTIVE.fullmatch(text)
        if match:
            kind, expression, text = match.groups()
            if kind == "endif":
                if not stack or text or (expression and expression != stack[-1][1]):
                    raise ValueError(f"line {line}: unexpected or mismatched endif")
                _, _, active = stack.pop()
                continue
            visible = active & matches(line, kind, expression)
            if not text:
                stack.append((line, expression, active))
                active = visible
                continue
        if not PROSE.fullmatch(text):
            raise ValueError(f"line {line}: outside the single-sentence fixture syntax")
        refs = frozenset(re.findall(r"\bXR_\w+\b", text, re.IGNORECASE))
        if not refs <= NAMES:
            raise ValueError(f"line {line}: unknown extension")
        rows.append(Sentence(line, text, visible, refs))
    if stack:
        raise ValueError(f"line {stack[-1][0]}: missing endif")
    return rows


def findings(rows):
    for row in rows:
        for build in BUILDS:
            for name in row.missing(build):
                yield row.line, build, name


def matrix(rows):
    def cell(row, key):
        if key not in row.builds:
            return "."
        return "!" if row.missing(key) else "ok"

    print("Line  " + "  ".join(f"{key:>4}" for key in BUILDS) + "  Sentence")
    for row in rows:
        cells = "  ".join(f"{cell(row, key):>4}" for key in BUILDS)
        print(f"{row.line:>4}  {cells}  {row.text}")
    print(". hidden    ok shown    ! shown with a disabled reference\n")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("example", choices=FIXTURES)
    cli.add_argument("--matrix", action="store_true", help="show visibility in all builds")
    args = cli.parse_args()
    file = args.example + ".adoc"
    try:
        rows = parse(fixture(args.example))
    except (OSError, ValueError) as error:
        print(f"{file}: {error}", file=sys.stderr)
        return 2
    if args.matrix:
        matrix(rows)
    issues = list(findings(rows))
    for line, build, name in issues:
        print(f"{file}:{line}  [{build}] {name} is disabled")
    print(f"{file}  {len(rows)} sentences × {len(BUILDS)} builds  |  "
          f"{len(issues)} leaks on {len({line for line, _, _ in issues})} lines")
    return int(bool(issues))


if __name__ == "__main__":
    sys.exit(main())
