// ESLint flat configuration for fhirpath.js
// See https://eslint.org/docs/latest/use/configure/configuration-files

const js = require('@eslint/js');
const babelParser = require('@babel/eslint-parser');
const esX = require('eslint-plugin-es-x');
const globals = require('globals');


// ES2021/ES2022 syntax that is permitted in src/ and fhir-context/. The npm
// package (CommonJS and the esm/ bundle) ships untranspiled and already needs
// ES2022 syntax support, since src/ (including the generated parser) uses
// class fields. Only the browser build (see browser-build/webpack.config.js)
// downlevels this syntax to ES2020.
const DOWNLEVELED_SYNTAX_RULES = [
  'no-class-instance-fields', 'no-class-private-fields',
  'no-class-private-methods', 'no-class-static-block',
  'no-class-static-fields', 'no-logical-assignment-operators',
  'no-numeric-separators', 'no-private-in'
];


module.exports = [
  // Start with ESLint's recommended rule set
  js.configs.recommended,

  {
    // Apply this configuration to source files and the converter module
    files: [
      'src/**/*.js', 'src/**/*.mjs', 'src/parser/index.js',
      'converter/**/*.js', 'fhir-context/**/*.js', 'fhir-context/**/*.mjs'
    ],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      // Use Babel parser to support syntax not yet natively handled by ESLint
      parser: babelParser,
      parserOptions: {
        // No separate Babel config file is needed
        requireConfigFile: false
      },
      globals: {
        // Node.js built-in globals (e.g. require, module, process, Buffer)
        ...globals.node,
        // Jest test globals (e.g. describe, it, expect)
        ...globals.jest,
        // Browser globals (e.g. fetch, Headers, atob, btoa)
        ...globals.browser
      }
    },
    rules: {
      // Enforce 2-space indentation with switch-case indentation
      indent: ['error', 2, { SwitchCase: 1 }],
      // Enforce Unix-style line endings (LF)
      'linebreak-style': ['error', 'unix'],
      // Require semicolons at the end of statements
      semi: ['error', 'always'],
      // Warn on console.log usage (allow in production-critical paths)
      'no-console': 'warn'
    }
  },
  {
    // Built-ins, including Intl APIs, must be ES2020 (e.g. Chrome 80): no
    // polyfills for newer built-ins are included in the npm package or the
    // browser build.
    // Apart from the syntax in DOWNLEVELED_SYNTAX_RULES, syntax must be
    // ES2020 too. esbuild does not transpile regular expressions, so newer
    // regex syntax and flags are rejected as well. The es-check step of
    // `npm run build` is only a backstop, mainly for bundled dependencies,
    // and may miss instance methods such as `.at()`. The converter and
    // fhir-context/extract-model-info.js run only in Node.js.
    files: [
      'src/**/*.js', 'src/**/*.mjs',
      'fhir-context/**/*.js', 'fhir-context/**/*.mjs'
    ],
    ignores: ['fhir-context/extract-model-info.js'],
    plugins: { 'es-x': esX },
    settings: {
      // Without type information, also check calls on values of unknown
      // type (e.g. `arr.at(0)` where `arr` is a parameter).
      'es-x': { aggressive: true }
    },
    rules: {
      ...esX.configs['flat/restrict-to-es2020'].rules,
      // Intl APIs (ECMA-402) are not covered by the rule set above.
      ...esX.configs['flat/restrict-to-es2020-intl-api'].rules,
      ...Object.fromEntries(
        DOWNLEVELED_SYNTAX_RULES.map(name => ['es-x/' + name, 'off'])
      ),
      // In aggressive mode, these rules report every `map()`, `some()`,
      // `find()`, etc. call on arrays, so Iterator helpers are not checked.
      ...Object.fromEntries(
        Object.keys(esX.rules)
          .filter(name => name.startsWith('no-iterator-prototype-'))
          .map(name => ['es-x/' + name, 'off'])
      ),
      // Lookbehind (ES2018) is not supported by Safari before 16.4.
      'es-x/no-regexp-lookbehind-assertions': 'error',
      // A web API rather than an ECMAScript built-in, so not covered by es-x.
      'no-restricted-globals': ['error', {
        name: 'structuredClone',
        message: 'Post-ES2020 built-in: the package includes no polyfill ' +
          'for it.'
      }]
    }
  }
];
