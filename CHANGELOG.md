# Change log

This log documents significant changes for each release.  This project follows
[Semantic Versioning](http://semver.org/).

## [6.0.0] - 2026-11-16
### Added
- `replaceMatches()` accepts an optional `flags` argument (`i`, `m`), like
  `matches()`, e.g. `'Hi hi'.replaceMatches('HI', 'x', 'i')` returns `'x x'`.
### Changed
- Updated `@lhncbc/ucum-lhc` to `^8.0.1`, which improves `'%[slope]'`
  conversions (e.g. `45 'deg' ~ 100 '%[slope]'` is now `true`).
- Equality (`=`, `!=`) of single quantities with invalid or incommensurable
  units now returns empty (e.g. `1 'cm' = 1 's'`). Note: expressions relying
  on the previous `false`/`true` result (e.g. `(1 'cm' = 1 's').not()`) now
  receive empty.
- Memory used by UCUM unit caches is now bounded.
- `iif()` now follows the specification: it signals an error when its input or
  criterion has more than one item, and treats a single non-Boolean criterion as
  true. Use `select(iif(...))` to evaluate it per item.
- The `+`, `-`, `*`, and `/` operators accept only the operand types defined by
  the specification, and `sum()` and `avg()` accept only numbers and UCUM
  Quantities without a comparator. Strings are no longer converted to numbers,
  so `1 + '1.5'` and `('1' | '2').avg()` signal an error.
  `'a' + 'b'` and `1 year + @2020-01-01` still work.
- `round()` signals an error for a negative precision (previously,
  without `preciseMath`, `1.5.round(-1)` returned `0`).
- Error messages no longer include values or resource data: they report
  the number of items or the type name, e.g.
  `Cannot apply '+' to System.Integer and System.String`. For a FHIR
  Quantity that cannot be converted to a System.Quantity, the reason is
  added, e.g. `FHIR.Quantity (non-UCUM)`.
- `replaceMatches()` uses single-line mode, like `matches()`: `.` also
  matches newlines, so `'a\nb'.replaceMatches('a.b', 'x')` returns `'x'`.
- Flag errors from `matches()` and `matchesFull()` name the function, e.g.
  `matches() flags must only contain i and/or m`.
### Removed
- Support for Internet Explorer 11. The browser build (`browser-build/`)
  now targets ES2020 (Chrome/Edge 80+, Firefox 78+, Safari 14+) and is
  built with esbuild instead of Babel.
- The package no longer installs global polyfills for
  `String.prototype.startsWith()`, `endsWith()`, `includes()`,
  `Number.isInteger()`, `Object.assign()`, `btoa()`, and `atob()`; all
  supported environments (Node.js 20+, ES2020 browsers) provide them
  natively. Note: applications targeting older environments need to provide
  their own polyfills and transpile the package, which uses ES2022 syntax.
### Fixed
- Quantity equivalence (`~`, `!~`) follows the FHIRPath specification and
  always returns `true` or `false`: values are converted to the least granular
  unit and compared at the precision of the least precise operand, up to 8
  decimal places (e.g. `4 'g' ~ 4040 'mg'` is `true`, `1 'ug' ~ 0.4 'kg'` is
  `false`). The official R4 and R5 tests for `4 'g' ~ 4040 'mg'` are enabled.
- Decimal equivalence compares up to 8 decimal places, matching equality
  (e.g. `0.123456789 ~ 0.123456788` is `true`).
- Numbers (Integer, Long, Decimal) are treated as quantities with the unit
  `'1'` in equality, equivalence, comparison, and `comparable()` (e.g.
  `23 ~ 23 '1'` and `2L > 1 '1'` are `true`).
- Equality, equivalence, and comparison of quantities with different units,
  including special units such as `'Cel'` or `'B[W]'`, give the same result
  whichever operand comes first (e.g. `0 'km' < 0.001 'mm'` is `true`). Note:
  without `preciseMath`, converting to a much more granular unit can add
  floating-point error (e.g. `32.56 'L' = 32560000 'uL'` is `false`).
- Quantities with special units whose conversion is out of range in one
  direction (e.g. `1 'B[W]'` and `-1 'W'`) are compared using the other
  direction, and `comparable()` for them depends only on the units.
- Error messages for `in`, `+`, and `%factory.Identifier()` now name the
  correct operand, operator, and function signature.
- `%factory.decimal()` accepts only strings in the FHIR decimal format;
  values such as `'NaN'`, `' 1.5 '`, and `'007'` signal an error.
- Errors for date/time arithmetic with a number or an unsupported unit,
  e.g. `@2020-01-01 + 1` or `@2018 + 1 'a'`, now name the operand types
  instead of listing all supported units.
- Adding two Long values now keeps full precision without `preciseMath`,
  e.g. `9007199254740993L + 0L` returns `9007199254740993`.
- `round()` with a very large precision returns the input; previously it
  returned `NaN` for a precision above 308, or, with `preciseMath`,
  signaled an error above 10^9.
- `replaceMatches()` with an empty-string regex returns the input unchanged,
  e.g. `'abc'.replaceMatches('', 'x')` returns `'abc'`.

## [5.2.3] - 2026-10-27
### Fixed
- `skip()` now returns the input collection and `take()` returns an empty
  collection when the number of items is negative (previously, negative
  numbers were counted from the end of the collection).
- `substring()` with a negative `length` now returns an empty string when
  `start` is valid, instead of up to `-length` characters preceding `start`.

## [5.2.2] - 2026-10-19
### Fixed
- The demo page's node modules are now installed by the `build:demo` script,
  instead of the `preinstall` script. The published package no longer has
  a `preinstall` install script. The script did nothing for installs from npm,
  but caused supply-chain scanners to flag fhirpath and the packages that depend
  on it (see [#190](https://github.com/HL7/fhirpath.js/issues/190)).
  The `bin/install-demo.js` file was removed.

## [5.2.1] - 2026-09-24
### Added
- New test cases from the official FHIR test suite for R4 and R5: additional
  `split()` and `join()` tests, tests for primitive elements that have
  extensions but no value, and `htmlChecks()` tests (with the new
  `parameters-example-html` R5 test resource).
### Changed
- Unit tests now run by default only with `preciseMath` disabled; tests that
  need to be checked in both modes are explicitly marked with
  `preciseMath: [false, true]`. This reduces the number of executed tests.
- The converter of the official FHIR test suite now keeps the `mode`,
  `ordered` and `checkOrderedFunctions` test attributes in the generated YAML
  files, and logs a warning for any other unhandled attribute, so that
  test-specific conditions from the source XML are no longer silently lost.
  The R4 and R5 test case files were regenerated accordingly.

## [5.2.0] - 2026-08-25
### Added
- Support for the `htmlChecks()` function, which validates a single `xhtml`
  element (whose root element must be a `div`) or a single `string` (whose
  contents are checked as the content of a `div`) against the FHIR rules
  around HTML usage. The types derived from `string` (`code`, `id` and
  `markdown`) are checked as the content of a `div` as well. The result is an
  empty collection for any other kind of element or for a collection of
  elements.
  The narrative must be well-formed XHTML, so `<br>` and other unclosed
  elements, unquoted attribute values, attributes without a value, HTML
  entities such as `&nbsp;` and namespace-prefixed names such as `xml:lang` or
  `xmlns:xhtml` are rejected; an unprefixed `xmlns` declaration is accepted on
  any element, but only when it declares the XHTML namespace.
  `htmlchecks()` is accepted as an alias, because that is how the STU3
  `Narrative.div` invariants spell it.
  See [docs/html-checks.md](docs/html-checks.md) for the full rule list and
  for how the rules are interpreted.
### Fixed
- The `fhirpath` CLI no longer recursively prints the evaluation context of
  `FP_Type` values when `--no-resolveInternalTypes`/`-n` is used.
- The custom inspection functions used by the `fhirpath` CLI no longer restart
  the depth count when printing the contents of `FP_Type` and `ResourceNode`
  values, so nested values are no longer printed deeper than requested.
### Changed
- The `fhirpath` CLI now prints `--no-resolveInternalTypes`/`-n` output up to a
  nesting depth of 4; deeper values are displayed as `[Object]`.
### Removed
- Removed the unused static `TypeInfo.model` field.

## [5.1.1] - 2026-08-05
### Changed
- Documented how to use the standard `%resource` environment variable with the
  `evaluate()` method in `README.md`.
### Fixed
- `extension(url)` now finds matching extensions when it is invoked directly
  on a plain root object without `resourceType` or path metadata. Previously it
  returned an empty collection instead of behaving like the equivalent
  `.extension.where(url = string)` expression.

## [5.1.0] - 2026-07-29
### Added
- The `terminologyUrl` option for the `evaluate()` and `compile()` methods now
  accepts an array of terminology server URLs in addition to a single URL
  string. The TypeScript declaration also accepts readonly URL arrays and
  tuples. When multiple servers are provided,
  `validateVS`/`validateCS`/`translate` locate a server that holds the
  referenced ValueSet/CodeSystem/ConceptMap (searching the configured servers in
  turn) and send the operation there; if that operation fails, the next holding
  server is tried. `expand`/`lookup`/`subsumes` try the servers in order until
  one responds. The server that resolves a given
  artifact is preferred (tried first) for subsequent operations on that
  artifact, and the preference is remembered across evaluations (retained in a
  bounded LRU cache; least-recently-used entries are evicted). When no configured
  server holds the artifact, the operation yields an empty result. When the
  evaluation is aborted (via the `signal` option), the server fallback stops,
  and the operation rejects with an `AbortError` instead of dispatching requests
  to the remaining servers. Identical requests are shared across evaluations;
  cancelling one evaluation rejects only its consumer, and the underlying
  request is aborted only when all consumers have cancelled. The `fhirpath` CLI
  `--terminologyUrl`/`-t` option can be repeated to configure multiple servers.

### Changed
- `weight()`/`ordinal()`: when the score is looked up from a `CodeSystem` on a
  terminology server and that lookup does not yield a score - because the code
  system is absent from every configured server, or because a request fails
  (e.g. a network or server error) - the function now adds no score for that
  code instead of raising an error. This aligns with the multi-server fallback
  and the "absent artifact yields an empty result" behavior of the
  `%terminologies` functions. Previously a failing request rejected the result.
  Transient request failures are not stored in the weight cache, so later
  evaluations can retry.
- Rejected server requests are no longer retained in the shared
  `util.fetchWithCache()` request cache. Later `resolve()` and terminology
  operations can therefore retry transient failures; successful responses
  continue to be cached.
- Shared server requests that remain pending for one hour now reject
  with a `TimeoutError`, are removed from the request cache, and abort their
  underlying fetch when the runtime supports `AbortController`. Terminology
  operations can then try another configured server, and later evaluations can
  retry the timed-out request.
- `memberOf`/`validateVS` now return a promise under async evaluation even when
  no request can be built (for example, a coded value with neither a system nor
  a code). `memberOf` also normalizes a missing validation result to an empty
  collection. Previously such cases could return a synchronous or internal
  undefined result.
- The TypeScript type of the `httpHeaders` option was corrected from
  `Record<string, string>` to `Record<string, Record<string, string>>` in
  `src/fhirpath.d.ts` to match the documented and runtime shape (keys are FHIR
  server base URLs, values are objects mapping header names to header values).
  This is a type-declaration correction only - the runtime behavior is
  unchanged - but TypeScript consumers written against the previous (incorrect)
  single-level type may need to update to the nested shape.

### Fixed
- Versioned non-HTTP(S) canonical URLs (for example `urn:oid:1.2.3|2026`) are
  now split into separate `url` and `version` search parameters when resolving
  artifacts (via `resolve()` and the `%terminologies` server-location search).
  Previously only `http(s)://` canonicals were split, so the `|version` suffix
  was percent-encoded into the `url` value (e.g. `url=urn:oid:1.2.3%7C2026`),
  which prevented the artifact from being located.
- Versioned canonical URLs are also split into the operation-specific URL and
  version parameters for `expand`, `validateVS`, `validateCS`, `subsumes`, and
  `translate`, so the operation uses the same artifact version selected during
  server discovery. `subsumes` now sends the CodeSystem canonical in the
  standard `system` parameter instead of `url`.
- Per-server HTTP header matching: `httpHeaders` entries are now applied only to
  requests whose URL matches the entry's base URL at a path/query boundary, and
  when several configured base URLs match the most specific (longest) one wins.
  Previously the first configured header set could be applied to every request
  regardless of URL, which could leak one terminology server's credentials to
  another.
- `weight()`/`ordinal()` score-cache entries now include the supplied
  `httpHeaders`, preventing a score obtained with one authorization or tenant
  configuration from being reused by an evaluation with different headers.
- `%terminologies.subsumes` now derives each operand's parameter name
  (`codingA`/`codeA`, `codingB`/`codeB`) and `value[x]` field
  (`valueCoding`/`valueCode`) from that operand's own type. Previously a
  `Coding` combined with a bare `code` could send `codingB`/`valueCode` for the
  second operand, producing an invalid `$subsumes` request.
- `%terminologies.translate` now calls the `/ConceptMap/$translate` operation
  instead of `/CodeSystem/$translate`, the correct FHIR endpoint for the
  translate operation.
- Fixed a crash (`TypeError: Cannot read properties of undefined`) when an
  environment variable is bound to an array of resource-shaped objects
  (objects with `resourceType` but no path metadata); such items now use the
  current evaluation context, matching the scalar-value code path.

## [5.0.0] - 2026-07-13
### Added
- Added support for FHIRPath Instance Selector/Object Creation syntax for
  constructing FHIR instances, including nested objects, primitive values,
  collection-valued elements, asynchronous element expressions, and validation
  of element names against the active FHIR model.
- Added the CLI `--no-resolveInternalTypes`/`-n` option for inspecting internal
  `ResourceNode` and `FP_Type` results.
- Added `path2Repeating` to FHIR model contexts for repeatability-aware object
  construction.
- ES module entry points so `fhirpath` and its `fhir-context/*` models load
  with `import` (default and named exports) as well as `require`; a
  `package.json` `exports` map, `module` field, and `.d.mts` declarations
  route ES module and CommonJS consumers to the matching code and types.
  - Documented entry points (`fhirpath`, `fhirpath/fhir-context/<version>`,
    and `fhirpath/package.json`) are unchanged, and a wildcard fallback keeps
    other deep file-path imports working. Because the package now declares
    `exports`, those deep imports must include the file extension (e.g.
    `fhirpath/fhir-context/r4/index.js`); extensionless deep paths that
    previously resolved via Node's directory/extension lookup no longer do.
  - The `import` build is a pre-bundled, self-contained ES module
    (`esm/fhirpath.mjs`) that inlines the CommonJS dependencies (`antlr4`,
    `date-fns`, `decimal.js`, `@lhncbc/ucum-lhc`, and `@loxjs/url-join`), so
    esbuild-based bundlers (e.g. the Angular CLI) no longer emit
    "optimization bailout" warnings; the `require` entry point is unchanged.
  - `import` and `require` load separate copies of the library, so an
    application should not mix them for the same package — values from one
    are not `instanceof`-compatible with the other.
- Type declarations for the exported `util` helpers and the `ucumUtils`
  instance, so their named (and default-export) usages are typed for both ES
  module and CommonJS consumers.
- Explicit type exports for `Model`, `ResourceNode`, `Options`,
  `OptionVariants`, `Path`, and `UserInvocationTable`, so consumers can import
  and reference these types by name (e.g.
  `import type { OptionVariants } from 'fhirpath'`).

### Changed
- Raw internal `ResourceNode` output now represents absent `_data` as `null` and
  preserves metadata-only nodes when `resolveInternalTypes` is false; default
  resolved evaluation output is unchanged.
- `resolveInternalTypes()` now returns copied arrays and plain objects instead
  of mutating caller-provided containers. The top-level result array is compacted
  (nullish entries removed) to match default evaluation output, while arrays
  nested inside resolved objects keep their entries, preserving FHIR primitive
  value/"_"-metadata index alignment.
- `path2Repeating` is now part of model context metadata.

### Fixed
- Fixed resolved `Long`/`BigInt` values to be JSON-safe strings, avoiding
  `JSON.stringify()` failures after internal types are resolved.
- Fixed `resolveInternalTypes()` so metadata-only primitive `ResourceNode`
  entries resolve consistently with default evaluation output instead of
  producing `undefined` entries.
- Fixed base-path resolution in `compile()`/`evaluate()` so a `base` that is
  itself a FHIR type name (e.g. a root complex type such as `HumanName` or
  `Coding`) resolves to that type via the model's `availableTypes` instead of
  being left unresolved by `path2Type`.

## [4.11.0] - 2026-05-29
### Added
- Added `lowBoundary()` and `highBoundary()` for Decimal, Date, DateTime, and
  Time values.

### Fixed
- Fixed `abs()`, `ceiling()`, `floor()`, `round()` and `truncate()` functions to
  handle `FHIR.Quantity` correctly.
- Fixed date, dateTime, time, and instant validation to reject invalid
  calendar dates (e.g. `@2019-02-29`, `@2019-04-31`), out-of-range time
  components, and timezone offsets outside `-14:00`..`+14:00`. Leap seconds
  (`:60`) are now accepted per the FHIR spec and normalized to `:59` during
  comparison and calculation operations since JavaScript does not support leap
  seconds. Date/dateTime/time literals now throw on invalid values instead of
  silently producing a bad value.

## [4.10.1] - 2026-05-04
### Fixed
- Fixed UCUM conversion handling for special units (`Cel`, `[degF]`, `K`) to
  use direct conversion values from `ucum-lhc`, as the current implementation in
  `fhirpath.js` is unable to correctly process these special units.

## [4.10.0] - 2026-04-21
### Added
- Added `sort()` support with optional multi-key sort arguments and
  `asc`/`desc` direction controls, including async sort expressions.
- Added variadic `coalesce(...)` with short-circuit evaluation for both
  sync and async arguments.
- Added `pathname([short])` for returning element paths within the input
  resource.
- Added string functions `lastIndexOf()`, `matchesFull()`, `escape()`, and
  `unescape()`, and added optional flags support to `matches()`.
- Added date/time component helpers: `yearOf()`, `monthOf()`, `dayOf()`,
  `hourOf()`, `minuteOf()`, `secondOf()`, `millisecondOf()`,
  `timezoneOffsetOf()`, `dateOf()`, and `timeOf()`.

### Changed
- Updated parser grammar and generated parser artifacts for the latest
  FHIRPath syntax additions used by these features.
- Updated the unit test scripts to call Jest via a Windows-compatible path.

### Fixed
- Fixed a rare error that occurred during unit tests when the time value was
  missing milliseconds.

## [4.9.3] - 2026-03-31
### Changed
- Updated package repository metadata in `package.json` to an explicit git
  repository object.
- `npm run compare-performance` can now use a local git ref as the baseline,
  keeps benchmark labels explicit about previous/current results, and includes a
  dedicated FHIR quantity context benchmark.
### Fixed
- String normalization, when determining equivalence, now treats different
  Unicode whitespace characters and ordinary spaces as identical and does not
  collapse consecutive spaces.
- Unicode escape parsing in literals now accepts full hex digits for `\uXXXX`
  (for example, `\u00e9` and `\u00E9`) in both single-quoted strings and
  backtick-delimited identifiers.
- FHIR `Quantity` duration values sourced from resources now preserve their
  original UCUM code in string output and quantity math while treated as
  corresponding calendar durations in date/time arithmetic.
- `toQuantity()` now can convert FHIR-origin duration quantities between their
  original UCUM code and mapped calendar unit.

## [4.9.2] - 2026-03-23
### Changed
- Reworked the benchmark comparison workflow (`npm run compare-performance`) to
  use Tinybench with CodSpeed plugin integration instead of Benny.
- Benchmark output now generates a single consolidated HTML report at
  `test/benchmark/results/compare-performance-report.html` with per-case
  previous/current visual comparisons.
- Added speedup trend classification based on confidence interval overlap and
  colorized trend display in both console output and HTML report.
- Updated benchmark runtime defaults and Node invocation flags for more
  consistent benchmark runs.
- Updated Node.js engine requirement to `>=20.0.0` to match current dependency
  constraints.

### Fixed
- `evaluate()` with `{ resolveInternalTypes: false }` now preserves `ResourceNode`
  instances in results, keeping internal type metadata for downstream use.
- `ResourceNode.toJSON()` behavior was adjusted for compatibility when
  `ResourceNode` objects are retained in output.
- `resolveInternalTypes()` now resolves `FP_Type` values using `toJSON()`
  instead of `toString()`, preserving JSON-native result types (for example,
  numberic results now resolve to numbers rather than strings).

## [4.9.1] - 2026-03-11
### Fixed
- Delimited identifiers can now have string escapes.

## [4.9.0] - 2026-02-19
### Added
- **Precise decimal arithmetic mode** (`preciseMath` option): A new mathematical
  calculation mode that currently uses the decimal.js library internally to
  avoid binary floating-point rounding errors (e.g., `0.1 + 0.2` now equals `0.3`
  exactly). Enabled by passing `{ preciseMath: true }` to evaluate() or
  compile().
- **FP_Decimal class** exported from fhirpath.js: Floating-point numbers and
  integers are now stored internally as this class instances.
- **`keepDecimalTypes` option**: When true, `FP_Decimal` values are preserved
  as-is in `evaluate()` results instead of being converted to JavaScript numbers,
  allowing downstream code to retain full decimal precision.
- **`FP_Decimal.getDecimal(value)` static method**: Allows precise decimal
  objects to be constructed from a number or numeric string, enabling lossless
  JSON parsing workflows (e.g., via lossless-json) when passing high-precision
  values in FHIR resource data.
- **`--mathMode` / `-o` CLI option**: The `fhirpath` CLI now accepts
  `--mathMode precise` or `--mathMode native` to select the math
  mode from the command line.
- The function `ceiling()`, `floor()`, `round()`, and `truncate()` now work with
  `Quantity`.
- **Improved `Long`(BigInt) interoperability in arithmetic operations** by
  treating it as a decimal number through implicit conversion. However, if
  the result of an operation can be represented as an integer, it will be of
  the `Long`(BigInt) type for improved precision.
### Fixed
- Multiplication/division involving calendar units (apart from the special UCUM
  '1' unit) now returns an empty value.
- An issue where equivalence was determined incorrectly if one of the operands
  was an empty collection.

## [4.8.5] - 2026-01-28
### Fixed
- Fixed toDate(), toDateTime(), and toTime() conversion functions to support
  conversion from their corresponding FHIRPath type instances in addition to
  strings:
  - toDate() now accepts Date instances (returns as-is) and DateTime
    instances (extracts date portion)
  - toDateTime() now accepts DateTime instances (returns as-is) and Date
    instances (converts to DateTime)
  - toTime() now accepts Time instances (returns as-is)

## [4.8.4] - 2026-01-27
### Fixed
- Root type name support in expression prefixes: now expressions like
  `Resource.id` or `DomainResource.text` work as expected. We can also evaluate
  an expression started with type name for a part of the resource, for example,
  `Coding.code` for values of type `Coding`.

## [4.8.3] - 2026-01-13
### Changes
- Applied changes in the specification regarding Quantity comparisons.
  The new wording is "Calendar durations and definite quantity durations above
  days (and weeks) are considered un-comparable".
### Fixed
- An issue where the `unit` parameter of `toQuantity([unit : String]) : Quantity`
  was processed incorrectly.
- An issue that prevented the use of calculated calendar duration in date-time
  arithmetic. For example, the expressions `@2020-01-01 + (1 day + 1 day)` and
  `1 day + 1 day + 1 day` now work as expected.

## [4.8.2] - 2025-11-24
### Fixed
- the ~(equivalence) operator for quantities (now the comparison is performed
  after converting the values to the most granular unit).

## [4.8.1] - 2025-11-23
### Fixed
- an issue where the resolve() function does not resolve URL in FHIR.string.

## [4.8.0] - 2025-11-18
### Added
- function `comparable(quantity) : boolean`.
### Fixed
- implicit conversion from Integer/Decimal to Quantity for comparison
  operators.

## [4.7.0] - 2025-11-17
### Added
- the ability to add a debug tracing hook, as well as some improvements to the
  fhirpath parser for reading location information.

## [4.6.1] - 2025-10-03
### Fixed
- an issue where the `div` operator used `Math.floor` instead of `Math.trunc`.

## [4.6.0] - 2025-08-21
### Added
- the ability to pass HTTP headers in requests to FHIR servers, which can be
  used for authorization obtained via a third-party library (see fhirclient
  example in docs/auth.md).

## [4.5.1] - 2025-07-09
### Added
- tests for the R5 model.
### Changed
- Updated the "%terminologies.validateVS()" method and "memberOf()" function to
  use GET for CodeableConcept with a single Coding when using a ValueSet
  reference instead of an actual ValueSet.
### Fixed
- updated tests for the R4 model.

## [4.5.0] - 2025-07-01
### Added
- additional function `resolve()`.
### Fixed
- added descriptions for nested nodes that were missing in the DSTU2 model.

## [4.4.1] - 2025-06-18
### Fixed
- Issues with the `children()` and `descendants()` functions, which returned
  incorrect results:
  - `resourceType` is a virtual property and should not be in the results,
  - the object that contains `id` and `extension` on primitive elements should
    not be in the results,
  - children of primitives are not returned (when directly queries e.g.
    birthDate.children()).
- Internal tracking of the full property name of a node in a resource.
  (Fixed `fullPropertyName()` method of the `ResourceNode` class.)

## [4.4.0] - 2025-06-04
### Added
- Button to copy a shareable link to the current expression and its parameters
  in the demo app.

## [4.3.0] - 2025-05-16
### Added
- Internal tracking of the full property name of a node in a resource.
  (Added `fullPropertyName()` method to the `ResourceNode` class.)
### Fixed
- Issue in interpretation of the path in the resource when a partial resource
  is used as the context, which resulted in incorrect type recognition.

## [4.2.1] - 2025-05-07
### Fixed
- The ofType() function now uses automatic conversion when comparing types.
  See https://hl7.org/fhir/fhirpath.html#types.
- System.Quantity was treated as a primitive type by mistake.

## [4.2.0] - 2025-04-30
### Added
- Support for the `LONGNUMBER` literal and the corresponding FHIR `integer64`
  data type. (This does not work in IE11, since IE11 doesn't support BigInt.)

## [4.1.1] - 2025-04-18
### Fixed
- Updated the list of supported Terminology Service API functions in README.md.

## [4.1.0] - 2025-04-08
### Added
- Implemented the Terminology Service API (%terminologies).

## [4.0.0] - 2025-03-26
### Changed
- Updated FHIRPath grammar:
  - updated operator precedence, so that `is` and `as` have higher precedence
    than `|`, `<=`, `<`, `>`, and `>=`.
  - date literals produce values of type `System.Date` instead of
    `System.DateTime`.
  - time literals can no longer have a zone offset.

## [3.18.0] - 2025-03-21
### Added
- The `signal` option to the `evaluate()` function and the function that is the
  result of executing the `compile()` function to allow the user to cancel the
  evaluation of an asynchronous expression.
### Changed
- The demo application now allows you to select a model, terminology server,
  environment variables and can evaluate asynchronous expressions.
### Fixed
- The `weight()`/`ordinal()` function can now search for item weight in value
  set and code system.
- Removed creation of global `TypeInfo.model` value to allow asynchronous
  evaluations using different models.

## [3.17.3] - 2025-03-13
### Fixed
- an issue where the "not implemented" exception was not raised when it should
  have been raised.

## [3.17.2] - 2025-02-25
### Changed
- Adjusted equality operation to take into account "id" and "extension"
  properties for primitive types.

## [3.17.1] - 2025-02-12
### Fixed
- exception in `toString()` for node of type `date`, `dateTime`, `instant` or
  `time` without value but with extension and/or id.

## [3.17.0] - 2025-02-03
### Added
- getValue() function.

## [3.16.4] - 2025-01-24
### Fixed
- Bug where single-quoted variable names were not supported.

## [3.16.3] - 2025-01-21
### Fixed
- Bug with async boolean expressions (when an operator takes an async value as
  a singleton parameter).

## [3.16.2] - 2025-01-16
### Fixed
- Bug with toString when userInvocationTable passed.

## [3.16.1] - 2025-01-09
### Fixed
- Read environment variables only when they are used in an expression, avoiding
  unnecessary getter calls when working with libraries like Jotai.

## [3.16.0] - 2024-10-10
### Added
- Support for type factory API (%factory).

## [3.15.2] - 2024-08-30
### Fixed
- Removed the need to run `(cd demo && npm ci)`.
- Excluded unnecessary files from the npm package.

## [3.15.1] - 2024-08-06
### Fixed
- Return data type for `evaluate` and `compile` in TypeScript type declarations.
  The return data type now depends on the `async` option.

## [3.15.0] - 2024-08-05
### Added
- option `async`, which allows us to get the result of an expression evaluation
  asynchronously.
- Support for asynchronous functions: if any function in an expression returns
  a Promise and option `async=true`, then the result of evaluating
  the expression is a Promise.
- async function `memberOf`.

## [3.14.1] - 2024-07-02
### Fixed
- impossibility to use attribute name that starts with a capital letter.

## [3.14.0] - 2024-07-02
### Added
- supplementary function `weight()` with alternative name `ordinal()`.

## [3.13.4] - 2024-06-13
### Fixed
- a bug that could cause the context input parameter containing environment
  variables to change.

## [3.13.3] - 2024-05-24
### Changed
- Added separate TypeScript type definition files for the main file and each
  supported model.

## [3.13.2] - 2024-05-15
### Fixed
- an issue with evaluating an expression for a resource passed through an
  environment variable.
- an issue with "statusShift" during performance tests.

## [3.13.1] - 2024-04-25
### Fixed
- Added flag 'u' for regular expressions in the specification's `matches` and
  `replaceMatches` functions to support the use of unicode character class
  escapes.

## [3.13.0] - 2024-04-10
### Added
- Function `defineVariable(name: String [, expr: expression])`.

## [3.12.0] - 2024-04-10
### Changed
- Updated Cypress to version 13.

## [3.11.0] - 2024-03-29
### Added
- Storing the FHIR data type along with the path in internal ResourceNode
  objects to improve the accuracy of determining a resource node data type.
- Missing entries to mapping paths to data types.

## [3.10.5] - 2024-03-25
### Fixed
- Handling of empty values that came from nulls.

## [3.10.4] - 2024-03-13
### Fixed
- hasValue() function previously only checked the data type of an input
  single-element collection, but not the existence of a value.

## [3.10.3] - 2024-03-12
### Fixed
- Functions `as(<type specifier>)`, `is(<type specifier>)`,
  `ofType(<type specifier>)` and operators `as <type specifier>`,
  `is <type specifier>` now throw an exception if `<type specifier>` is invalid.
- Resource object properties that are not defined in the model now have System.*
  data types.
- All tests in `fhir-r4.yaml` are executed using the `R4` model.

## [3.10.2] - 2024-03-12
### Fixed
- children() and descendants() were returning resource nodes with the incorrect
  data types.

## [3.10.1] - 2024-01-29
### Changed
- Improved performance comparison task: added command line options and enabled
  Ctrl+C for stopping the tests.

## [3.10.0] - 2024-01-23
### Added
- Support for comparison and math operations with Quantity values.
  It also became possible to use Quantity values with `aggregate()`, `min()`,
  `max()`, `sum()`, `avg()`, and `abs()`.
- Unary `-` for a Quantity value.

## [3.9.1] - 2024-01-22
### Fixed
- Fixed exception in the "hashObject" internal function when an object has
  a property with the "null" value. This may affect functions that compare
  objects:
  intersect(), subsetOf(), repeat(), union(), distinct(), isDistinct().
- Null values are excluded from the expression evaluation result.
- Fixed an issue when evaluating an expression for a resource object with missed
  values at the end of the array in a property.
- Fixed an issue when evaluating an expression for a resource object when there
  are no values at all for a property, but there is a list of associated data
  (ids/extensions).

## [3.9.0] - 2023-11-09
### Added
- support for user-defined functions.

## [3.8.1] - 2023-10-11
### Fixed
- Use `deepEqual` instead of `hashObject` to optimize the comparison of items of
  small collections in these functions: intersect(), union(), exclude(),
  subsetOf(), distinct().

## [3.8.0] - 2023-10-03
### Added
- support FHIR.instant in expressions.

## [3.7.1] - 2023-09-27
### Fixed
- crash in `exists()` when running in strict mode.

## [3.7.0] - 2023-09-12
### Added
- exclude() function.

## [3.6.1] - 2023-08-17
### Fixed
- trace() affected the context of the following subexpressions.

## [3.6.0] - 2023-07-11
### Added
- hasValue() function.

## [3.5.0] - 2023-05-04
### Added
- Add `split` and `join` functions
- Add `encode` and `decode` functions
- Added a callback (traceFn) to the options object for the `trace` function
### Fixed
- Update the typescript definition to mark context and model as optional
- Correct the `trace` function's name parameter is required

## [3.4.0] - 2023-04-26
### Added
- support for FHIR R5 publication.

## [3.3.2] - 2023-03-29
### Fixed
- toQuantity() now works with subclasses of Quantity.

## [3.3.1] - 2022-11-22
### Fixed
- Aggregate init parameter can be any type, not just an integer.

## [3.3.0] - 2022-11-21
### Added
- An API method `types` which returns the type of each element in FHIRPath result
  array which was obtained from `evaluate()` with option `resolveInternalTypes=false`.
### Fixed
- The hidden (non-enumerable) property `__path__` has been moved from the entire
  array of result values to each element of the array, because the result array
  may contain items of different types.
- The type of `today()` was defined as `System.DateTime`. Now it is defined as
  `System.Date`.

## [3.2.0] - 2022-10-28
### Added
- Functions: toDate(), convertsToDate().
### Fixed
- Date/Time arithmetic to make this expression work:
  `Patient.birthDate + 1 day`
- Removed implicit string to date/time conversion during comparison.

## [3.1.0] - 2022-09-14
### Added
- function "as(type)".
- operator "as".
- Support for data type hierarchy from FHIR specification for:
  - functions "is(type)", "as(type)", and "ofType(type)",
  - operators "is" and "as".

## [3.0.0] - 2022-08-25
### Added
- Option `resolveInternalTypes` to control whether any instances of internal data
  types (e.g. FP_DateTime, FP_Time, FP_Quantity) in a result of FHIRPath
  expression should be converted to standard JavaScript types.
- Method `resolveInternalTypes` which converts any instances of internal data
  types (e.g. FP_DateTime, FP_Time, FP_Quantity) in a result of FHIRPath
  expression evaluation to standard JavaScript types.
### Changed
- By default, any instances of internal data types (e.g. FP_DateTime, FP_Time,
  FP_Quantity) in a result of FHIRPath expression are converted to strings.

## [2.14.7] - 2022-08-15
### Fixed
- Fixed directly (without member invocation) accessing the value of a variable in the context if this value was fetched
  from a resource using fhirpath.js.

## [2.14.6] - 2022-06-29
### Fixed
- FHIR Quantities are now only converted to System Quantities when necessary, so
  that FHIR Quantities can be returned from an expression, and so that the
  fields from a FHIR Quantity can be accessed.

## [2.14.5] - 2022-06-07
### Added
- Version number to fhirpath.js demo page.
### Fixed
- "extension()" for primitive types did not work properly without a value.

## [2.14.4] - 2022-05-23
### Added
- Suite of performance tests.

## [2.14.3] - 2022-05-02
### Changed
- Updated to NodeJS 16.
- Updated the antlr4 dependency to 4.9.3.

## [2.14.2] - 2022-04-12
### Fixed
- Corrected scope of function parameter of `collection` type for `union`,
  `subsetOf`, `supersetOf`, `combine`, and `intersect`.
  For example,`Patient.name.select(use.union(given))` should be the same as
  `Patient.name.select(use|given)`.

## [2.14.1] - 2022-03-31
### Added
- Added a "version" field with the release version to the object exported by fhirpath.js.
### Fixed
- Previously, the `repeat` function changed the contents of the `%someVar` value
  when used in a `%someVar.repeat(...)` expression.
- Previously, `a.repeat('b')` went into an infinite loop.
- The `repeat` function should no longer return duplicates.
- Optimized functions: `distinct`, `union`, `subsetOf`, `intersect`, and `repeat`
  by changing complexity of the algorithm from O(n**2) to O(n).

## [2.14.0] - 2022-03-02
### Added
- Function to get the intersection of two collections: intersect().
### Fixed
- The `distinct`, `union`, `subsetOf`, and `intersect` functions now use
  the "6.1.1. = (Equals)" function to compare collection items instead of using
  a map with JSON keys, which can affect their performance because the
  complexity of the algorithm has changed from O(n) to O(n**2).

## [2.13.0] - 2022-02-28
### Added
- Current time function: timeOfDay().

## [2.12.0] - 2022-01-06
### Added
- FHIRPath extension functions: sum(), min(), max(), and avg().
### Fixed
- Division by 0 for `/`, `div`, and `mod` operators.

## [2.11.0] - 2021-12-29
### Added
- Storing the path for the data extracted from the resource in a hidden
  (non-enumerable) property `__path__`. This allows the FHIR model to be
  applied to data extracted from the resource and used as a context variable.
  For example, you can use `%thisItem.answerOption.value.where(code='LA19952-3')`
  instead of `%thisItem.answerOption.valueCoding.where(code='LA19952-3')`

## [2.10.2] - 2021-12-02
### Fixed
- Date/Time arithmetic: "@2016 + 365 days" should equal "@2017".

## [2.10.1] - 2021-10-25
### Fixed
- toDecimal() function should return an empty collection for non-convertible string
- convertsToDecimal() function should return false for non-convertible string

## [2.10.0] - 2021-10-19
### Added
- Some type definitions for TypeScript users.

## [2.9.1] - 2021-06-02
### Fixed
- Function matches() didn't use "single line" mode ("." should match newlines)

## [2.9.0] - 2021-05-13
### Added
- Additional function: extension()
- Support for "id" and "extension" properties for primitive types.

## [2.8.0] - 2021-04-26
### Added
- String manipulation functions: upper(), lower(), toChars().
### Fixed
- String manipulation functions did not properly return an empty
  collection when the input collection is empty.

## [2.7.4] - 2021-03-12
### Fixed
- Evaluation of singleton collections.
- Removed ignoring the unknown part of the expression.

## [2.7.3] - 2021-02-02
### Fixed
- $this wasn't set correctly if it is not used in an operator expression
- It was unable to use $index in expressions for functions: all, where, select.

## [2.7.2] - 2021-01-05
### Fixed
- Prevented the antlr4 dependency from moving beyond 4.8, because 4.9 has
  breaking changes. Also, per https://github.com/antlr/antlr4/issues/2970,
  it seems that antlr 4.9 requires Node.js 14, so we do not plan to update
  the antlr dependency while Node.js 10 and 12 are still being maintained.

## [2.7.1] - 2020-10-29
### Fixed
- Now, attempting to access an undefined environment variable will result
  in an error

## [2.7.0] - 2020-10-21
### Added
- Evaluating expression for a part of a resource

## [2.6.2] - 2020-10-09
### Fixed
- Comparison of dates indicated with different level of precision

## [2.6.1] - 2020-09-22
### Fixed
- Module not found errors with TypeScript when importing json files
  inside module declaration (in an Angular project)

## [2.6.0] - 2020-09-01
### Added
Limited support for types (see README.md for details):
- Function is(type) and operator "is"
- Function ofType(type)

## [2.5.0] - 2020-08-26
### Added
- Function union(other: collection)

## [2.4.0] - 2020-08-05
### Added
- Support for DSTU2 model

## [2.3.0] - 2020-06-17
### Added
- Functions: toBoolean(), convertsToBoolean(), convertsToInteger(), convertsToDecimal(), convertsToString(),
  convertsToDateTime(), convertsToTime(), convertsToQuantity()
### Fixed
- toInteger() function should return an empty collection for non-convertible string
- toQuantity() function should work with the entire input string, not part of it (RegExp expression surrounded with ^...$)
- toQuantity() function should support boolean values
- toQuantity() function should not accept a string where UCUM unit code is not surrounded with single quotes
- The third parameter of iif function should be optional

## [2.2.2] - 2020-06-05
### Fixed
- Updated FHIRPath test cases

## [2.2.1] - 2020-06-03
### Fixed
- Issue with substring function without a second parameter

## [2.2.0] - 2020-05-26
### Added
- Function aggregate(aggregator, init)

## [2.1.5] - 2020-05-12
### Fixed
- Fixed issue with comparing dates (without time) in various time zones
- Added execution of tests for various time zones

## [2.1.4] - 2020-05-04
### Fixed
- Using "Number.parseFloat" replaced with "parseFloat" for IE11

## [2.1.3] - 2020-04-28
### Changed
- Removed the need to exclude package "fs" when building

## [2.1.2] - 2020-04-27
### Changed
- ucum-lhc package updated to 4.1.3
- added polyfills required to run in IE

## [2.1.1] - 2020-04-08
### Changed
- Browser build fixed to work in IE 11
- Non-browser build removed

## [2.1.0] - 2020-03-26
### Added
- Function toQuantity(unit)
- Operators =(equality) and ~(equivalence) for Quantity
- Implicit conversion from FHIR Quantity to FHIRPath System.Quantity

## [2.0.0] - 2020-03-11
### Changed
- FHIRPath grammar updated to version 2.0.0 (N1)

## [1.0.2] - 2020-03-11
### Changed
- ucum-lhc package updated to 4.1.1, which saves about 200k (uncompressed).

## [1.0.1] - 2020-01-17
### Fixed
- Issues with the new choice type support raised in
  https://github.com/HL7/fhirpath.js/pull/34.

## [1.0.0] - 2019-12-19
### Added
- Support for FHIR "choice types" (e.g. Observation.value).  The support is
  currently limited to being able to specify paths like Observation.value (when
  the resource might actually contain Observation.valueString).
### Changed
- Remove the deprecated "context" parameter from the "compile" function.  The
  context should be passed into the function that "compile" returns.  This
  breaking change is the reason for the major version number increment.

## [0.17.5] - 2019-11-18
### Fixed
- Although one could add a Quantity to a date, subtracting the quantity resulted
  in an error.
- Fixed functions toDateTime() and toTime(), for the minified versions of the
  code.

## [0.17.4] - 2019-10-22
### Fixed
- Fixed the compile API, so that the returned function now takes the "context"
  hash of environment variables as a second argument (after the resource data).
  Previously this context hash was passed into the compile function, not the
  returned function, which meant that the parsed expression could only be reused
  if the context variable hash was the same object.

## [0.17.3] - 2019-09-30
### Fixed
- Removed Linux-specific commands from the build process.

## [0.17.2] - 2019-09-30
### Fixed
- Updated packages for the demo to get patches for vulnerabilities.

## [0.17.1] - 2019-08-22
### Fixed
- Set the charset of the test pages to UTF-8, because fhirpath.min.js is UTF-8,
  and added a note to the README about the need to set the character encoding.

## [0.17.0] - 2019-07-24
### Added
- Support for adding time-based Quantities to DateTimes and Times.
  These changes included adding the ucum-lhc unit-conversion library, which has
  a large data file, but the data file compresses down to about 1/10th of its
  expanded size, so users are encouraged to gzip their JavaScript builds.
- The ucum-lhc instance is exported for convenience, as ucumUtils.  See
  https://lhncbc.github.io/ucum-lhc/ for instructions if you want to use it.

## [0.16.2] - 2019-08-01
### Fixed
- IE 10 compatibility issues were fixed (by "bpacJoseph")

## [0.16.1] - 2019-06-11
### Fixed
- Updated packages for the demo to get patches for vulnerabilities.

## [0.16.0] - 2019-05-30
### Added
- Quantity types can now be parsed, though arithmetic is not yet supported.

## [0.15.0] - 2019-05-23
### Added
- Support for unary - and +.

## [0.14.0] - 2019-05-28
### Added
- Math functions defined in paragraphs 5.7.1 - 5.7.4 and 5.7.7 - 5.7.10 of the FHIRPath specification.

## [0.13.0] - 2019-05-21
### Added
- Functions ln() and log() in 5.7 (Math) of the FHIRPath specification.

## [0.12.2] - 2019-05-15
### Fixed
- Corrected output in the demo website for results containing dates and times.
- Cleaned up the error message output for parsing errors.

## [0.12.1] - 2019-05-13
### Fixed
- Updated links to the repository to point to the new location.

## [0.12.0] - 2019-04-26
### Added
- Added support for string escape sequences (which was also needed for regex
  escapes).

## [0.11.0] - 2019-03-08
### Added
- Support for DateTime and Time literals, along with equality, equivalence,
  and comparison operators.
### Changed
- If a string is compared against a DateTime or Time, a check will be made to
  see whether the string is convertible to a DateTime or Time, and if that is
  possible the comparison will be made based on the result of that conversion.

## [0.10.3] - 2019-03-07
### Fixed
- bin/fhirpath now works after npm install.

## [0.10.2] - 2019-02-26
### Fixed
- Corrected the behavior of xor with an empty set.

## [0.10.1] - 2019-01-04
### Fixed
- Variables referenced in expressions are now only wrapped in arrays if they
  are not already in an array.

## [0.10.0] - 2018-11-15
### Added
- bin/fhirpath can now take a resource as a JSON string instead of a filename
  for the resource.

## [0.9.2] - 2018-11-13
### Fixed
- Removed the postinstall script from package.json.  It was added for
  development, but is also run when this package is installed by another, and
  was causing the installation to error out.

## [0.9.1] - 2018-11-09
### Fixed
- The browser-ready build file (available on the "releases" tab of the GitHub
  repository) now exposes a "fhirpath" global variable, whereas previously it
  was trying to put that on a LForms object.

## [0.9.0] - 2018-10-27
### Added
- Support for environment variables

## [0.8.2] - 2018-10-24
### Fixed
- Issues with decimals and the ~ operator.

## [0.8.1] - 2018-10-10
### Fixed
- Floating point arithemetic errors are now corrected prior to comparison.

## [0.8.0] - 2018-09-21
### Added
- Support for "contains" and "in" operators
- Support for parentheses and null literals

## [0.7.0] - 2018-09-19
### Added
- An option to the demo app for working with JSON rather than YAML.

## [0.6.0] - 2018-09-07
### Added
- logical operations
- tree navigation
- string functions
- part of ofType (explicit one)

## [0.5.1] - 2018-09-07
### Fixed
- Corrected the (outdated) main file entry in package.json.

## [0.5.0] - 2018-09-07
### Added
- combine()
### Fixed
- union operator ("|")

## [0.4.3] - 2018-09-05
### Fixed
- A problem with subsetOf (and supersetOf) that prevented objects with keys
  added in different orders from being considered the same.

## [0.4.1] - 2018-08-29
### Added
- Tests for functions in 5.2 (except ofType), which is not yet implemented.

## [0.4.0] - 2018-08-27
### Added
- Remaining functions in 5.1 (Existence) of the FHIRPath specification.

## [0.3.0] - 2018-08-24
### Added
- Support for $this
- all/any True/False.
- Support for !~ and  =~

## [0.2.3] - 2018-08-13
### Changed
- Reorgnanized math functions into a separate file.

## [0.2.2] - 2018-08-10
### Changed
- Revised internal routines so everything is handled as a collection.

## [0.2.1] - 2018-08-07
### Fixed
- An unexpected (math) operator error that happened when the code was
  minimized.

## [0.2.0] - 2018-08-07
### Added
- Handles all math operations defined in 6.6 of the FHIRPath specification.
- take, last, tail
- iif
### Fixed
- skip

## [0.1.1] - 2018-08-02
### Added
- GitHub repository to package.json.

## [0.1.0] - 2018-08-01
### Added
- Added beginning of a FHIRPath engine.  There is name a script bin/fhirpath
  which will take a FHIRPath expression and a filename containing a JSON FHIR
  resource, and prints the result of the expression (for many basic
  expressions).  Without the filename, it prints the parsed expression tree,
  which is what bin/parseAndDisplay.js used to do, so that has been removed.

## [0.0.1] - 2018-07-23
### Added
- There is a now a parser and a small script (bin/parseAndDisplay.js) which
  prints out the parse tree of a FHIRPath expression.
