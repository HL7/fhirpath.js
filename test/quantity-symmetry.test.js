// Checks that comparing quantities does not depend on the order of
// the operands: "a ~ b" must give the same result as "b ~ a", "a = b" the same
// as "b = a", "a < b" the same as "b > a", and if "a = b" is true, "a ~ b" must
// be true as well. Known cases where "a = b" is true, but "a ~ b" is not, are
// listed in KNOWN_EQUAL_BUT_NOT_EQUIVALENT.
// The quantities are generated for pairs of units from the same group: for
// each value of the first unit, the second unit gets the same value and the
// value converted by the UCUM library, rounded to 15 significant digits and to
// different precisions, so that the pairs are close to the boundary between
// equivalent and non-equivalent quantities. Units whose magnitudes do not
// terminate in decimal (e.g. 1/60 for '/min') are included to check that
// floating-point noise of the conversions does not affect the results.

const fhirpath = require('../src/fhirpath');
const r4_model = require('../fhir-context/r4');
const { UcumLhcUtils } = require('@lhncbc/ucum-lhc');

const ucumUtils = UcumLhcUtils.getInstance();

/**
 * Groups of units as they are written in FHIRPath expressions. Pairs of units
 * are created only within a group. The last group contains units that cannot
 * be converted to each other.
 * @type {Object<string, string[]>}
 */
const UNIT_GROUPS = {
  length: ["'m'", "'mm'", "'km'", "'[in_i]'", "'[ft_i]'"],
  volume: ["'L'", "'mL'", "'cm3'"],
  mass: ["'g'", "'mg'", "'kg'", "'[lb_av]'"],
  time: ["'s'", "'min'", "'h'", "'d'", "'wk'", "'mo'", "'a'", 'second', 'day',
    'week', 'month', 'year'],
  frequency: ["'/h'", "'/min'", "'Hz'"],
  temperature: ["'[degR]'", "'K'", "'Cel'", "'[degF]'"],
  dimensionless: ["'[car_Au]'", "'1'", "'%'", "'B'", "'dB'", "'Np'", "'cNp'",
    "'[hp\\'_X]'", "'[hp\\'_C]'"],
  power: ["'W'", "'mW'", "'kW'", "'B[W]'"],
  angle: ["'deg'", "'rad'", "'%[slope]'"],
  notConvertible: ["'[pH]'", "'mol/L'", "'s'", "'[arb\\'U]'"]
};

/**
 * UCUM codes for calendar duration units.
 * @type {Object<string, string>}
 */
const CALENDAR_TO_UCUM = {
  second: 's', day: 'd', week: 'wk', month: 'mo', year: 'a'
};

/**
 * Values of the first quantity in a pair. 0.0000001 is close to the rounding
 * step (8 decimal places), so that the result of comparing it with 0 depends
 * on the unit in which the values are compared.
 * @type {number[]}
 */
const VALUES = [-1, 0, 0.0000001, 0.001, 0.5, 1, 1.2, 10, 12, 274.4, 1000];

/**
 * Precisions to which the converted value of the second quantity is rounded.
 * @type {number[]}
 */
const PRECISIONS = [0, 1, 3];

/**
 * The number of significant digits to which the converted value of the second
 * quantity is also rounded. This is the maximum number of significant digits
 * of a JavaScript number that are free of floating-point noise; with more
 * digits, the last digits are noise themselves (e.g.
 * 1 'min' -> 0.0006944444444444445 'd').
 * @type {number}
 */
const MAX_SIGNIFICANT_DIGITS = 15;

// Known cases where "a = b" is true, but "a ~ b" is not (the same in both math
// modes). They are '%[slope]' cases where the angle is outside of
// (-90°, 90°): tan is periodic, so the conversion of such angles to
// '%[slope]' cannot be reversed (1000 'deg' -> -567.128181961768 '%[slope]',
// but -567.128181961768 '%[slope]' -> -80 'deg'). "=" compares the values in
// the special unit ('%[slope]'), and "~" converts the '%[slope]' value, which
// has the higher precision, to an angle within (-90°, 90°).
// How to handle them has not been decided yet, so this list does not describe
// the intended behavior.
const KNOWN_EQUAL_BUT_NOT_EQUIVALENT = [
  "10 'rad' = 64.8360827459087 '%[slope]'",
  "64.8360827459087 '%[slope]' = 10 'rad'",
  "12 'rad' = -63.5859928661581 '%[slope]'",
  "-63.5859928661581 '%[slope]' = 12 'rad'",
  "274.4 'rad' = 187.771304750532 '%[slope]'",
  "187.771304750532 '%[slope]' = 274.4 'rad'",
  "1000 'rad' = 147.032415570272 '%[slope]'",
  "147.032415570272 '%[slope]' = 1000 'rad'"
];

/**
 * Returns the UCUM code for a unit as it is written in a FHIRPath expression.
 * @param {string} unit - a quoted UCUM unit (e.g. "'mg'") or a calendar
 *  duration unit (e.g. "day").
 * @returns {string}
 */
function toUcumCode(unit) {
  return CALENDAR_TO_UCUM[unit] || unit.slice(1, -1).replace("\\'", "'");
}

/**
 * Returns a FHIRPath literal for a number (without an exponent).
 * @param {number} num
 * @returns {string}
 */
