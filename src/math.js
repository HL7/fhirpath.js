// This file holds code to hande the FHIRPath Math functions.

const {
  FP_Type, FP_Decimal, FP_Quantity, FP_TimeBase, TypeInfo, TimeUnitError
} = require('./types');
const util = require("./utilities");

/**
 *  Adds the math functions to the given FHIRPath engine.
 */
const engine = {};


/**
 * Implements the FHIRPath `&` (string concatenation) operator.
 * Concatenates two string values, treating null/undefined as empty strings.
 * See https://hl7.org/fhirpath/#string-concatenation
 * @param {string|null} x - the left operand.
 * @param {string|null} y - the right operand.
 * @returns {string} the concatenated string.
 */
engine.amp = function(x, y){
  return (x || "") + (y || "");
};


/**
 * Creates an error for a binary arithmetic operator whose operands are not
 * singletons. The message reports the operand sizes rather than their
 * contents to keep it short and free of resource data.
 * @param {string} op - the operator symbol, e.g. '+'.
 * @param {Array} xs - the left operand collection.
 * @param {Array} ys - the right operand collection.
 * @returns {Error} the error to throw.
 */
function operandsError(op, xs, ys) {
  return new Error("Cannot apply '" + op + "' to collections of " +
    xs.length + " and " + ys.length + " items");
}


/**
 * Creates an error for a binary arithmetic operator whose operand types are
 * not supported by the specification. The message reports the type names
 * rather than the values to keep it free of resource data; for a FHIR
 * Quantity that cannot be converted to a System.Quantity, it also reports
 * the reason (see TypeInfo.describeValue).
 * @param {string} op - the operator symbol, e.g. '+'.
 * @param {*} x - the left operand item (before conversion).
 * @param {*} y - the right operand item (before conversion).
 * @returns {Error} the error to throw.
 */
function operandTypesError(op, x, y) {
  return new Error("Cannot apply '" + op + "' to " +
    TypeInfo.describeValue(x) + " and " + TypeInfo.describeValue(y));
}


// Operand kinds of the arithmetic operators. They are bit flags so that a set
// of supported kinds can be checked with a single `&`.
const JS_NUMBER = 1;
const BIGINT = 2;
const DECIMAL = 4;
const QUANTITY = 8;
const DATE_TIME = 16;
const STRING = 32;
const PRIMITIVE_NUMBER = JS_NUMBER | BIGINT;
const FP_NUMBER_OR_QUANTITY = DECIMAL | QUANTITY;
const NUMBER_OR_QUANTITY = PRIMITIVE_NUMBER | FP_NUMBER_OR_QUANTITY;


/**
 * Returns the operand kind of a converted (non-null) operand value, or 0 if
 * the value cannot be an operand of an arithmetic operator.
 * There is no implicit conversion from String to a number, see
 * https://hl7.org/fhirpath/#conversion
 * @param {*} value - the operand value.
 * @returns {number} one of the operand kind flags, or 0.
 */
function getOperandKind(value) {
  const type = typeof value;
  if (type === 'object') {
    return value instanceof FP_Decimal ? DECIMAL :
      value instanceof FP_Quantity ? QUANTITY :
        value instanceof FP_TimeBase ? DATE_TIME : 0;
  }
  return type === 'number' ? JS_NUMBER :
    type === 'bigint' ? BIGINT :
      type === 'string' ? STRING : 0;
}


/**
 * Checks whether a converted value is an Integer, Long, Decimal, or
 * Quantity, i.e. a value that `sum()` and `avg()` accept.
 * @param {*} value - the converted (non-null) value.
 * @returns {boolean} true if the value is a number or a Quantity.
 */
engine.isNumberOrQuantity = function(value) {
  return (getOperandKind(value) & NUMBER_OR_QUANTITY) !== 0;
};


