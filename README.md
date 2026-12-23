# Tester

[![npm version](https://img.shields.io/npm/v/%40johnhenry%2Ftester.svg)](https://www.npmjs.com/package/@johnhenry/tester)
[![CI](https://github.com/johnhenry/tester/actions/workflows/test.yaml/badge.svg)](https://github.com/johnhenry/tester/actions/workflows/test.yaml)
[![license](https://img.shields.io/npm/l/%40johnhenry%2Ftester.svg)](LICENSE)

Full documentation: [opensource.johnhenry.me/tester](https://opensource.johnhenry.me/tester/)

`@johnhenry/tester@0.0.1`

A context-independent testing framework inspired by [tape](https://github.com/substack/tape).

## Provenance

This project's original working name was **Tester**, but it was published to
npm as **`pop-quiz`** (npm doesn't rename packages, and the unscoped `tester`
name was already taken by an unrelated package). `pop-quiz` was published
`0.0.0`–`0.0.7` between 2022 and 2025, then bumped to `1.0.0`/`1.0.1` in July
2026 by a parallel publish from a vendored copy of this package inside
`johnhenry/lib`.

The GitHub repository has since been renamed from `pop-quiz` back to
`tester`, and the package is now adopted into the `@johnhenry` npm scope as
**`@johnhenry/tester`**, restarting its version at **`0.0.0`** per this
scope's convention (a new address is a new era). The prior `pop-quiz`
versions (last published: `1.0.1`) remain on npm, unscoped and undeprecated,
for existing consumers.

## Comparison to Tape

Like Tape, tester

- can be run directly using [node](https://nodejs.org) without any binaries or transformations.
- produces output using the standard [Test Anything Protocol](https://testanything.org/).

Unlike Tape, tester

- can be run directly in [node](https://nodejs.org), [deno](https://deno.land), and browser environments
  without any binaries or transformations.
- requires no dependencies
- uses external assertions and makes it easy to write your own.

## Context-Agnostic

Tests run in same context as your application. No special executables needed.

## TAP Output

Tester outputs to the console using a partial implementation of the [Test Anything Protocol](https://testanything.org/tap-specification.html).

## Installation

Install via npm with `npm install @johnhenry/tester`
or
import directly from website:

```javascript
import tester from "https://cdn.jsdelivr.net/npm/@johnhenry/tester@0.0.1/index.mjs";
```

## TypeScript

Type declarations ship for every subpath (`.`, `./TAPRunner`, `./assertions`,
`./unique`, `./testerror`) — no `@ts-expect-error` needed on import. Each
assertion is typed as returning `string | TestError`; narrow on
`instanceof TestError` to read its diagnostic fields.

## Examples

Runnable, self-checking examples live in [./examples](./examples/) — basic
assertions and TAP output, subtests, `deepdeepequal` (Map/Set/circular),
and exit-code behavior. Run them all with `npm run examples`.

## API

Tester's API consists of two main components:

- The `tester` function acts on a group of assertions.
- The assertions themselves, which return errors if a given condition is not satisfied.

### tester

The `tester` function is the default export.

It takes a [possibly asynchronous] generator function. We call this a "test".

Results of assertions are yielded from within the body of a test.

```javascript
import tester from "@johnhenry/tester";
tester(function* () {
  yield /*some assertion result*/;
  yield /*some other assertion result*/;
});
```

A title may come first, and a `primaryTest` flag may follow the test:
`tester(title, test, primaryTest)` or `tester(test, primaryTest)`. Pass
`false` as `primaryTest` to leave out the `TAP version 13` line, so that a
file with several test groups prints it once.

`tester` returns a promise of `true` when no assertion failed and `false`
otherwise. On failure it also sets `process.exitCode = 1` where `process`
exists.

### Assertions

The named exports are assertions.

Call them within a test and yield their results.

```javascript
import tester, { ok, notok } from "@johnhenry/tester";

tester(function* () {
  yield ok(true);
  yield notok(false);
});
```

#### Included Assertions

Besides ok and notok, a number of assertions are included:

- ok -- test passes if and only if the given argument to a test is TRUTHY.
- notok -- test passes if and only if the given argument to a test is FALSY.
- equal -- test passes if and only if the two given arguments are THE SAME object.
- notequal -- test passes if and only if the two given arguments are NOT THE SAME object.
- deepequal -- test passes if and only if two objects are deeply equal.
- deepdeepequal -- like deepequal, but also compares Map/Set contents (deepequal can't see them — neither has own enumerable string keys) and tolerates matching circular references.
- pass -- test ALWAYS PASSES
- fail -- test ALWAYS FAILS
- subtestpass -- test passes if and only if the given argument is a test in which ALL THE ASSERTIONS PASS.
- subtestfail -- test passes if and only if the given argument is a test in which EVERY ASSERTION FAILS.
- throws -- test passes if and only if the given function THROWS AN ERROR when called
- doesnotthrow -- test passes if and only if the given function DOES NOT THROW AN ERROR when called

`throws`, `doesnotthrow`, `subtestpass` and `subtestfail` return a promise.
Yield it like any other result: the runner awaits what a test yields. For
`throws` and `doesnotthrow` the function's result is awaited too, so a
rejected promise counts as a throw. A failing
`doesnotthrow` reports the error that was thrown as its `error` diagnostic.

### plan

The first argument passed to a test (by `tester`, `print` and `run` alike) is a function.
We'll call it "plan", but you can name it anything you like ("expect", "assertions", etc.)
When _plan_ is called with an integer, it declares the number of expected assertions in a given test function,
and the plan line (`1..n`) is printed before the first result instead of after the last.
Calling it twice throws.

```javascript
import tester, { ok } from "@johnhenry/tester";

tester(function* (plan) {
  plan(1);
  yield ok(true);
});
```

The count is not checked: see [Limitations](#limitations).

## Adding a new assertion

`deepdeepequal` is the best real worked example in this package's own
history (see the CHANGELOG's `pop-quiz 1.0.1` entry) — the harder of the two
cases, because unlike a one-line comparison it needs its own recursion and a
`seen` map for circular references, on top of the shared convention every
assertion follows.

Every assertion is a plain function following one small, repeatable pattern,
so a new one does too:

1. **`assertions/<name>.mjs`** — the assertion itself. The last parameter is
   an _operator string_ (used for the TAP protocol, overridable); the
   next-to-last is a _default expected message_ (also overridable); every
   preceding argument is a condition to test. Returns the message on pass,
   or `new TestError(message, details)` on fail, where `details` is an
   object whose key-value pairs are displayed as part of TAP output.

   ```javascript
   import TestError from "../testerror.mjs";

   export default (/*given conditions*/, message = "...", operator = "<name>") => {
     if (/*conditions are met*/) {
       return message;
     }
     return new TestError(message, /*details object*/);
   };
   ```

2. **`assertions/index.mjs`** — one line: `export { default as <name> } from
   "./<name>.mjs";`. This is the only place a new assertion needs to be
   registered — root `index.mjs` re-exports everything from here
   (`export * from "./assertions/index.mjs"`), so nothing else needs to know
   a new assertion exists.

**The one part that isn't boilerplate: the condition check itself.**
Everything above the `if` is convention; the `if` is the actual assertion
logic. `deepdeepequal`'s is the least trivial one in this package: plain
`deepequal`'s `Object.keys()` comparison can't see Map/Set contents (neither
has own enumerable string keys, so two different-content Maps both compare
as "0 keys === 0 keys"), and a naive deep-equal recurses forever on a cycle.
`deepdeepequal` threads a `seen` map of `(a, b)` pairs already being
compared on the current path, so a cycle that lines up on both sides is
treated as equal instead of overflowing the stack — see
[`assertions/deepdeepequal.mjs`](assertions/deepdeepequal.mjs).

Run `node examples/03-deepdeepequal.mjs` to see it work for real, or
`npm run examples` for the full set.

### TestError API

The test error is constructed with two items:

- An expected message.
- An object whose key-value pairs are displayed as part of TAP output
  (default `{}`). It is kept as `.val`, and iterating a TestError yields its
  `[key, value]` pairs.

`TestError` is the default export of `@johnhenry/tester/testerror`. In the
diagnostic block, arrays and plain objects (also Map and Set) are written as
JSON and other values as their string form.

## TAPRunner, print, run

The file "/TAPRunner.mjs" export methods "print" and "run".
"print" functions similarly to the default export of "index.mjs" --
both of which rely on "run" to execute underlying code.

When called with a single argument (a test),
"run" yields only the results of the test (string or Error) without additional processing.

Both are exported from `@johnhenry/tester/TAPRunner`:

- `run(test, title, resultPass, resultFail, resultCounts, resultRange)` is an
  async generator. The optional functions format a pass, a failure, the
  counts and the plan line; `title`, when given, is yielded first, unchanged.
- `print(test, title, log, logError, logVersion)` runs `run` with the TAP
  formatters and passes each line to `log` (default `console.log`).
  `logError` is currently unused. `logVersion` (default `true`) prints the
  `TAP version 13` line. Calls are queued, so two calls that overlap do not
  mix their output.
- The formatters `TAPResultPass`, `TAPResultFail`, `TAPResultCounts`,
  `TAPResultRange` and `TAPResultTitle`, and `escapeTapText`, which
  backslash-escapes `\`, `#` and line breaks. `print` escapes titles,
  messages and diagnostics with it.

## unique

`@johnhenry/tester/unique` exports `unique(kind, prefix)`, an infinite
generator of values for use as test data: numbers from 0 by default,
`"string"` (`"<prefix>:0"`, `"<prefix>:1"`, ...), `"bigint"` or `"symbol"`.
Values are unique within one generator, not across generators: each call
starts again at 0, and `"symbol"` uses `Symbol.for`, so two generators with
the same prefix yield the same symbols.

## Limitations

- `plan(n)` is not enforced. A test that yields more or fewer results than
  planned still passes, and a test that yields nothing prints `1..0`
  whatever was planned.
- Do not call `tester` (or `print`) from inside a running test: the inner
  call waits for the outer one to finish and neither does (Node then exits
  with code 13 if the outer call was awaited at the top level). Use `subtestpass` / `subtestfail` for a test
  within a test.
- There are no `# SKIP` or `# TODO` directives; a `#` in a message is escaped.
- `deepequal` does not look inside a Map or Set and overflows the stack on a
  circular value. Use `deepdeepequal` for those.
