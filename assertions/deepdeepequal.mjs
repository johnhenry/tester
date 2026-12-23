import TestError from "../testerror.mjs";
import { safeStringify } from "./safestringify.mjs";

// Like deepequal, but also handles cases deepequal silently gets wrong:
//   - Map/Set have no own enumerable string keys, so deepequal's
//     Object.keys() comparison sees two different-content Maps (or Sets)
//     as "equal" (both compare as 0 keys === 0 keys).
//   - Circular references: deepequal recurses forever (stack overflow).
//     `seen` tracks (a, b) pairs that are being compared on the current
//     path or have already compared equal, so a cycle that lines up on
//     both sides is treated as equal. `trail` lists those pairs in the
//     order they were added: when a comparison fails, every pair added
//     since it started is removed again, because each of them was either
//     the failed pair or was only found equal on the assumption that the
//     failed pair was. (Set matching tries candidates that are expected to
//     fail, so a failed comparison is not always the end of the run.)
const deepDeepEqual = (a, b, seen, trail) => {
  const mark = trail.length;
  if (compare(a, b, seen, trail)) return true;
  while (trail.length > mark) {
    const failedB = trail.pop();
    seen.get(trail.pop()).delete(failedB);
  }
  return false;
};

const compare = (a, b, seen, trail) => {
  if (a === b) return true;
  if (a && b && typeof a === "object" && typeof b === "object") {
    if (a.constructor !== b.constructor) return false;

    let bSeen = seen.get(a);
    if (bSeen) {
      if (bSeen.has(b)) return true;
    } else {
      bSeen = new Set();
      seen.set(a, bSeen);
    }
    bSeen.add(b);
    trail.push(a, b);

    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      for (let i = a.length; i-- !== 0; ) {
        if (!deepDeepEqual(a[i], b[i], seen, trail)) return false;
      }
      return true;
    }

    if (a instanceof Map) {
      if (a.size !== b.size) return false;
      for (const [key, value] of a) {
        if (!b.has(key)) return false;
        if (!deepDeepEqual(value, b.get(key), seen, trail)) return false;
      }
      return true;
    }

    if (a instanceof Set) {
      if (a.size !== b.size) return false;
      // Each member of `b` may be matched once: without `unmatched`, two
      // equal members of `a` could both pair with one member of `b`.
      const unmatched = new Set(b);
      for (const value of a) {
        let found = false;
        for (const candidate of unmatched) {
          if (deepDeepEqual(value, candidate, seen, trail)) {
            unmatched.delete(candidate);
            found = true;
            break;
          }
        }
        if (!found) return false;
      }
      return true;
    }

    if (a.constructor === RegExp) {
      return a.source === b.source && a.flags === b.flags;
    }
    // `typeof` guards: an object with no prototype has neither method.
    if (
      typeof a.valueOf === "function" &&
      a.valueOf !== Object.prototype.valueOf
    ) {
      return typeof b.valueOf === "function" && a.valueOf() === b.valueOf();
    }
    if (
      typeof a.toString === "function" &&
      a.toString !== Object.prototype.toString
    ) {
      return typeof b.toString === "function" && a.toString() === b.toString();
    }

    const keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) return false;
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    }
    for (const key of keys) {
      if (!deepDeepEqual(a[key], b[key], seen, trail)) return false;
    }
    return true;
  }
  return a !== a && b !== b;
};

export const DefaultMessage = "should be deeply-deeply equal";
/**
 * Assert deep structural equality including everything `deepequal` covers,
 * plus:
 * - Map contents (same size, same keys by `has`, values compared deeply).
 * - Set contents (same size, order-insensitive deep membership).
 * - Circular references: a cycle that lines up on both sides is equal
 *   instead of a stack overflow.
 *
 * @param {*} actual - Value under test.
 * @param {*} expected - Value it must deeply equal.
 * @param {string} [message="should be deeply-deeply equal"] - Reported on pass or fail.
 * @param {string} [operator="deepdeepequal"] - Operator name in TAP diagnostics.
 * @returns {string|TestError} `message` on pass; a TestError (with
 *   Map/Set/circular-safe stringified actual/expected) on failure.
 */
export default (
  actual,
  expected,
  message = DefaultMessage,
  operator = "deepdeepequal"
) => {
  if (deepDeepEqual(actual, expected, new Map(), [])) {
    return message;
  }
  return new TestError(message, {
    actual: safeStringify(actual),
    expected: safeStringify(expected),
    operator,
  });
};
