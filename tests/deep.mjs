import tester, { deepdeepequal } from "../index.mjs";
import TestError from "../testerror.mjs";

// deepdeepequal extends deepequal to correctly compare Map/Set contents
// (deepequal has no visibility into them — neither has own enumerable
// string keys, so two different-content Maps or Sets compare equal
// under plain deepequal) and to tolerate matching circular references.
await tester("Test deepdeepequal", function* () {
  yield deepdeepequal(
    [{ a: true, b: false }],
    [{ b: false, a: true }],
    "deepdeepequal should pass if given arguments are deeply equal"
  );

  const mapA = new Map([
    ["x", 1],
    ["y", 2],
  ]);
  const mapB = new Map([
    ["x", 1],
    ["y", 999],
  ]);
  yield deepdeepequal(mapA, mapB) instanceof TestError
    ? "deepdeepequal should catch differing Map content"
    : new TestError("deepdeepequal should catch differing Map content");

  const setA = new Set([1, 2, 3]);
  const setB = new Set([1, 2, 4]);
  yield deepdeepequal(setA, setB) instanceof TestError
    ? "deepdeepequal should catch differing Set content"
    : new TestError("deepdeepequal should catch differing Set content");

  yield deepdeepequal(
    new Set([{ id: 1 }, { id: 2 }]),
    new Set([{ id: 2 }, { id: 1 }]),
    "deepdeepequal should match Set content regardless of insertion order"
  );

  // matching circular references should not stack-overflow or report unequal
  const circA = { name: "a" };
  circA.self = circA;
  const circB = { name: "a" };
  circB.self = circB;
  yield deepdeepequal(
    circA,
    circB,
    "deepdeepequal should handle matching circular references"
  );

  // A matched Set member must be consumed: two {a:1} on the left may not
  // both pair with the single {a:1} on the right.
  yield deepdeepequal(
    new Set([{ a: 1 }, { a: 1 }]),
    new Set([{ a: 1 }, { a: 2 }])
  ) instanceof TestError
    ? "deepdeepequal should not match two Set members against one"
    : new TestError("deepdeepequal should not match two Set members against one");

  // A pair that failed while trying Set candidates must not be remembered
  // as equal: here o1 and bad differ, and are first compared (and
  // rejected) inside the Set before being compared directly.
  const o1 = { v: 1 };
  const o2 = { v: 2 };
  const bad = { v: 2 };
  const good = { v: 1 };
  yield deepdeepequal(
    [o1, new Set([o1, o2])],
    [bad, new Set([bad, good])]
  ) instanceof TestError
    ? "deepdeepequal should not reuse a failed comparison as a pass"
    : new TestError("deepdeepequal should not reuse a failed comparison as a pass");

  // Mismatched cycles are still unequal, matching ones still equal when
  // reached through a Set.
  const cycA = { name: "a" };
  cycA.self = cycA;
  const cycB = { name: "b" };
  cycB.self = cycB;
  yield deepdeepequal(new Set([cycA]), new Set([cycB])) instanceof TestError
    ? "deepdeepequal should catch differing circular Set members"
    : new TestError("deepdeepequal should catch differing circular Set members");

  // Objects without a prototype have no valueOf/toString to call.
  const bareA = Object.assign(Object.create(null), { a: 1 });
  const bareB = Object.assign(Object.create(null), { a: 1 });
  const bareC = Object.assign(Object.create(null), { a: 2 });
  let bareResult;
  try {
    bareResult = [deepdeepequal(bareA, bareB), deepdeepequal(bareA, bareC)];
  } catch (error) {
    bareResult = error;
  }
  yield Array.isArray(bareResult) &&
  typeof bareResult[0] === "string" &&
  bareResult[1] instanceof TestError
    ? "deepdeepequal should compare null-prototype objects by their keys"
    : new TestError("deepdeepequal should compare null-prototype objects by their keys");
});