/**
 * Adds a Quantity to or subtracts it from a Date, DateTime, or Time (in
 * either operand order for addition). If the Quantity's unit cannot be used
 * in date/time arithmetic, signals an error that reports the operand types
 * and the reason, e.g.
 * `Cannot apply '+' to System.Date and System.Quantity (not a calendar
 * duration)`.
 * @param {string} op - the operator symbol, '+' or '-'.
 * @param {FP_TimeBase|FP_Quantity} x - the converted left operand.
 * @param {FP_TimeBase|FP_Quantity} y - the converted right operand.
 * @param {*} origX - the left operand item (before conversion).
 * @param {*} origY - the right operand item (before conversion).
 * @returns {FP_TimeBase} the resulting date/time.
 * @throws {Error} if the Quantity's unit is not supported.
 */
function dateTimeArithmetic(op, x, y, origX, origY) {
  try {
    return op === '+' ? x.plus(y) : x.minus(y);
  } catch (e) {
    if (!(e instanceof TimeUnitError)) {
      throw e;
    }
    const reason = ' (' + e.reason + ')';
    const isQuantityLeft = x instanceof FP_Quantity;
    throw new Error("Cannot apply '" + op + "' to " +
      TypeInfo.describeValue(origX) + (isQuantityLeft ? reason : '') +
      " and " + TypeInfo.describeValue(origY) +
      (isQuantityLeft ? '' : reason));
  }
}


/**
 * Implements the FHIRPath `+` (addition) operator.
 * Supports addition of Integer, Long, Decimal, and Quantity values,
 * concatenation of two strings, and adding a time-valued Quantity (e.g.
 * `1 year` or `1 'd'`) to a Date, DateTime, or Time; any other right operand
 * of a Date, DateTime, or Time, including a number, signals an error.
 * As an extension, a Date, DateTime, or Time can also be added to a Quantity.
 * See https://hl7.org/fhirpath/#addition and
 * https://hl7.org/fhirpath/#datetime-arithmetic
 * @param {Array} xs - the left operand collection (singleton).
 * @param {Array} ys - the right operand collection (singleton).
 * @returns {*|Array} the result of addition, or an empty array if either
 *   operand is null.
 * @throws {Error} if the operands are not singletons or their types are not
 *   supported.
 */
engine.plus = function(xs, ys) {
  const ctx = this;
  if(xs.length === 1 && ys.length === 1) {
    const x = util.valDataConverted(xs[0]);
    const y = util.valDataConverted(ys[0]);
    // In the future, this and other functions might need to return ResourceNode
    // to preserve the type information (integer vs decimal, and maybe decimal
    // vs string if decimals are represented as strings), in order to support
    // "as" and "is", but that support is deferred for now.
    if (x == null || y == null) {
      return [];
    }
    const kindOfX = getOperandKind(x);
    const kindOfY = getOperandKind(y);
    if (kindOfY & NUMBER_OR_QUANTITY) {
      if (kindOfX & FP_NUMBER_OR_QUANTITY) {
        return x.plus(y);
      }
      if (kindOfX & PRIMITIVE_NUMBER) {
        if (kindOfY & FP_NUMBER_OR_QUANTITY) {
          return y.plus(x);
        }
        if (kindOfX === BIGINT) {
          return kindOfY === BIGINT ? x + y : ctx.getDecimal(y).plus(x);
        }
        return ctx.getDecimal(x).plus(y);
      }
      if (kindOfX === DATE_TIME && kindOfY === QUANTITY) {
        return dateTimeArithmetic('+', x, y, xs[0], ys[0]);
      }
    } else if (kindOfY === STRING) {
      if (kindOfX === STRING) {
        return x + y;
      }
    } else if (kindOfY === DATE_TIME && kindOfX === QUANTITY) {
      return dateTimeArithmetic('+', x, y, xs[0], ys[0]);
    }
    throw operandTypesError('+', xs[0], ys[0]);
  }
  throw operandsError('+', xs, ys);
};


