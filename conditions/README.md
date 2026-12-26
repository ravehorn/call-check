# When one signal is missing

The instruction “Pair `XR_DEMO_lamp` with `XR_DEMO_horn`” needs **both** fictional extensions. A comma in the AsciiDoc guard lets it through with either one. Two builds then tell a reader to use something unavailable.

```asciidoc
ifdef::XR_DEMO_lamp,XR_DEMO_horn[]
Pair XR_DEMO_lamp with XR_DEMO_horn.
endif::[]
```

Changing the comma to `+` fixes this case. Nesting two positive guards gives the same result.

| Build | Comma guard | Plus or nested guards |
| --- | --- | --- |
| Neither | Hidden | Hidden |
| Lamp only | Shown without the horn | Hidden |
| Horn only | Shown without the lamp | Hidden |
| Both | Shown | Shown |

## Run the proof

From this directory with Python 3.9 or later, no packages or network needed.

```sh
python3 check.py harbour --matrix
python3 -m unittest -v test_conditions.py
python3 check.py leaks --matrix
```

The last command intentionally exits **1**. It finds eight disabled references on five lines. For the example above, the two diagnostics identify the exact failing builds.

```text
leaks.adoc:10  [lamp] XR_DEMO_horn is disabled
leaks.adoc:10  [horn] XR_DEMO_lamp is disabled
```

The clean example exits **0**. Exit **2** signals a usage or input error. The matrix shows every sentence, including hidden ones. The checker intersects the builds allowed by each enclosing guard, then tests each visible reference against that build. `ifndef` negates the entire expression.

## Independent rendering check

With trusted [Asciidoctor 2.0.26](https://rubygems.org/gems/asciidoctor/versions/2.0.26) on the path, run `python3 compare.py`. It compares the ordered paragraphs predicted by Python with actual HTML output in secure mode. All **64 visibility decisions across eight renders** matched locally. All nine Python tests passed.

## Scope

Only the two checksum-pinned examples are accepted. Their syntax covers one plain sentence per line, block and single-line [conditional directives](https://docs.asciidoctor.org/asciidoc/latest/directives/ifdef-ifndef/), named or unnamed closers, and nesting. Every extension mention means the feature is needed. The checker cannot infer intent, identify missing required text, expand includes or macros, or validate arbitrary manuals.

Original AI-written code and fictional examples. No client materials, contract or endorsement.
