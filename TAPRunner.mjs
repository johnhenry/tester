const TAP_VERSION = 13;
import TestError from "./testerror.mjs";
import { safeString, safeStringify } from "./assertions/safestringify.mjs";

/**
 * Escape text so it's safe to interpolate into a single TAP result/comment
 * line: a raw, unescaped `#` on a TAP line starts a directive (e.g.
 * `# SKIP ...`, `# TODO ...`), so a spec-compliant parser reading a message
 * like `"# SKIP not really"` would record that test as skipped rather than
 * passed/failed — silent semantic corruption. Embedded newlines are also
 * escaped so a multi-line title/message can't produce orphan physical lines
 * that a TAP parser would misattribute to the wrong test point.
 *
 * Backslashes are escaped first so the `\#`/`\n` escapes introduced here
 * can't themselves be misread as pre-existing escapes in the input.
 * @param {*} text - Value to escape (coerced to a string; a value that
 *   cannot be coerced, such as `Object.create(null)`, becomes its
 *   `[object Type]` tag instead of throwing).
 * @returns {string}
 */
export const escapeTapText = function (text) {
  return safeString(text)
    .replace(/\\/g, "\\\\")
    .replace(/#/g, "\\#")
    .replace(/\r\n|\r|\n/g, "\\n");
};

/**
 * Format a TAP plan line, e.g. `1..20`.
 * @param {number} num - Number of assertions.
 * @returns {string}
 */
export const TAPResultRange = function (num) {
  return `1..${num}`;
};

/**
 * Format a title as a TAP comment line, e.g. `# my title`.
 * (Available for custom runners; `print` emits titles unprefixed.)
 * @param {string} title
 * @returns {string}
 */
export const TAPResultTitle = function (title) {
  return `# ${escapeTapText(title)}`;
};
// A diagnostic value as text. Arrays, and objects whose string form would
// only be the generic `[object Type]` tag (plain objects, Map, Set, objects
// with no prototype), are shown as JSON so their contents are visible;
// everything else (primitives, functions, Error, Date, ...) keeps its own
// string form.
const diagnosticText = (value) =>
  value !== null &&
  typeof value === "object" &&
  (Array.isArray(value) ||
    typeof value.toString !== "function" ||
    value.toString === Object.prototype.toString)
    ? safeStringify(value)
    : safeString(value);

/**
 * Format a failing result as a `not ok N - message` line followed by an
 * indented diagnostic block built from the TestError's key-value pairs.
 * Array and plain-object values (also Map, Set) are written as JSON; other
 * values as their string form.
 * @param {import("./testerror.mjs").default} output - The failing result.
 * @param {number} index - 1-based assertion index.
 * @returns {string}
 */
export const TAPResultFail = function (output, index) {
  const { message } = output;
  const result = [];
  result.push(`not ok ${index} - ${escapeTapText(message)}`);
  result.push(`  ---`);
  for (const [key, value] of output) {
    result.push(`    ${escapeTapText(key)}: ${escapeTapText(diagnosticText(value))}`);
  }
  result.push(`  ...`);
  return result.join("\n");
};

/**
 * Format a passing result as an `ok N - message` line.
 * @param {string} output - The passing result's message.
 * @param {number} index - 1-based assertion index.
 * @returns {string}
 */
export const TAPResultPass = function (output, index) {
  return `ok ${index} - ${escapeTapText(output)}`;
};

/**
 * Format the trailing `# tests / # pass / # fail` summary block.
 * @param {number} tests - Total assertions run.
 * @param {number} pass - Passing count.
 * @param {number} fail - Failing count.
 * @returns {string}
 */
export const TAPResultCounts = function (tests, pass, fail) {
  const result = [];
  result.push(`# tests ${tests}`);
  result.push(`# pass  ${pass}`);
  result.push(`# fail  ${fail}`);
  return result.join("\n");
};

const empty = () => {};
const identity = (x) => x;
/**
 * Execute a test and yield each result, optionally formatted.
 *
 * With only a `test` argument, yields raw results — the assertion's message
 * string on pass, or its TestError on failure — with no plan line, counts,
 * or other framing. The formatter arguments let a caller (like `print`)
 * turn the same stream into TAP text.
 *
 * The test generator receives `plan(n)`: calling it (at most once) declares
 * the expected assertion count, which is emitted via `resultRange` before
 * the first result; if `plan` is never called the range is emitted after
 * the final result instead, using the actual count.
 *
 * @param {GeneratorFunction|AsyncGeneratorFunction} test - Yields assertion results.
 * @param {string} [title=""] - Yielded first, verbatim, when non-empty.
 * @param {Function} [resultPass] - `(message, index) => output` for passes.
 * @param {Function} [resultFail] - `(testError, index) => output` for failures.
 * @param {Function} [resultCounts] - `(tests, pass, fail) => output`; falsy return is skipped.
 * @param {Function} [resultRange] - `(count) => output`; falsy return is skipped.
 * @yields {*} Title, formatted results, and any range/counts output, in order.
 */
export const run = async function* (
  test,
  title = "",
  resultPass = identity,
  resultFail = identity,
  resultCounts = empty,
  resultRange = empty
) {
  if (title) {
    yield title;
  }
  let index = 1;
  let planCalled = false;
  let indexPrinted = false;
  let num;
  let started;
  const plan = (number) => {
    if (planCalled) {
      throw new Error("do not call plan more than once");
    }
    planCalled = true;
    num = number;
  };
  let tests = 0;
  let pass = 0;
  let fail = 0;
  for await (const output of test(plan)) {
    if (planCalled && !started) {
      let range;
      if (num === undefined) {
        range = resultRange(index - 1);
      } else {
        range = resultRange(num);
      }
      if (range) {
        yield range;
      }
      indexPrinted = true;
    }
    if (output instanceof TestError) {
      yield resultFail(output, index);
      fail++;
    } else {
      yield resultPass(output, index);
      pass++;
    }
    index++;
    tests++;
    started = true;
  }
  if (!indexPrinted) {
    const range = resultRange(index - 1);
    if (range) {
      yield range;
    }
  }
  const counts = resultCounts(tests, pass, fail);
  if (counts) {
    yield counts;
  }
};

/**
 * Run a test and log its results as TAP text.
 *
 * This is what the package's default export delegates to. Emits an optional
 * `TAP version 13` header, the title (verbatim), `ok`/`not ok` lines, the
 * `1..N` plan line, and the `# tests / # pass / # fail` summary.
 *
 * @param {GeneratorFunction|AsyncGeneratorFunction} test - Yields assertion results.
 * @param {string} [title] - Printed before results when non-empty.
 * @param {Function} [log=console.log] - Sink for output lines.
 * @param {Function} [logError=console.error] - Currently unused: failures
 *   are formatted as `not ok` lines and sent to `log`. Kept so the
 *   position of `logVersion` does not change.
 * @param {boolean} [logVersion=true] - Print the `TAP version 13` header.
 * @returns {Promise<boolean>} `true` when no assertion failed. On failure,
 *   sets `process.exitCode = 1` where `process` exists (see comment below).
 */
// `print` awaits between every line it writes (via the `for await` below),
// which yields to the microtask queue on each iteration. If two `print`
// calls are in flight at once (e.g. two `tester()` calls racing, as happens
// when sibling ES modules each `await tester(...)` at their top level — see
// tester.test.mjs), those yields let their lines interleave on shared
// stdout: multiple "TAP version 13" headers, non-monotonic `ok N` indices
// from separate counters, and `1..N` plan lines scattered mid-stream. A
// spec-compliant TAP consumer can't parse that.
//
// `printQueue` is a mutex implemented as a promise chain: each `print` call
// awaits the previous call's completion before writing anything, so only
// one call's lines are ever being written at a time — concurrent callers
// are serialized into back-to-back, internally well-formed blocks instead
// of an interleaved mess.
let printQueue = Promise.resolve();

export const print = async function (
  test,
  title,
  log = console.log,
  logError = console.error,
  logVersion = true
) {
  const previous = printQueue;
  let release;
  printQueue = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    if (logVersion) {
      log(`TAP version ${TAP_VERSION}`);
    }
    let failCount = 0;
    const captureCounts = (tests, pass, fail) => {
      failCount = fail;
      return TAPResultCounts(tests, pass, fail);
    };
    // `run` yields `title` verbatim by design (see its JSDoc) so direct
    // callers of `run` get the raw string back. `print` is what actually
    // writes to the TAP stream, so it escapes the title here — before
    // handing it to `run` — rather than changing `run`'s contract.
    for await (const output of run(
      test,
      title ? escapeTapText(title) : title,
      TAPResultPass,
      TAPResultFail,
      captureCounts,
      TAPResultRange
    )) {
      if (output instanceof TestError) {
        logError(output);
      } else {
        log(output);
      }
    }
    // Without this, a failing TAP run still exits 0 — CI (or any script
    // checking the exit code) would never notice a failure. `process` isn't
    // guaranteed to exist here (this module also runs in the browser), so
    // this only takes effect where it's available.
    if (failCount > 0 && typeof process !== "undefined") {
      process.exitCode = 1;
    }
    return failCount === 0;
  } finally {
    release();
  }
};