/**
 * Implements the FHIRPath `-` (subtraction) operator.
 * Supports subtraction of Integer, Long, Decimal, and Quantity values, and
 * subtracting a time-valued Quantity (e.g. `1 year` or `1 'd'`) from a Date,
 * DateTime, or Time; any other right operand of a Date, DateTime, or Time,
 * including a number, signals an error.
 * See https://hl7.org/fhirpath/#subtraction and
 * https://hl7.org/fhirpath/#datetime-arithmetic
 * @param {Array} xs - the left operand collection (singleton).
 * @param {Array} ys - the right operand collection (singleton).
 * @returns {*|Array} the result of subtraction, or an empty array if either
 *   operand is null.
 * @throws {Error} if the operands are not singletons or their types are not
 *   supported.
 */
engine.minus = function(xs, ys) {
  const ctx = this;
  if(xs.length === 1 && ys.length === 1) {
    const x = util.valDataConverted(xs[0]);
    const y = util.valDataConverted(ys[0]);
    if (x == null || y == null) {
      return [];
    }
    const kindOfX = getOperandKind(x);
    const kindOfY = getOperandKind(y);
    if (kindOfY & NUMBER_OR_QUANTITY) {
      if (kindOfX & FP_NUMBER_OR_QUANTITY) {
        return x.minus(y);
      }
      if (kindOfX & PRIMITIVE_NUMBER) {
        if (kindOfY & FP_NUMBER_OR_QUANTITY) {
          return y.negate().plus(x);
        }
        if (kindOfX === BIGINT) {
          return kindOfY === BIGINT ?
            x - y : ctx.getDecimal(y).negate().plus(x);
        }
        return ctx.getDecimal(x).minus(y);
      }
      if (kindOfX === DATE_TIME && kindOfY === QUANTITY) {
        return dateTimeArithmetic('-', x, y, xs[0], ys[0]);
      }
    }
    throw operandTypesError('-', xs[0], ys[0]);
  }
  throw operandsError('-', xs, ys);
};


/**
 * Implements the FHIRPath `*` (multiplication) operator.
 * Supports multiplication of Integer, Long, Decimal, and Quantity values.
 * See https://hl7.org/fhirpath/#multiplication
 * @param {Array} xs - the left operand collection (singleton).
 * @param {Array} ys - the right operand collection (singleton).
 * @returns {*|Array} the result of multiplication, or an empty array if either
 *   operand is null.
 * @throws {Error} if the operands are not singletons or their types are not
 *   supported.
 */
engine.mul = function(xs, ys){
  const ctx = this;
  if(xs.length === 1 && ys.length === 1) {
    const x = util.valDataConverted(xs[0]);
    const y = util.valDataConverted(ys[0]);
    if (x == null || y == null) {
      return [];
    }
    const kindOfX = getOperandKind(x);
    const kindOfY = getOperandKind(y);
    if (kindOfX & NUMBER_OR_QUANTITY && kindOfY & NUMBER_OR_QUANTITY) {
      if (kindOfX & FP_NUMBER_OR_QUANTITY) {
        return x.mul(y);
      }
      if (kindOfY & FP_NUMBER_OR_QUANTITY) {
        return y.mul(x);
      }
      if (kindOfX === BIGINT) {
        return kindOfY === BIGINT ? x * y : ctx.getDecimal(y).mul(x);
      }
      return ctx.getDecimal(x).mul(y);
    }
    throw operandTypesError('*', xs[0], ys[0]);
  }

  throw operandsError('*', xs, ys);
};


/**
 * Implements the FHIRPath `/` (division) operator.
 * Supports division of Integer, Long, Decimal, and Quantity values.
 * See https://hl7.org/fhirpath/#division
 * @param {Array} xs - the left operand collection (singleton).
 * @param {Array} ys - the right operand collection (singleton).
 * @returns {*|Array} the result of division, or an empty array if either
 *   operand is null.
 * @throws {Error} if the operands are not singletons or their types are not
 *   supported.
 */
