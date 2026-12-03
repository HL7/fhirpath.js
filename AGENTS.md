# AGENTS.md

## Project map (read this first)

- This project implements the FHIRPath language in JavaScript and supports
  DSTU2, STU3, R4, and R5 model contexts.
- Entry point is `src/fhirpath.js`: public API is `parse`, `compile`,
  `evaluate`, `resolveInternalTypes`, `types`.
- `src/fhirpath.js` also exports `version`, `FP_Decimal`, `ucumUtils`, and
  `util` (used by external callers and custom function implementations).
- ESM entry is `src/fhirpath.mjs`, a thin wrapper that re-exports the CommonJS
  API as default + named exports. `npm run build:esm` bundles it with esbuild
  (`scripts/build-esm.mjs`) into `esm/fhirpath.mjs`, which the `import`
  condition of `package.json` `exports` points to. Model entry points have
  matching wrappers: `fhir-context/*/index.mjs` + `index.d.mts`.
- Evaluation flow is `parse()` -> AST -> `_compile()` -> `applyParsedPath()` ->
  `engine.doEval()`; see `src/fhirpath.js` and `src/parser/index.js`.
- Core behavior is table-driven: `engine.invocationTable` in `src/fhirpath.js`
  maps function/operator names to handlers and arity checks.
- Most function families live in separate modules (e.g. `src/aggregate.js`,
  `src/filtering.js`, `src/math.js`) and export an `engine` object.
- FHIR version-specific typing/model metadata is in
  `fhir-context/{dstu2,stu3,r4,r5}` and is required for choice-type/type
  resolution.
- CLI entry is `bin/fhirpath`; behavior is covered by
  `test/bin_fhirpath.test.js`.

## Architecture patterns that matter

- Internal values are wrapped as `ResourceNode` / `FP_Type`; final conversion
  happens in `prepareEvalResult()` (`src/fhirpath.js`).
- `evaluate()` mutates input resources by attaching hidden `__path__` metadata (
  documented in `README.md`); do not assume input objects stay pristine.
- Base-path evaluation for partial resources uses `{base, expression}` and model
  normalization via `model.pathsDefinedElsewhere`/`model.path2Type` in
  `_compile()`.
- Async operations (`resolve`, `memberOf`, `%terminologies.*`) require
  `options.async`; guards are enforced via `util.checkAllowAsync` (see
  `src/additional.js`, `src/terminologies.js`).
- For mixed sync/async flows, `util.checkAllowAsync` belongs in the function
  that creates an async promise; do not add it to pure Promise combiners such
  as `sort` using `Promise.all(...)`.
- `evaluate()`/`compile()` accept `options.debugger` for step-level tracing;
  the callback receives `(ctx, parentData, result, node)` after each eval step
  (see `engine.doEvalSync()` in `src/fhirpath.js`).
- With `resolveInternalTypes: false`, `prepareEvalResult()` keeps
  `ResourceNode` wrappers in output (instead of flattening to plain values), so
  downstream evaluations can retain type/path metadata.
- `%factory.*` is implemented as a class with its own invocation table in
  `src/factory.js` and injected as `%factory` in eval context.

## Testing workflow (project-specific)

- Spec-style unit tests are YAML-driven: `test/fhirpath.test.js` loads
  `test/cases/*.yaml` and generates Jest tests dynamically.
- `test/cases/fhir-r4.yaml` and `test/cases/fhir-r5.yaml` are generated from
  `converter/dataset`; refresh them with `node converter/bin/index.js -s` (skip
  download, use local dataset files).
- Additional Jest suites in `test/*.test.js` cover APIs and behaviors outside
  YAML cases (e.g. `test/async-functions.test.js`,
  `test/user-invocation-table.test.js`, `test/bin_fhirpath.test.js`).
- YAML tests run only with `preciseMath: false` by default; set
  `preciseMath: [false, true]` (or `true`) on cases that must also be checked
  with precise decimal math.
- `npm run test:unit` runs Jest three times across time zones (`default`,
  `America/New_York`, `Europe/Paris`) to catch datetime regressions.
