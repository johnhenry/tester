# Changelog

This project has lived at three npm addresses. Its original working name
was **Tester**, but the unscoped `tester` name on npm was already taken, so
it shipped as **`pop-quiz`** (`0.0.0`–`0.0.7`, 2022–2025; then `1.0.0`/`1.0.1`
in July 2026 via a parallel publish from the vendored copy inside
`johnhenry/lib`). In August 2026 it was adopted into the `@johnhenry` scope
as **`@johnhenry/tester`**, restarting its version line at `0.0.0` — a new
address and era, not a maturity signal. The unscoped `pop-quiz` versions
remain on npm for existing consumers.

## [0.1.0] - 2026-12-26

### Fixed

- `deepdeepequal` no longer passes two Sets of the same size when one
  member of the expected Set matches several members of the actual one,
  e.g. `new Set([{ a: 1 }, { a: 1 }])` against
  `new Set([{ a: 1 }, { a: 2 }])`. Each member is now matched once.
- `deepdeepequal` no longer remembers a comparison that failed. While
  matching Set members it compares pairs that are expected to differ; such
  a pair was left marked as "being compared", so meeting the same two
  objects again (elsewhere in the same structure) reported them as equal.
- `tester(test, primaryTest)` (no title) now works as its type declaration
  says: `tester(test, false)` leaves out the `TAP version 13` line. Before,
  `false` was ignored, and `tester(test, true)` rejected with a TypeError
  after printing the test's source as its title.
- A failing assertion on an unusual value is now reported as `not ok`
  instead of throwing out of the assertion or out of the run:
  - `deepequal` on BigInt values, or when one of the two values is circular
    (the diagnostics show `"1n"` and `"[Circular]"`);
  - `deepequal` and `deepdeepequal` on objects with no prototype
    (`Object.create(null)`), which are now compared by their keys;
  - any failure whose diagnostic value cannot be converted to a string,
    such as `equal(Object.create(null), 1)`. `escapeTapText` falls back to
    the value's `[object Type]` tag.

### Changed

- Diagnostic blocks show the contents of arrays and plain objects (also Map
  and Set) as JSON. `equal({ a: 1 }, { a: 2 })` used to print
  `actual: [object Object]`; it now prints `actual: {"a":1}`. Values with
  their own string form (Error, Date, functions, primitives) are unchanged.
- A failing `doesnotthrow` includes the thrown error as an `error`
  diagnostic.
- `deepdeepequal` diagnostics show nested BigInt values and mark circular
  references as `"[Circular]"` instead of falling back to
  `[object Object]`.
- CI tests Node 26 (the `engines` floor) as well as 20, 22 and 24, and runs
  `npm run typecheck`.

### Documentation

- The README calls the default export `tester` (it said "quiz"), describes
  `primaryTest`, `TAPRunner`, `unique` and `TestError`, and has a
  Limitations section: `plan(n)` is not enforced, and `tester` cannot be
  called from inside a running test.
- `print`'s `logError` parameter is documented as unused (failures have
  always gone to `log` as `not ok` lines).
- `unique`'s declaration says that values are unique per generator and that
  `"symbol"` uses `Symbol.for`.

### Removed

- `index.html`, a generated copy of an old README (it still said
  `@johnhenry/tester@0.0.0`). `test.html` remains as the browser entry
  point for the suite. Not part of the published package.
- `scripts/npm-publish-if-new.mjs`, unused since publishing moved to the
  shared `johnhenry/workflows` workflow. Not part of the published package.

### Upgrading

- `^0.0.1` matches only `0.0.1`; change the range.
- A `deepdeepequal` test on Sets, or on structures with Sets in them, may now
  fail where it passed. The old result was wrong; look at the test.
- If a program reads the diagnostic lines, `actual` and `expected` are JSON
  for arrays, plain objects, Map and Set.
- `tester(test, false)` prints no `TAP version 13` line, as documented.

## [0.0.1] - 2026-09-26

### Added

- JSDoc on the public API (default export, all assertions, `TestError`,
  `TAPRunner` exports).
- Runnable, self-checking examples in `examples/` (`npm run examples`),
  also run in CI. (In the repository only; not in the npm package.)
- Hand-written TypeScript declarations (`.d.mts`) for every `exports`
  subpath (`.`, `./TAPRunner`, `./assertions`, `./unique`, `./testerror`),
  with a `types` condition added ahead of `default` in each. Previously no
  subpath shipped any declarations, so every import required
  `@ts-expect-error` ([#12](https://github.com/johnhenry/tester/issues/12)).
- `npm run typecheck` — typechecks a new fixture
  (`tests/types/consumer.ts`) that imports the package by its published
  name and every subpath, exercising real assertion signatures,
  `TAPRunner.run`/`print`, `unique`, and `TestError`, as a regression test
  for the declarations above.
- A "TypeScript" section in the README documenting the new type support.
- `typescript` as a devDependency (dev-only — not published; the shipped
  runtime files remain zero-dependency).

## [0.0.0] - 2026-08-25

First release as `@johnhenry/tester` (third npm address; see provenance
above). Functionally equivalent to `pop-quiz@1.0.1`.

### Changed

- Package renamed `pop-quiz` → `@johnhenry/tester`; version restarted at
  `0.0.0` per the scope's convention.
- Publishes from CI on GitHub release, with npm provenance.

## pop-quiz (prior address)

### [1.0.1] - 2026-07-03

- **Fixed**: a failing TAP run now exits non-zero — `print` sets
  `process.exitCode = 1` when any assertion fails. Before this, a test
  file full of failures still exited `0`, so CI stayed silently green.
  All earlier versions (`<= 1.0.0`) have this bug.
- **Added**: `deepdeepequal` — deep equality that also compares Map and
  Set contents (plain `deepequal` silently can't see either) and
  tolerates matching circular references.
- **Added**: CI test workflow (Node 20/22/24).

### [1.0.0] - 2026-07-03

- Version bump published in parallel from the vendored copy of this
  package inside `johnhenry/lib`. No functional change over `0.0.7`.

### [0.0.0]–[0.0.7] - 2022-05-22 to 2025-04-28

- Original releases: the quiz/generator API, the bundled assertions
  (all of today's except `deepdeepequal`), `TAPRunner` (`run`/`print`),
  TAP output, browser entry points (`index.html`, `test.html`).