engine.div = function(xs, ys){
  const ctx = this;
  if(xs.length === 1 && ys.length === 1) {
    const x = util.valDataConverted(xs[0]);
    const y = util.valDataConverted(ys[0]);
    if (x == null || y == null) {
      return [];
    }
    const kindOfX = getOperandKind(x);
    if (kindOfX & NUMBER_OR_QUANTITY &&
      getOperandKind(y) & NUMBER_OR_QUANTITY) {
      return kindOfX & FP_NUMBER_OR_QUANTITY ?
        x.div(y) : ctx.getDecimal(x).div(y);
    }
    throw operandTypesError('/', xs[0], ys[0]);
  }
  throw operandsError('/', xs, ys);
};


/**
 * Implements the FHIRPath `div` (integer division) operator.
 * Returns the integer quotient of dividing x by y. Returns an empty array
 * if the divisor is zero.
 * See https://hl7.org/fhirpath/#integer-division
 * @param {number|BigInt|FP_Decimal} x - the dividend.
 * @param {number|BigInt|FP_Decimal} y - the divisor.
 * @returns {number|BigInt|FP_Decimal|Array} the integer quotient, or an empty
 *   array if the divisor is zero.
 */
engine.intdiv = function(x, y) {
  const ctx = this;
  const isDecimalDivider = y instanceof FP_Decimal;

  if (isDecimalDivider ? y.equals?.(0): (y === 0 || y === 0n)) return [];

  if (x instanceof FP_Decimal) {
    return x.divToInt(y);
  }

  if (typeof x === 'bigint') {
    if (typeof y === 'bigint') {
      return x / y;
    }
    if (isDecimalDivider && y.isInteger()) {
      return x / y.toBigInt();
    }
  }
  return ctx.getDecimal(x).divToInt(y);
};


/**
 * Implements the FHIRPath `mod` (modulo) operator.
 * Returns the remainder of dividing x by y. Returns an empty array if the
 * divisor is zero.
 * See https://hl7.org/fhirpath/#modular-arithmetic
 * @param {number|BigInt|FP_Decimal} x - the dividend.
 * @param {number|BigInt|FP_Decimal} y - the divisor.
 * @returns {number|BigInt|FP_Decimal|Array} the remainder, or an empty array
 *   if the divisor is zero.
 */
engine.mod = function(x, y){
  const ctx = this;
  const isDecimalDivider = y instanceof FP_Decimal;
  if (isDecimalDivider ? y.equals?.(0): (y === 0 || y === 0n)) return [];
  if(typeof x === 'bigint') {
    if (typeof y === 'bigint') {
      return x % y;
    }
    if (isDecimalDivider && y.isInteger()) {
      return x % y.toBigInt();
    }
  }
  return ctx.getDecimal(x).mod(y);
};

/**
 * Helper function for singleton math operations.
 * Validates input collection and delegates to a handler function for the actual operation.
 * @param {Array} x - input collection
 * @param {Function} handler - function that receives the value and returns the result
 * @param {string} expectedType - description of expected type for error messages
 * @returns {*|Array} - the result of the operation or empty array
 */
function callSingletonMethod(x, handler, expectedType) {
  if (x.length === 0) {
    return [];
  }
  if (x.length !== 1) {
    throw new Error("Unexpected collection of " + x.length +
      " items; expected " + expectedType);
  }
  const val = util.valDataConverted(x[0]);
  if (val == null) {
    return [];
  }
  return handler(val);
}


/**
 * Creates an error for a math function whose input item has an unsupported
 * type. The message reports the type name rather than the value to keep it
 * short and free of resource data; for a FHIR Quantity that cannot be
 * converted to a System.Quantity, it also reports the reason (see
 * TypeInfo.describeValue).
 * @param {string} expectedType - description of the expected type, e.g.
 *   "a number".
 * @param {Array} x - the input collection (singleton).
 * @returns {Error} the error to throw.
 */
function unexpectedTypeError(expectedType, x) {
  return new Error("Expected " + expectedType + ", but got " +
    TypeInfo.describeValue(x[0]));
}