function toLiteral(num) {
  const str = String(num);
  if (!/e/i.test(str)) {
    return str;
  }
  return Math.abs(num) >= 1 ? BigInt(Math.round(num)).toString() :
    num.toFixed(20).replace(/0+$/, '');
}

/**
 * Returns a quantity for a FHIRPath expression: a short description used in
 * test messages and the expression itself. Quantity literals cannot contain an
 * escaped apostrophe in the unit (e.g. '[hp\\'_X]'), so %factory.Quantity()
 * is used for such units.
 * @param {number} value
 * @param {string} unit - a quoted UCUM unit (e.g. "'mg'") or a calendar
 *  duration unit (e.g. "day").
 * @returns {{label: string, expression: string}}
 */
function toQuantity(value, unit) {
  const literal = toLiteral(value),
    label = `${literal} ${unit}`;
  if (!unit.includes("\\'")) {
    return {label, expression: label};
  }
  const code = unit.slice(1, -1);
  return {
    label,
    expression: `%factory.Quantity('http://unitsofmeasure.org', '${code}', ` +
      `${literal}, '${code}')`
  };
}

/**
 * Generates pairs of quantities for all pairs of units from the same group.
 * @returns {Array<[{label: string, expression: string},
 *  {label: string, expression: string}]>}
 */
function generateQuantityPairs() {
  const pairs = [];
  for (const units of Object.values(UNIT_GROUPS)) {
    for (let i = 0; i < units.length; i++) {
      for (let j = i + 1; j < units.length; j++) {
        const unitA = units[i], unitB = units[j];
        for (const value of VALUES) {
          const otherValues = new Set([value]);
          const conv = ucumUtils.convertUnitTo(toUcumCode(unitA), value,
            toUcumCode(unitB));
          if (conv.status === 'succeeded' && Number.isFinite(conv.toVal)) {
            otherValues.add(
              Number(conv.toVal.toPrecision(MAX_SIGNIFICANT_DIGITS)));
            for (const precision of PRECISIONS) {
              const scale = Math.pow(10, precision);
              otherValues.add(Math.round(conv.toVal * scale) / scale);
            }
          }
          for (const otherValue of otherValues) {
            pairs.push([toQuantity(value, unitA),
              toQuantity(otherValue, unitB)]);
          }
        }
      }
    }
  }
  return pairs;
}

const quantityPairs = generateQuantityPairs();


describe.each([false, true])('Quantity comparison symmetry (preciseMath: %s)',
  (preciseMath) => {
    /**
     * Evaluates an expression and returns its result as a JSON string.
     * @param {string} expression
     * @returns {string}
     */
    function evaluate(expression) {
      return JSON.stringify(
        fhirpath.evaluate({}, expression, null, r4_model, {preciseMath}));
    }

    const equivalenceAsymmetries = [],
      equalsAsymmetries = [],
      comparisonAsymmetries = [],
      equalButNotEquivalent = [];

    beforeAll(() => {
      for (const [{label: a, expression: exprA},
        {label: b, expression: exprB}] of quantityPairs) {
        const eqvAB = evaluate(`${exprA} ~ ${exprB}`),
          eqvBA = evaluate(`${exprB} ~ ${exprA}`),
          eqAB = evaluate(`${exprA} = ${exprB}`),
          eqBA = evaluate(`${exprB} = ${exprA}`),
          ltAB = evaluate(`${exprA} < ${exprB}`),
          gtBA = evaluate(`${exprB} > ${exprA}`),
          gtAB = evaluate(`${exprA} > ${exprB}`),
          ltBA = evaluate(`${exprB} < ${exprA}`);
        if (eqvAB !== eqvBA) {
          equivalenceAsymmetries.push(`${a} ~ ${b}: ${eqvAB} vs ${eqvBA}`);
        }
        if (eqAB !== eqBA) {
          equalsAsymmetries.push(`${a} = ${b}: ${eqAB} vs ${eqBA}`);
        }
        if (ltAB !== gtBA) {
          comparisonAsymmetries.push(`${a} < ${b}: ${ltAB} vs ${gtBA}`);
        }
        if (gtAB !== ltBA) {
          comparisonAsymmetries.push(`${a} > ${b}: ${gtAB} vs ${ltBA}`);
        }
        if (eqAB === '[true]' && eqvAB !== '[true]') {
          equalButNotEquivalent.push(`${a} = ${b}`);
        }
        if (eqBA === '[true]' && eqvBA !== '[true]') {
          equalButNotEquivalent.push(`${b} = ${a}`);
        }
      }
    });

    it('should generate enough pairs of quantities', () => {
      expect(quantityPairs.length).toBeGreaterThan(1000);
    });


    it('"a ~ b" should give the same result as "b ~ a"', () => {
      expect(equivalenceAsymmetries).toEqual([]);
    });


    it('"a ~ b" should be true if "a = b" is true, except for known cases',
      () => {
        expect(equalButNotEquivalent.sort())
          .toEqual([...KNOWN_EQUAL_BUT_NOT_EQUIVALENT].sort());
      });


    it('"a = b" should give the same result as "b = a"', () => {
      expect(equalsAsymmetries).toEqual([]);
    });


    it('"a < b" should give the same result as "b > a"', () => {
      expect(comparisonAsymmetries).toEqual([]);
    });

  });

