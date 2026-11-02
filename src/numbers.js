let numberFns = {};

// Returns the number of digits in the number after the decimal point, ignoring
// trailing zeros.
function decimalPlaces(x) {
  // Based on https://stackoverflow.com/a/9539746/360782
  // Make sure it is a number and use the builtin number -> string.
  const s = "" + (+x),
    match = /(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(s);
  // NaN or Infinity or integer.
  // We arbitrarily decide that Infinity is integral.
  if (!match) { return 0; }
  // Count the number of digits in the fraction and subtract the
  // exponent to simulate moving the decimal point left by exponent places.
  // 1.234e+2 has 1 fraction digit and '234'.length -  2 == 1
  // 1.234e-2 has 5 fraction digit and '234'.length - -2 == 5
  //var wholeNum = match[1];
  const fraction = match[2],
    exponent = match[3];
  return Math.max(
    0,  // lower limit.
    (fraction === '0' ? 0 : (fraction || '').length)  // fraction length
    - (exponent || 0));  // exponent
}

/**
 *  Rounds a number to the specified number of decimal places.
 * @param x the decimal number to be rounded
 * @param n the (maximum) number of decimal places to preserve.  (The result
 *  could contain fewer if the decimal digits in x contain zeros).
 */
function roundToDecimalPlaces (x, n) {
  const scale = Math.pow(10, n);
  return Math.round(x*scale)/scale;
}

/**
 *  The maximum number of decimal places of a number in FHIRPath.
 */
const MAX_PRECISION = numberFns.MAX_PRECISION = 8;

/**
 *  The number of multiples of PRECISION_STEP in 1 (exactly 1e8).
 */
const PRECISION_SCALE = Math.pow(10, MAX_PRECISION);

/**
 *  The smallest representable number in FHIRPath.
 */
numberFns.PRECISION_STEP = 1 / PRECISION_SCALE;

/**
 *  Rounds a number to the nearest multiple of PRECISION_STEP.
 *  The result is divided by PRECISION_SCALE instead of being multiplied by
 *  PRECISION_STEP: 1e8 is exact in binary, but 1e-8 is not, so multiplying
 *  would add floating-point noise (e.g. 0.16666667000000002 instead of
 *  0.16666667).
 */
const roundToMaxPrecision = numberFns.roundToMaxPrecision = function (x) {
  return Math.round(x * PRECISION_SCALE) / PRECISION_SCALE;
};

/**
 *  The number of significant digits of a unit conversion result that are
 *  considered free of floating-point noise. A JavaScript number has 15-17
 *  significant digits, but a conversion (especially between special units,
 *  e.g. 73.4 '[degF]' -> 23.000000000000057 'Cel') can accumulate error in
 *  the last few of them.
 */
const CONVERSION_SIGNIFICANT_DIGITS =
  numberFns.CONVERSION_SIGNIFICANT_DIGITS = 12;

/**
 * Checks whether a unit conversion result has non-zero digits beyond
 * MAX_PRECISION decimal places, ignoring floating-point noise (digits beyond
 * CONVERSION_SIGNIFICANT_DIGITS significant digits). E.g. true for 1e-9, but
 * false for 0.9999999999999998, which is 1 with noise.
 * @param {number} x - a finite number.
 * @return {boolean}
 */
numberFns.hasDigitsBeyondMaxPrecision = function (x) {
  return decimalPlaces(+x.toPrecision(CONVERSION_SIGNIFICANT_DIGITS)) >
    MAX_PRECISION;
};

/**
 * Determines numbers equivalence: the numbers are compared rounded to the
 * lesser of their numbers of decimal places, but not more than MAX_PRECISION
 * decimal places, as in equality.
 * @param {number} actual
 * @param {number} expected
 * @return {boolean}
 */
numberFns.isEquivalent = function(actual, expected) {
  if(Number.isInteger(actual) && Number.isInteger(expected)) {
    return actual === expected;
  }

  const prec = Math.min(decimalPlaces(actual), decimalPlaces(expected),
    MAX_PRECISION);

  if(prec === 0){
    return Math.round(actual) === Math.round(expected);
  } else {
    // Note: parseFloat(0.00000011).toPrecision(7) ===  "1.100000e-7"
    // It does # of significant digits, not decimal places.
    return roundToDecimalPlaces(actual, prec) ===
      roundToDecimalPlaces(expected, prec);
  }
};

/**
 * Determines numbers equality
 * @param {number} actual
 * @param {number} expected
 * @return {boolean}
 */
numberFns.isEqual = function(actual, expected) {
  return roundToMaxPrecision(actual) === roundToMaxPrecision(expected);
};

module.exports = numberFns;