/**
 * Normalizes the optional precision argument of `round()`,
 * `lowBoundary()`, and `highBoundary()` to a JavaScript integer.
 * @param {number|FP_Decimal} [precision] - requested precision.
 * @returns {number|undefined} normalized precision, or undefined if omitted.
 */
function normalizePrecision(precision) {
  if (precision === undefined) {
    return undefined;
  }
  if (precision instanceof FP_Decimal) {
    return precision.toNumber();
  }
  return precision;
}


// Used in the boundary function to provide consistent error messages when
// the input value is not of a supported type.
const BOUNDARY_EXPECTED_TYPE = "a Decimal, Date, DateTime, or Time";

/**
 * Applies a boundary method to supported singleton values.
 * @param {Object} ctx - evaluation context.
 * @param {Array} x - input collection.
 * @param {number|FP_Decimal} precision - requested precision.
 * @param {string} methodName - boundary method to invoke.
 * @returns {FP_Type|Array|null} boundary value, empty collection, or null.
 */
function boundary(ctx, x, precision, methodName) {
  const requestedPrecision = normalizePrecision(precision);
  return callSingletonMethod(x, (val) => {
    if (val instanceof FP_Decimal || val instanceof FP_TimeBase) {
      return val[methodName](requestedPrecision);
    }
    const typeOfVal = typeof val;
    if (typeOfVal === 'number' || typeOfVal === 'bigint') {
      return ctx.getDecimal(val)[methodName](requestedPrecision);
    }
    throw unexpectedTypeError(BOUNDARY_EXPECTED_TYPE, x);
  }, BOUNDARY_EXPECTED_TYPE);
}


