// tap-format.mjs replaces console.log while it runs two concurrent tests.
// Importing it here makes this file wait until it has finished, so neither
// file's captured output ends up in the other's.
import "./tap-format.mjs";
import tester, {
  ok,
  equal,
  deepequal,
  deepdeepequal,
  doesnotthrow,
} from "../index.mjs";
import { escapeTapText, TAPResultFail } from "../TAPRunner.mjs";
import TestError from "../testerror.mjs";

// Regression coverage: values that cannot be turned into a string or into
// JSON in the obvious way used to throw out of an assertion (or out of the
// TAP formatter), so the whole run crashed instead of reporting `not ok`.

// Call `fn`; return its result, or the error it threw.
const attempt = (fn) => {
  try {
    return fn();
  } catch (error) {
    return error;
  }
};
const failedWithout = (result, unwanted) =>
  result instanceof TestError &&
  !TAPResultFail(result, 1).includes(unwanted);

await tester("Test unusual values", async function* () {
  const bigint = attempt(() => deepequal(1n, 2n));
  yield ok(
    bigint instanceof TestError && bigint.val.actual === '"1n"',
    "a failing deepequal on BigInt values returns a TestError"
  );
  yield ok(
    attempt(() => deepequal({ n: 1n }, { n: 2n })) instanceof TestError,
    "a failing deepequal on nested BigInt values returns a TestError"
  );
  yield ok(
    attempt(() => deepdeepequal({ n: 1n }, { n: 2n })).val?.actual ===
      '{"n":"1n"}',
    "a failing deepdeepequal shows nested BigInt values"
  );

  const circular = { name: "a" };
  circular.self = circular;
  const circularResult = attempt(() => deepequal(circular, { name: "b" }));
  yield ok(
    circularResult instanceof TestError &&
      circularResult.val.actual === '{"name":"a","self":"[Circular]"}',
    "a failing deepequal on a circular object returns a TestError"
  );
  const shared = { x: 1 };
  yield ok(
    attempt(() => deepequal([shared, shared], [])).val?.actual ===
      '[{"x":1},{"x":1}]',
    "a value that appears twice without a cycle is not reported as circular"
  );
  const circularMap = new Map();
  circularMap.set("self", circularMap);
  yield ok(
    attempt(() => deepdeepequal(circularMap, new Map())).val?.actual ===
      '{"__map__":[["self","[Circular]"]]}',
    "a failing deepdeepequal on a circular Map shows where the cycle is"
  );

  const bare = () => Object.assign(Object.create(null), { a: 1 });
  yield ok(
    attempt(() => deepequal(bare(), bare())) === "should be deep equal",
    "deepequal compares null-prototype objects by their keys"
  );
  yield ok(
    attempt(() => deepequal(bare(), Object.create(null))) instanceof TestError,
    "deepequal reports differing null-prototype objects"
  );

  yield ok(
    attempt(() => escapeTapText(Object.create(null))) === "[object Object]",
    "escapeTapText accepts a value that cannot be converted to a string"
  );
  const bareFailure = attempt(() => TAPResultFail(equal(bare(), 1), 1));
  yield ok(
    typeof bareFailure === "string" && bareFailure.includes('actual: {"a":1}'),
    "a failing equal on a null-prototype object formats as not ok"
  );
});

await tester("Test failure diagnostics", async function* () {
  const objects = TAPResultFail(equal({ a: 1 }, { a: 2 }), 1);
  yield ok(
    objects.includes('actual: {"a":1}') && objects.includes('expected: {"a":2}'),
    "object values in a diagnostic block show their contents"
  );
  yield ok(
    TAPResultFail(equal([1, [2]], 3), 1).includes("actual: [1,[2]]"),
    "array values in a diagnostic block show their structure"
  );
  yield ok(
    failedWithout(equal(new Map([["k", 1]]), 1), "[object Map]"),
    "Map values in a diagnostic block show their contents"
  );
  yield ok(
    TAPResultFail(equal(new Error("boom"), 1), 1).includes("actual: Error: boom"),
    "values with their own toString keep using it"
  );
  yield ok(
    TAPResultFail(equal("a # b", 1), 1).includes("actual: a \\# b"),
    "string values are still escaped, not quoted"
  );

  const thrown = await doesnotthrow(() => {
    throw new RangeError("out of range");
  });
  yield ok(
    thrown instanceof TestError &&
      TAPResultFail(thrown, 1).includes("error: RangeError: out of range"),
    "a failing doesnotthrow reports the error that was thrown"
  );
});

// `tester(test, primaryTest)` (no title): the second argument is the
// header switch, not a test. This runs at module top level because a
// `tester()` call cannot be made from inside a running test.
const captured = [];
const originalLog = console.log;
console.log = (line) => captured.push(String(line));
let withoutHeader;
let withHeader;
try {
  withoutHeader = await attempt(() =>
    tester(function* () {
      yield "untitled, no header";
    }, false)
  );
  withHeader = await Promise.resolve(
    attempt(() =>
      tester(function* () {
        yield "untitled, with header";
      }, true)
    )
  ).catch((error) => error);
} finally {
  console.log = originalLog;
}

await tester("Test tester(test, primaryTest)", function* () {
  yield ok(
    withoutHeader === true && withHeader === true,
    "both calls run the test and resolve true"
  );
  yield ok(
    captured.filter((line) => line === "TAP version 13").length === 1,
    "primaryTest false leaves out the TAP version line, true prints it"
  );
  yield ok(
    captured.includes("ok 1 - untitled, no header") &&
      captured.includes("ok 1 - untitled, with header") &&
      !captured.some((line) => line.includes("function")),
    "the test function is not printed as a title"
  );
}, false);