- Test helpers in `test/test_utils.js` auto-load models (`r5`, `r4`, `stu3`,
  `dstu2`) and deep-clone input resources to avoid cross-test pollution.
- Add new spec-style cases in `test/cases/*.yaml`; use keys like `model`,
  `inputfile`, `variables`, `context`, `error`, `result`. `error` is either
  `true` or the exact expected error message string.
- Type declaration checks use `npm run test:tsd` with tests in
  `test/typescript/fhirpath.test-d.ts`.
- Packaging/ESM checks: `npm run test:types-resolution`
  (`test/typescript/resolution/`, CJS + ESM type resolution via `nodenext`),
  `npm run test:types-decl` (`test/typescript/decl/`, compiles `.d.mts` with
  `skipLibCheck: false`), `npm run test:attw` (`attw --pack .`), and
  `npm run test:esm` (`test/esm/smoke.mjs`, imports `fhirpath` and each
  `fhirpath/fhir-context/*` by package name; `pretest:esm` rebuilds `esm/`).
- Browser bundle check: `npm run build` runs
  `es-check es2020 --checkFeatures` on `browser-build/*.min.js` after
  webpack and before zipping (a heuristic backstop; see the ES2020 notes
  under "Conventions to preserve when editing").
- End-to-end browser checks run via Cypress under `test/cypress/` (script:
  `npm run test:e2e`, which builds the demo first).

## Build/dev commands you will actually use

- Install: `npm install` (if `node` is missing in this environment, run
  `source bashrc.fhirpath` and retry). Use Node 22.21.1 for development,
  matching `bashrc.fhirpath` and CI. The ESLint plugin requires Node
  `^20.19.0 || >=22.12.0`; the package runtime requirement remains Node >= 20
  (`engines`). The `prepare` script runs `npm run build:esm` automatically.
- Lint: `npm run lint` (targets `src/parser/*.js`, `src/*.js`,
  `src/*.mjs`, `fhir-context/`, `converter/`).
- Unit tests: `npm run test:unit`; debugger mode: `npm run test:unit:debug`.
- Type tests: `npm run test:tsd`, `npm run test:types-resolution`,
  `npm run test:types-decl`, `npm run test:attw`.
- ESM bundle: `npm run build:esm` (outputs `esm/fhirpath.mjs` + `.map`; fails
  on any unsilenced esbuild warning). ESM smoke test: `npm run test:esm`.
- Demo build: `npm run build:demo` (`npm run build` + `npm ci` in `demo/` +
  `demo` webpack build + `es-check es2020` on `demo/build/app.js`; the demo
  webpack config does not downlevel code). The root `npm install` does not
  install the demo's node modules; run `npm run build:demo` before
  `npm --prefix demo run start`.
- E2E tests: `npm run test:e2e` (builds demo + runs Cypress).
- Full CI-like local run: `npm test` (lint + tsd + types-resolution +
  types-decl + attw + unit + esm + e2e; e2e runs `npm run build`, including
  its browser bundle check).
- Parser regeneration: `npm run generateParser` (uses `src/parser/FHIRPath.g4`,
  `antlr-4.9.3-complete.jar`, then `scripts/fix-parser-imports.js`).
- Browser artifacts: `npm run build` (webpack outputs in `browser-build/`,
  the es-check browser bundle check, then the zipped distributable).
- Performance comparison: `npm run compare-performance` (`test/benchmark.js`).
  Use `-- -r <git-ref>` to compare against a local baseline commit and check the
  generated report at `test/benchmark/results/compare-performance-report.html`.

## Sandbox and escalation

- If a command that is important to the task fails due to sandbox restrictions (
  for example EPERM/spawn permission errors), rerun it with escalated
  permissions and include a brief justification request.

## Conventions to preserve when editing

- Performance is a top priority: prefer lower-allocation, lower-overhead
  designs, and treat measurable performance regressions as blockers unless
  explicitly approved.
- Use CommonJS (`require`/`module.exports`) and 2-space indentation (see
  `eslint.config.js`). `.mjs` files are only thin ESM wrappers over CJS
  modules; keep logic in the `.js` files.