/**
 * Implements the FHIRPath `abs()` function.
 * Returns the absolute value of the input. Supports numbers, BigInt,
 * and FP_Type instances (e.g. FP_Decimal, FP_Quantity).
 * See https://hl7.org/fhirpath/#abs-integer-decimal-quantity
 * @param {Array} x - the input collection (singleton).
 * @returns {number|BigInt|FP_Type|Array} the absolute value, or an empty
 *   array if the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.abs = function(x){
  return callSingletonMethod(x, (val) => {
    const typeOfVal = typeof val;
    if (typeOfVal === 'number') {
      return Math.abs(val);
    } else if (typeOfVal === 'bigint') {
      return val < 0n ? -val : val;
    } else if (val instanceof FP_Type) {
      return val.abs();
    }
    throw unexpectedTypeError("a number or a Quantity", x);
  }, "a number or a Quantity");
};


/**
 * Implements the FHIRPath `ceiling()` function.
 * Returns the smallest integer greater than or equal to the input value.
 * Supports numbers and FP_Type instances (e.g. FP_Decimal, FP_Quantity).
 * See https://hl7.org/fhirpath/#ceiling-integer
 * @param {Array} x - the input collection (singleton).
 * @returns {number|FP_Type|Array} the ceiling value, or an empty array if
 *   the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.ceiling = function(x) {
  return callSingletonMethod(x, (val) => {
    if (typeof val === 'number') {
      return Math.ceil(val);
    }
    if (val instanceof FP_Type) {
      return val.ceiling();
    }
    throw unexpectedTypeError("a number or a Quantity", x);
  }, "a number or a Quantity");
};


/**
 * Implements the FHIRPath `exp()` function.
 * Returns e raised to the power of the input value.
 * Supports FP_Decimal, numbers, and BigInt.
 * See https://hl7.org/fhirpath/#exp-decimal
 * @param {Array} x - the input collection (singleton).
 * @returns {FP_Decimal|Array|null} the result of e^x, null if the result
 *   cannot be represented, or an empty array if the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.exp = function(x){
  const ctx = this;
  return callSingletonMethod(x, (num) => {
    if (num instanceof FP_Decimal) {
      return num.exp();
    }
    const typeOfNum = typeof num;
    if (typeOfNum === 'number' || typeOfNum === 'bigint') {
      return ctx.getDecimal(num).exp();
    }
    throw unexpectedTypeError("a number", x);
  }, "a number");
};


/**
 * Implements the FHIRPath `floor()` function.
 * Returns the largest integer less than or equal to the input value.
 * Supports numbers and FP_Type instances (e.g. FP_Decimal, FP_Quantity).
 * See https://hl7.org/fhirpath/#floor-integer
 * @param {Array} x - the input collection (singleton).
 * @returns {number|FP_Type|Array} the floor value, or an empty array if
 *   the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.floor = function(x) {
  return callSingletonMethod(x, (val) => {
    if (typeof val === 'number') {
      return Math.floor(val);
    }
    if (val instanceof FP_Type) {
      return val.floor();
    }
    throw unexpectedTypeError("a number or a Quantity", x);
  }, "a number or a Quantity");
};


/**
 * Implements the FHIRPath `ln()` function.
 * Returns the natural logarithm of the input value.
 * Supports FP_Decimal, numbers, and BigInt.
 * See https://hl7.org/fhirpath/#ln-decimal
 * @param {Array} x - the input collection (singleton).
 * @returns {FP_Decimal|Array|null} the natural logarithm, null if it is
 *   undefined, or an empty array if the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.ln = function(x) {
  const ctx = this;
  return callSingletonMethod(x, (num) => {
    if (num instanceof FP_Decimal) {
      return num.ln();
    }
    const typeOfNum = typeof num;
    if (typeOfNum === 'number' || typeOfNum === 'bigint') {
      return ctx.getDecimal(num).ln();
    }
    throw unexpectedTypeError("a number", x);
  }, "a number");
};


/**
 * Implements the FHIRPath `log(base)` function.
 * Returns the logarithm of the input value with the given base.
 * Supports FP_Decimal, numbers, and BigInt.
 * See https://hl7.org/fhirpath/#logbase-decimal-decimal
 * @param {Array} x - the input collection (singleton).
 * @param {number|FP_Decimal} base - the logarithm base.
 * @returns {FP_Decimal|Array|null} the logarithm, null if it is
 *   undefined, or an empty array if the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.log = function(x, base){
  const ctx = this;
  return callSingletonMethod(x, (num) => {
    if (num instanceof FP_Decimal) {
      return num.log(base);
    }
    const typeOfNum = typeof num;
    if (typeOfNum === 'number' || typeOfNum === 'bigint') {
      return ctx.getDecimal(num).log(base);
    }
    throw unexpectedTypeError("a number", x);
  }, "a number");
};


/**
 * Implements the FHIRPath `power(exponent)` function.
 * Returns the input value raised to the given exponent.
 * Supports FP_Decimal, numbers, and BigInt.
 * See https://hl7.org/fhirpath/#powerexponent-integer-decimal
 * @param {Array} x - the input collection (singleton).
 * @param {number|FP_Decimal} exponent - the exponent to raise the value to.
 * @returns {FP_Decimal|Array|null} the result of x^exponent, null if the
 *   result cannot be represented, or an empty array if the input is empty or
 *   null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.power = function(x, exponent){
  const ctx = this;
  return callSingletonMethod(x, (num) => {
    if (num instanceof FP_Decimal) {
      return num.power(exponent);
    }
    const typeOfNum = typeof num;
    if (typeOfNum === 'number' || typeOfNum === 'bigint') {
      return ctx.getDecimal(num).power(exponent);
    }
    throw unexpectedTypeError("a number", x);
  }, "a number");
};


/**
 * Implements the FHIRPath `round(precision)` function.
 * Rounds the input value to the specified number of decimal places.
 * Supports FP_Type instances (e.g. FP_Decimal, FP_Quantity), numbers,
 * and BigInt.
 * See https://hl7.org/fhirpath/#roundprecision-integer-decimal
 * @param {Array} x - the input collection (singleton).
 * @param {number|FP_Decimal|Array} [precision] - the number of decimal places
 *   to round to (an integer, validated by the `Integer` singleton
 *   evaluation); an empty collection means 0.
 * @returns {number|FP_Type|Array} the rounded value, or an empty array if
 *   the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 * @throws {RangeError} if the precision is negative.
 */
