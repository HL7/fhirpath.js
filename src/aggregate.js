// Contains the FHIRPath Aggregate functions.
// (Section 7 of the FHIRPath 2.0.0 (N1) specification).

let engine = {};
const math = require("./math");
const equality  = require("./equality");
const util = require('./utilities');
const {TypeInfo} = require('./types');

engine.aggregateMacro = function(data, expr, initialValue) {
  return data.reduce((total, x, i) => {
    if (total instanceof Promise) {
      return total.then((t) => {
        this.$index = i;
        this.$total = t;
        return this.$total = expr(x);
      });
    } else {
      this.$index = i;
      return this.$total = expr(x);
    }
  }, this.$total = initialValue);
};

engine.countFn = function(x) {
  if (x && x.length) {
    return x.length;
  } else {
    return 0;
  }
};

/**
 * Implements the FHIRPath `sum()` function as a shortcut for
 * "value.tail().aggregate($this+$total, value.first())".
 * @param {Array} data - source collection.
 * @returns {*|Array|null|undefined} the sum; undefined if the input is empty;
 *   an empty array if any item is null (a single null item is returned
 *   unchanged); or null if the last addition fails (e.g. Quantities with
 *   incompatible units, as in `(1 'cm' | 1 'kg').sum()`).
 * @throws {Error} if a non-null item is not a number or a Quantity, or is a
 *   FHIR Quantity with a comparator.
 */
engine.sumFn = function(data) {
  let total = data[0];
  const x = [undefined];
  const y = [undefined];
  const empty = [];
  for (let i = 0, len = data.length; i < len; i++) {
    const item = data[i];
    const value = util.valDataConverted(item);
    if (value != null && !math.isNumberOrQuantity(value)) {
      throw new Error('Expected a number or a Quantity, but got ' +
        TypeInfo.describeValue(item));
    }
    if (i === 0) {
      continue;
    }
    // Keep validating after the sum becomes empty, so a later invalid
    // item still signals an error. Reuse the operand collections.
    if (value == null || util.valData(total) == null || total === empty) {
      total = empty;
    } else {
      x[0] = value;
      y[0] = total;
      total = math.plus.call(this, x, y);
    }
  }
  return total;
};

/**
 * Shortcut for "[source collection].aggregate(iif($total.empty(), $this, iif($this [operator] $total, $this, $total)))"
 * Used for functions min() and max().
 * @param {Array} data - source collection
 * @param {Function} fn - operator function
 * @return {Array}
 */
function minMaxShortcutTemplate(data, fn) {
  let $total;
  if (data.length === 0 || util.valData(data[0]) == null) {
    $total = [];
  } else {
    $total = [data[0]];
    for (let i = 1; i < data.length; i++) {
      if (util.valData(data[i]) == null) {
        $total = [];
        break;
      }
      const $this = [data[i]];
      $total = util.isTrue(fn($this, $total)) ? $this : $total;
    }
  }
  return $total;
}

// Shortcut for "value.aggregate(iif($total.empty(), $this, iif($this < $total, $this, $total)))"
engine.minFn = function (data) {
  return minMaxShortcutTemplate(data, equality.lt);
};

// Shortcut for "value.aggregate(iif($total.empty(), $this, iif($this > $total, $this, $total)))"
engine.maxFn = function (data) {
  return minMaxShortcutTemplate(data, equality.gt);
};

/**
 * Implements the FHIRPath `avg()` function as a shortcut for
 * "value.sum()/value.count()".
 * @param {Array} data - source collection.
 * @returns {*|Array} the average value, or an empty array if the sum is
 *   empty.
 * @throws {Error} if a non-null item is not a number or a Quantity, or is a
 *   FHIR Quantity with a comparator.
 */
engine.avgFn = function (data) {
  const x = util.arraify(engine.sumFn.call(this, data));
  const y = util.arraify(engine.countFn.call(this, data));
  if (x.length === 0 || y.length === 0) {
    return [];
  }
  return math.div.call(this, x, y);
};

module.exports = engine;
