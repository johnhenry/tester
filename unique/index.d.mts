/**
 * Infinite generator of unique values of a given kind. `kind` selects the
 * value type; anything other than `"symbol"`, `"string"`, or `"bigint"`
 * (including the default) falls through to numbers. `prefix` is used by
 * `"string"` (`"<prefix>:0"`, `"<prefix>:1"`, ...) and `"symbol"`; numbers
 * and bigints count up from 0 and ignore it.
 *
 * Values are unique within one generator, not across generators: every
 * call starts counting again at 0, so two generators of the same kind and
 * prefix yield the same sequence. That includes `"symbol"`, which uses
 * `Symbol.for(`${prefix}:${i}`)` (the global symbol registry), so equal
 * keys give the identical symbol.
 */
export declare function unique(
  kind: "symbol",
  prefix?: string
): Generator<symbol, void, unknown>;
export declare function unique(
  kind: "string",
  prefix?: string
): Generator<string, void, unknown>;
export declare function unique(
  kind: "bigint",
  prefix?: string
): Generator<bigint, void, unknown>;
export declare function unique(
  kind?: "number",
  prefix?: string
): Generator<number, void, unknown>;

export default unique;