engine.round = function(x, precision){
  const ctx = this;
  precision = Array.isArray(precision) ? undefined :
    normalizePrecision(precision);
  return callSingletonMethod(x, (val) => {
    if (val instanceof FP_Type) {
      return val.round(precision);
    }
    const typeOfNum = typeof val;
    if (typeOfNum === 'number' || typeOfNum === 'bigint') {
      return ctx.getDecimal(val).round(precision);
    }
    throw unexpectedTypeError("a number or a Quantity", x);
  }, "a number or a Quantity");
};


/**
 * Implements the FHIRPath `sqrt()` function.
 * Returns the square root of the input value.
 * Supports FP_Decimal, numbers, and BigInt.
 * See https://hl7.org/fhirpath/#sqrt-decimal
 * @param {Array} x - the input collection (singleton).
 * @returns {FP_Decimal|Array} the square root, or an empty array if
 *   the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.sqrt = function(x){
  const ctx = this;
  return callSingletonMethod(x, (num) => {
    if (num instanceof FP_Decimal) {
      return num.sqrt();
    }
    const typeOfNum = typeof num;
    if (typeOfNum === 'number' || typeOfNum === 'bigint') {
      return ctx.getDecimal(num).sqrt();
    }
    throw unexpectedTypeError("a number", x);
  }, "a number");
};


/**
 * Implements the FHIRPath `truncate()` function.
 * Returns the integer part of the input value by removing any fractional
 * digits. Supports numbers, BigInt, and FP_Type instances (e.g. FP_Decimal,
 * FP_Quantity).
 * See https://hl7.org/fhirpath/#truncate-integer
 * @param {Array} x - the input collection (singleton).
 * @returns {number|FP_Type|Array} the truncated value, or an empty array if
 *   the input is empty or null.
 * @throws {Error} if the input is not a singleton or not a numeric type.
 */
engine.truncate = function(x){
  const ctx = this;
  return callSingletonMethod(x, (num) => {
    if (num instanceof FP_Type) {
      return num.truncate();
    }
    const typeOfNum = typeof num;
    if (typeOfNum === 'number' || typeOfNum === 'bigint') {
      return ctx.getDecimal(num).truncate();
    }
    throw unexpectedTypeError("a number or a Quantity", x);
  }, "a number or a Quantity");
};


/**
 * Implements the FHIRPath `lowBoundary([precision])` function.
 * Returns the least possible Decimal, Date, DateTime, or Time value of the
 * singleton input at the requested precision.
 * See https://build.fhir.org/ig/HL7/FHIRPath/en/#lowboundaryprecision-integer-decimal--date--datetime--time
 * @param {Array} x - the input collection (singleton).
 * @param {number|FP_Decimal} [precision] - requested precision.
 * @returns {FP_Type|Array|null} the low boundary, empty collection, or null.
 * @throws {Error} if the input is not a singleton or not a supported type.
 */
engine.lowBoundary = function(x, precision) {
  return boundary(this, x, precision, 'lowBoundary');
};


/**
 * Implements the FHIRPath `highBoundary([precision])` function.
 * Returns the greatest possible Decimal, Date, DateTime, or Time value of the
 * singleton input at the requested precision.
 * See https://build.fhir.org/ig/HL7/FHIRPath/en/#highboundaryprecision-integer-decimal--date--datetime--time
 * @param {Array} x - the input collection (singleton).
 * @param {number|FP_Decimal} [precision] - requested precision.
 * @returns {FP_Type|Array|null} the high boundary, empty collection, or null.
 * @throws {Error} if the input is not a singleton or not a supported type.
 */
engine.highBoundary = function(x, precision) {
  return boundary(this, x, precision, 'highBoundary');
};

module.exports = engine;
