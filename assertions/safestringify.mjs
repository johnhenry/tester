// Internal helpers shared by the assertions and the TAP formatter. Not part
// of the public API (not re-exported from ./index.mjs).

/**
 * `String(value)` that cannot throw: an object with no usable
 * `toString`/`valueOf` (e.g. `Object.create(null)`) falls back to its
 * `[object Type]` tag.
 * @param {*} value
 * @returns {string}
 */
export const safeString = (value) => {
  try {
    return String(value);
  } catch {
    return Object.prototype.toString.call(value);
  }
};

/**
 * `JSON.stringify(value)` for diagnostics, extended so it does not throw:
 * - BigInt values are written as `"1n"`.
 * - A circular reference is written as `"[Circular]"`.
 * - Map and Set contents are written as `{"__map__": [...entries]}` and
 *   `{"__set__": [...values]}`.
 * Anything JSON has no form for (e.g. `undefined`, a function) comes back
 * through `safeString`.
 * @param {*} value
 * @returns {string}
 */
export const safeStringify = (value) => {
  // The objects on the path from the root to the value being visited:
  // `node` is what JSON.stringify walks (and passes as `this`), `original`
  // is the value it stands for (they differ for Map and Set).
  const path = [];
  try {
    const result = JSON.stringify(value, function (_key, v) {
      if (typeof v === "bigint") return `${v}n`;
      if (v === null || typeof v !== "object") return v;
      while (path.length && path[path.length - 1].node !== this) path.pop();
      if (path.some((entry) => entry.original === v)) return "[Circular]";
      const node =
        v instanceof Map
          ? { __map__: [...v.entries()] }
          : v instanceof Set
            ? { __set__: [...v.values()] }
            : v;
      path.push({ node, original: v });
      return node;
    });
    return typeof result === "string" ? result : safeString(value);
  } catch {
    return safeString(value);
  }
};
