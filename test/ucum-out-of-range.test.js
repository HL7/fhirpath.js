// Tests for UCUM conversions between special units that overflow
// (@lhncbc/ucum-lhc returns a "failed" result with the code "out-of-range").
// These cases need a 301-digit literal, which is too long for the YAML test
// files; other out-of-range cases (e.g. the logarithm of a negative value)
// are in test/cases/6.1_equality.yaml, 6.2_comparision.yaml, 6.6_math.yaml
// and 5.5_conversion.yaml.

const fhirpath = require('../src/fhirpath');

// 1e300 written as a FHIRPath literal: 1e300 'W' is 300 'B[W]', while
// the conversion of 400 'B[W]' to 'W' overflows (Infinity).
const bigW = '1' + '0'.repeat(300);

// Expressions with an overflowing conversion and their expected results.
// The conversion of 'B[W]' to 'W' overflows, so the reverse conversion is used.
const cases = [
  [`400.5 'B[W]' ~ ${bigW} 'W'`, [false]],
  [`${bigW} 'W' ~ 400.5 'B[W]'`, [false]],
  [`300 'B[W]' ~ ${bigW}.5 'W'`, [true]],
  [`${bigW}.5 'W' ~ 300 'B[W]'`, [true]]
];


describe('UCUM out-of-range conversions', () => {

  describe.each([false, true])('preciseMath: %s', (preciseMath) => {

    // The long literal is shortened in test titles
    it.each(cases.map(([expression, expected]) =>
      [expression.replace(bigW, '1e300'), expression, expected]
    ))('%s', (_, expression, expected) => {
      expect(fhirpath.evaluate({}, expression, null, null, {preciseMath}))
        .toEqual(expected);
    });

  });

});