- Only the browser build (`browser-build/webpack.config.js`,
  `esbuild-loader`) is downleveled to ES2020; `src/` and `fhir-context/` ship
  untranspiled to npm (CommonJS and the `esm/` bundle), so the npm package
  needs ES2022 syntax support (`src/` and the generated parser already use
  class fields). Only the ES2021/ES2022 syntax listed in
  `DOWNLEVELED_SYNTAX_RULES` (`eslint.config.js`; class fields, private
  members, static blocks, logical assignment, numeric separators) may be
  used; everything else must be ES2020. No polyfills for post-ES2020
  built-ins (including Intl APIs) are included, so do not use them (e.g.
  `Array.prototype.at`, `Object.hasOwn`, `String.prototype.replaceAll`,
  `Intl.Segmenter`).
  `npm run lint` enforces this in `src/` and `fhir-context/` via
  `eslint-plugin-es-x` (`flat/restrict-to-es2020` and
  `flat/restrict-to-es2020-intl-api`, aggressive mode).
  The es-check step of `npm run build` is only a heuristic backstop for
  the bundles, mainly for dependencies, and can miss instance methods such
  as `.at()`. Iterator helpers (`Iterator.prototype.map` etc.) are not
  linted because of false positives on arrays; avoid them too. If a non-Set
  `union` member is reported, suppress `es-x/no-set-prototype-union` on that
  line.
- When generating code, keep lines to no more than 80 characters when practical.
- Use modern JavaScript syntax (`const`/`let`, arrow functions, destructuring)
  where it matches existing files.
- In AI chat responses, prefer project-relative file references in `path:line`
  format (e.g. `src/fhirpath.js:19`).
- Blank lines: keep two between declarations; for JSDoc, keep two above the
  block and none between the block and its declaration.
- In authored `test/*.test.js` files, keep two blank lines before and after
  `describe(...)` blocks and between `it(...)` blocks; inside each
  `describe(...)`, keep one blank line before the first `it(...)` and after
  the last `it(...)`.
- Keep project layout conventions: core logic in `src/`, FHIR-version-specific
  metadata in `fhir-context/`, tests in `test/`, and docs in `docs/` or
  `README.md`.
- New FHIRPath functions are typically added as module functions plus
  registration in `engine.invocationTable` (`src/fhirpath.js`).
- For feature work, update tests together with implementation (
  `test/cases/*.yaml` for spec-style behavior, plus `test/*.test.js` when
  behavior is API-specific).
- For custom function hooks, follow `userInvocationTable` conventions in
  `_compile()`; use `internalStructures: true` only if handler needs raw
  `ResourceNode` access.
- For async server calls, thread options via `terminologyUrl`, `fhirServerUrl`,
  `httpHeaders`, and optional `signal` (see `docs/auth.md`, `docs/abort.md`).
- If public API signatures or exports change, update `src/fhirpath.d.ts` and
  validate with `npm run test:tsd` (`test/typescript/fhirpath.test-d.ts`).
  New/renamed exports must also be added to the named-export lists in
  `src/fhirpath.mjs`, `src/fhirpath.d.mts`, and `test/esm/smoke.mjs` (same
  for model fields in `fhir-context/*/index.mjs`/`index.d.mts`).
- Keep behavior standards-compliant with FHIRPath and aligned with the selected
  FHIR model version when model-aware behavior is involved.
- Contributors **MUST NOT** hand-edit `test/cases/fhir-r4.yaml` or
  `test/cases/fhir-r5.yaml` (these files are generated).
- Contributors **MUST NOT** hand-edit files in `src/parser/generated/*.*`;
  these files are generated by `npm run generateParser`. Change
  `src/parser/FHIRPath.g4`, parser support code, or the generation/fixup scripts
  instead, then regenerate the parser.
- Contributors **MUST NOT** hand-edit `esm/fhirpath.mjs` (gitignored esbuild
  output); change `src/` or `scripts/build-esm.mjs` and run
  `npm run build:esm`.
