const fhirpath = require('../src/fhirpath');
const r4_model = require('../fhir-context/r4');
const r5_model = require('../fhir-context/r5');
const _ = require('lodash');
const {
  FP_DateTime, FP_Quantity, FP_Decimal_Native, FP_Decimal_Precise,
  ResourceNode, DecimalConversionError
} = require('../src/types');
const util = require('../src/utilities');

const observationResource = require('./resources/r4/observation-example.json');
const input = {
  get questionnairePartExample() {
    // Clone input file contents to avoid one test affecting another
    return _.cloneDeep(
      require('../test/resources/r4/questionnaire-part-example.json')
    );
  },

  get questionnaireResponseExample() {
    // Clone input file contents to avoid one test affecting another
    return _.cloneDeep(
      require('../test/resources/r4/questionnaire-response-example.json')
    );
  },

  get quantityExample() {
    // Clone input file contents to avoid one test affecting another
    return _.cloneDeep(
      require('../test/resources/r4/quantity-example.json')
    );
  }
}

describe('compile', () => {
  it('should accept a model object', () => {
    let f = fhirpath.compile('Observation.value', r4_model);
    expect(f({resourceType: "Observation", valueString: "high"})).toStrictEqual(["high"]);
  });

  it('should accept a part of a resource', () => {
    let f = fhirpath.compile({
      base: 'QuestionnaireResponse.item[0].item[1].item[2].item[4]',
      expression: 'answer.value.toString()'
    }, r4_model);
    expect(f(input.questionnairePartExample))
      .toStrictEqual(["2 'a'"]);
  });

  it('should accept a resource as a environment variable', () => {
    let f = fhirpath.compile(
      '%resource.descendants().where(linkId = \'answersFromParentQR\').answer.value',
      r4_model
    );
    expect(f({}, {resource: input.questionnaireResponseExample}))
      .toStrictEqual(['Blue', 'Green']);
  });

  it('should evaluate type() on a part of a resource', () => {
    let f = fhirpath.compile({
      base: 'QuestionnaireResponse.item',
      expression: 'type().name'
    }, r4_model);
    expect(f(input.questionnairePartExample))
      .toStrictEqual(['BackboneElement']);
  });

  it('should return a function that accepts a context hash', () => {
    let f = fhirpath.compile('%a + 2');
    expect(f({}, {a: 1})).toStrictEqual([3]);
  });

  it('should apply the FHIR model for a part of the resource placed in the context variable', () => {
    const getPartOfResource = fhirpath.compile(
      "QuestionnaireResponse.item.where(linkId = \'2\')",
      r4_model
    );
    const partOfResource = getPartOfResource(input.quantityExample);
    let execExpression = fhirpath.compile(
      "%partOfResource.answer.value = 3 minutes",
      r4_model
    );
    let result = execExpression({}, {partOfResource});
    expect(result).toStrictEqual([true]);
  });

  it('should resolve values which have internal data types to strings by default', () => {
    let f = fhirpath.compile('@2018-02-18T12:23:45-05:00');
    expect(f({})).toStrictEqual(['2018-02-18T12:23:45-05:00']);

    f = fhirpath.compile("2.0 'cm'");
    expect(f({})).toStrictEqual(["2.0 'cm'"]);
  });

  it('should not resolve values which have internal data types to strings when options.resolveInternalTypes is false', () => {
    let f = fhirpath.compile(
      '@2018-02-18T12:23:45-05:00',
      null,
      {resolveInternalTypes: false}
    );
    let r = f({});
    expect(r).toStrictEqual([FP_DateTime.checkString(r[0].ctx, '2018-02-18T12:23:45-05:00')]);

    f = fhirpath.compile(
      "2.0 'cm'",
      null,
      {resolveInternalTypes: false}
    );
    r = f({});
    expect(r).toStrictEqual([new FP_Quantity(r[0].ctx, '2.0', "'cm'")]);
  });
});

describe('evaluate', () => {
  it('should apply the FHIR model for a part of the resource placed in the context variable (with MemberInvocation)', () => {
    const partOfResource = fhirpath.evaluate(
      input.quantityExample,
      'QuestionnaireResponse.item.where(linkId = \'2\')'
    );
    let result = fhirpath.evaluate(
      {},
      "%partOfResource.answer.value = 3 minutes",
      {partOfResource},
      r4_model
    );
    expect(result).toStrictEqual([true]);
  });

  it('should apply the FHIR model for a part of the resource placed in the context variable (without MemberInvocation)', () => {
    const partOfResource = fhirpath.evaluate(
      input.quantityExample,
      "QuestionnaireResponse.item.where(linkId = '2').answer.value",
      null,
      r4_model
    );
    let result = fhirpath.evaluate(
      {},
      "%partOfResource.toQuantity('s').value",
      {partOfResource},
      r4_model
    );
    expect(result).toStrictEqual([180]);
  });

  it('should not change the context variable during expression evaluation', () => {
    const someVar = fhirpath.evaluate(
      input.quantityExample,
      'QuestionnaireResponse'
    );
    const someVarOrig = _.cloneDeep(someVar);
    let result = fhirpath.evaluate(
      {},
      "%someVar.repeat(item).linkId",
      {someVar},
      r4_model
    );
    expect(result).toEqual(['1', '2', '3', '4']);
    expect(someVar).toStrictEqual(someVarOrig);
  });

  it('should resolve values which have internal data types to strings by default', () => {
    expect(
      fhirpath.evaluate({}, '@2018-02-18T12:23:45-05:00')
    ).toStrictEqual(['2018-02-18T12:23:45-05:00']);

    expect(
      fhirpath.evaluate({}, "2.0 'cm'")
    ).toStrictEqual(["2.0 'cm'"]);
  });

  it('should not resolve values which have internal data types to strings when options.resolveInternalTypes is false', () => {
    let r = fhirpath.evaluate( {}, '@2018-02-18T12:23:45-05:00', null, null,
      { resolveInternalTypes: false });
    expect(r).toStrictEqual([FP_DateTime.checkString(r[0].ctx, '2018-02-18T12:23:45-05:00')]);

    r = fhirpath.evaluate( {}, "2.0 'cm'", null, null,
      { resolveInternalTypes: false });
    expect(r).toStrictEqual([new FP_Quantity(r[0].ctx, '2.0', "'cm'")]);
  });

  it('should preserve ResourceNode results when options.resolveInternalTypes is false', () => {
    const r = fhirpath.evaluate(
      input.quantityExample,
      "QuestionnaireResponse.item.where(linkId = '2')",
      null,
      r4_model,
      { resolveInternalTypes: false }
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toBeInstanceOf(ResourceNode);
    expect(r[0].fullPropertyName()).toBe('QuestionnaireResponse.item[1]');
  });

  it('should preserve unresolved metadata-only primitive ResourceNodes', () => {
    const patient = {
      resourceType: 'Patient',
      _birthDate: { id: 'bd1' },
      name: [{
        given: ['Ann'],
        _given: [null, { id: 'g2' }]
      }]
    };

    const birthDate = fhirpath.evaluate(
      patient,
      'Patient.birthDate',
      null,
      r4_model,
      { resolveInternalTypes: false }
    );

    expect(birthDate).toHaveLength(1);
    expect(birthDate[0]).toBeInstanceOf(ResourceNode);
    expect(birthDate[0].data).toBeUndefined();
    expect(birthDate[0]._data).toStrictEqual({ id: 'bd1' });
    expect(birthDate[0].fullPropertyName()).toBe('Patient.birthDate');

    const given = fhirpath.evaluate(
      patient,
      'Patient.name.given',
      null,
      r4_model,
      { resolveInternalTypes: false }
    );

    expect(given).toHaveLength(2);
    expect(given[1]).toBeInstanceOf(ResourceNode);
    expect(given[1].data).toBeNull();
    expect(given[1]._data).toStrictEqual({ id: 'g2' });
    expect(given[1].fullPropertyName()).toBe('Patient.name[0].given[1]');
  });

  it('should preserve unresolved metadata-only integer64 ResourceNodes', () => {
    const patient = {
      resourceType: 'Patient',
      extension: [{
        url: 'http://example.org/fhir/StructureDefinition/integer64',
        _valueInteger64: { id: 'v64' }
      }]
    };

    const value = fhirpath.evaluate(
      patient,
      'Patient.extension.value',
      null,
      r5_model,
      { resolveInternalTypes: false }
    );

    expect(value).toHaveLength(1);
    expect(value[0]).toBeInstanceOf(ResourceNode);
    expect(value[0].data).toBeNull();
    expect(value[0]._data).toStrictEqual({ id: 'v64' });
    expect(value[0].fullPropertyName()).toBe('Patient.extension[0].value');

    expect(fhirpath.evaluate(
      patient,
      'Patient.extension.value',
      null,
      r5_model
    )).toStrictEqual([]);
  });

  it('should return [] for extension(url) when url is an empty string', () => {
    const resource = {
      resourceType: 'Patient',
      extension: [
        {
          url: 'http://example.org/StructureDefinition/some-extension',
          valueString: 'some value'
        }
      ]
    };
    const r = fhirpath.evaluate(
      resource,
      "Patient.extension('')",
      null,
      r4_model
    );
    expect(r).toStrictEqual([]);
  });

  it.each([['without a model', null], ['with a model', r4_model]])(
    'should find extensions on an untyped root %s', (label, model) => {
      const resource = {
        extension: [{
          url: 'find-me',
          extension: [{
            url: 'inner-1',
            valueString: 'test-1'
          }]
        }]
      };

      const shortcutResult = fhirpath.evaluate(
        resource,
        "extension('find-me')",
        null,
        model
      );
      const explicitResult = fhirpath.evaluate(
        resource,
        "extension.where(url = 'find-me')",
        null,
        model
      );

      expect(shortcutResult).toStrictEqual(explicitResult);
      expect(shortcutResult).toStrictEqual(resource.extension);
    });

  it('should serialize ResourceNode string values without double-encoding', () => {
    const r = fhirpath.evaluate(
      input.quantityExample,
      "QuestionnaireResponse.item.where(linkId = '2').linkId",
      null,
      r4_model,
      { resolveInternalTypes: false }
    );
    expect(r[0]).toBeInstanceOf(ResourceNode);
    expect(JSON.stringify(r)).toBe('["2"]');
  });

  it('should serialize ResourceNode object values as JSON objects', () => {
    const r = fhirpath.evaluate(
      input.quantityExample,
      "QuestionnaireResponse.item.where(linkId = '2')",
      null,
      r4_model,
      { resolveInternalTypes: false }
    );
    expect(r[0]).toBeInstanceOf(ResourceNode);
    expect(JSON.stringify(r)).toContain('"linkId":"2"');
    expect(JSON.stringify(r)).not.toContain('\\"linkId\\"');
  });

  it('should serialize ResourceNode integer64 values without throwing', () => {
    const node = new ResourceNode(
      { getDecimal: FP_Decimal_Native.getDecimal, model: null },
      '9007199254740993',
      null,
      'Observation.value',
      null,
      'integer64'
    );
    expect(JSON.stringify([node])).toBe('["9007199254740993"]');
  });

  it('should support providing a custom function to "trace"', () => {
    var traceobj = null;
    var tracelabel = null;
    const result = fhirpath.evaluate(
      {},
      "'stringdata'.trace('blah')",
      null,
      null,
      { traceFn: (data, label) => { tracelabel = label; traceobj = data;} });
    expect(result).toStrictEqual(['stringdata']);
    expect(tracelabel).toStrictEqual('blah');
    expect(traceobj).toStrictEqual(['stringdata']);
  });
});

describe('resolveInternalTypes', () => {
  it('should resolve values which have internal data types to strings', () => {
    expect(
      fhirpath.resolveInternalTypes([
        new FP_DateTime(null, '2020-02-18T12:23:45-05:00'),
        new FP_Quantity({getDecimal: FP_Decimal_Native.getDecimal}, 1, "'cm'")
      ])
    ).toStrictEqual([
      '2020-02-18T12:23:45-05:00',
      "1 'cm'"
    ]);
  });

  it('should resolve FP_Type values using toJSON()', () => {
    const raw = fhirpath.evaluate(
      {},
      "1 + 2",
      null,
      r4_model,
      { resolveInternalTypes: false }
    );

    const resolved = fhirpath.resolveInternalTypes(raw);
    expect(resolved[0]).toBe(3);
  });

  it('should resolve BigInt values to strings', () => {
    const raw = [
      1n,
      { value: 9007199254740993n }
    ];

    const resolved = fhirpath.resolveInternalTypes(raw);

    expect(resolved).not.toBe(raw);
    expect(resolved[1]).not.toBe(raw[1]);
    expect(resolved).toStrictEqual([
      '1',
      { value: '9007199254740993' }
    ]);
    expect(raw[0]).toBe(1n);
    expect(raw[1].value).toBe(9007199254740993n);
  });

  it('should preserve direct nullish scalar values while resolving internal types', () => {
    expect(fhirpath.resolveInternalTypes(null)).toBeNull();
    expect(fhirpath.resolveInternalTypes(undefined)).toBeUndefined();
  });

  it('should compact nullish array entries while resolving internal types', () => {
    const nested = {
      a: null,
      b: new FP_DateTime(null, '2020-02-18T12:23:45-05:00')
    };
    const raw = [
      null,
      'x',
      undefined,
      nested
    ];

    const resolved = fhirpath.resolveInternalTypes(raw);

    expect(resolved).not.toBe(raw);
    expect(resolved[1]).not.toBe(nested);
    expect(resolved).toStrictEqual([
      'x',
      {
        a: null,
        b: '2020-02-18T12:23:45-05:00'
      }
    ]);
    expect(raw).toHaveLength(4);
    expect(raw[0]).toBeNull();
    expect(raw[2]).toBeUndefined();
    expect(raw[3]).toBe(nested);
    expect(raw[3].b).toBeInstanceOf(FP_DateTime);
  });

  it('should preserve null placeholders in nested primitive arrays', () => {
    const patient = {
      resourceType: 'Patient',
      name: [{
        // The second "given" has no value, only sibling "_"-metadata; the null
        // placeholder keeps "given" index-aligned with "_given".
        given: ['John', null],
        _given: [null, { id: 'ext-2' }]
      }]
    };

    const raw = fhirpath.evaluate(
      patient,
      'Patient.name',
      null,
      r4_model,
      { resolveInternalTypes: false }
    );
    const resolved = fhirpath.resolveInternalTypes(raw);

    // Nested value/"_"-metadata arrays must stay aligned (the null placeholder
    // is not stripped from arrays nested inside a resolved object).
    expect(resolved).toStrictEqual([{
      given: ['John', null],
      _given: [null, { id: 'ext-2' }]
    }]);
    // The manually resolved output matches the default resolved output.
    expect(JSON.stringify(resolved)).toBe(JSON.stringify(
      fhirpath.evaluate(patient, 'Patient.name', null, r4_model)
    ));
  });

  it('should return dense arrays without custom array properties', () => {
    const raw = [];
    raw[1] = 'x';
    raw[3] = new FP_DateTime(null, '2020-02-18');
    raw.custom = 'ignored';
    Object.defineProperty(raw, '__path__', {
      value: { path: 'Patient.name.given' }
    });

    const resolved = fhirpath.resolveInternalTypes(raw);

    expect(resolved).not.toBe(raw);
    expect(resolved).toStrictEqual(['x', '2020-02-18']);
    expect(resolved).toHaveLength(2);
    expect(resolved.custom).toBeUndefined();
    expect(resolved.__path__).toBe(raw.__path__);
    expect(raw).toHaveLength(4);
    expect(0 in raw).toBe(false);
    expect(raw.custom).toBe('ignored');
  });

  it('should drop metadata-only primitive ResourceNodes while resolving raw arrays', () => {
    const patient = {
      resourceType: 'Patient',
      _birthDate: { id: 'bd1' },
      name: [{
        given: ['Ann'],
        _given: [null, { id: 'g2' }]
      }]
    };
    const birthDateRaw = fhirpath.evaluate(
      patient,
      'Patient.birthDate',
      null,
      r4_model,
      { resolveInternalTypes: false }
    );
    const givenRaw = fhirpath.evaluate(
      patient,
      'Patient.name.given',
      null,
      r4_model,
      { resolveInternalTypes: false }
    );

    const birthDateResolved = fhirpath.resolveInternalTypes(birthDateRaw);
    expect(birthDateResolved).not.toBe(birthDateRaw);
    expect(birthDateResolved).toStrictEqual([]);
    expect(birthDateRaw).toHaveLength(1);
    expect(birthDateRaw[0]).toBeInstanceOf(ResourceNode);
    expect(fhirpath.evaluate(
      patient,
      'Patient.birthDate',
      null,
      r4_model
    )).toStrictEqual([]);

    const givenResolved = fhirpath.resolveInternalTypes(givenRaw);
    expect(givenResolved).not.toBe(givenRaw);
    expect(givenResolved).toStrictEqual(['Ann']);
    expect(givenRaw).toHaveLength(2);
    expect(givenRaw[0]).toBeInstanceOf(ResourceNode);
    expect(givenRaw[1]).toBeInstanceOf(ResourceNode);
    expect(fhirpath.evaluate(
      patient,
      'Patient.name.given',
      null,
      r4_model
    )).toStrictEqual(['Ann']);
  });

  it('should resolve ResourceNode values returned by evaluate when options.resolveInternalTypes is false', () => {
    const raw = fhirpath.evaluate(
      input.quantityExample,
      "QuestionnaireResponse.item.where(linkId = '2')",
      null,
      r4_model,
      { resolveInternalTypes: false }
    );
    expect(raw[0]).toBeInstanceOf(ResourceNode);

    const resolved = fhirpath.resolveInternalTypes(raw);
    expect(resolved).not.toBe(raw);
    expect(raw[0]).toBeInstanceOf(ResourceNode);
    expect(resolved[0]).not.toBe(raw[0].data);
    expect(resolved[0]).not.toBeInstanceOf(ResourceNode);
    expect(resolved[0].linkId).toBe('2');
    expect(resolved[0].__path__.path).toBe('QuestionnaireResponse.item');
  });

  it('should copy objects while resolving internal types', () => {
    const raw = {
      a: null,
      b: new FP_DateTime(null, '2020-02-18T12:23:45-05:00')
    };
    Object.defineProperty(raw, '__path__', {
      value: { path: 'Patient.birthDate' }
    });

    const resolved = fhirpath.resolveInternalTypes(raw);

    expect(resolved).not.toBe(raw);
    expect(resolved.__path__).toBe(raw.__path__);
    expect(resolved).toStrictEqual({
      a: null,
      b: '2020-02-18T12:23:45-05:00'
    });
    expect(raw).toStrictEqual({
      a: null,
      b: raw.b
    });
    expect(raw.b).toBeInstanceOf(FP_DateTime);
  });

  it('should drop an own __proto__ key while resolving internal types', () => {
    // JSON.parse creates an own enumerable "__proto__" data property (unlike
    // an object literal, whose "__proto__" would invoke the prototype setter).
    const raw = JSON.parse('{"a": 1, "__proto__": {"polluted": true}}');
    raw.b = new FP_DateTime(null, '2020-02-18');

    const resolved = fhirpath.resolveInternalTypes(raw);

    // The "__proto__" key is dropped rather than re-pointing the copy's
    // prototype, so the output stays a plain object with an unchanged
    // prototype and no injected members.
    expect(resolved).not.toBe(raw);
    expect(Object.getPrototypeOf(resolved)).toBe(Object.prototype);
    const hasOwnProto =
      Object.prototype.hasOwnProperty.call(resolved, '__proto__');
    expect(hasOwnProto).toBe(false);
    expect(resolved.polluted).toBeUndefined();
    expect(resolved).toStrictEqual({ a: 1, b: '2020-02-18' });
    // No global prototype pollution.
    expect({}.polluted).toBeUndefined();
  });

  it('should let ResourceNode path metadata override wrapped data metadata', () => {
    const wrapped = { value: 'x' };
    Object.defineProperty(wrapped, '__path__', {
      value: { path: 'Original.path' }
    });
    const node = new ResourceNode(
      { getDecimal: FP_Decimal_Native.getDecimal, model: null },
      wrapped,
      null,
      'Wrapper.path',
      null,
      'WrapperType'
    );

    const resolved = fhirpath.resolveInternalTypes(node);

    expect(resolved).not.toBe(wrapped);
    expect(resolved).toStrictEqual({ value: 'x' });
    expect(resolved.__path__.path).toBe('Wrapper.path');
    expect(wrapped.__path__.path).toBe('Original.path');
  });

  it('should not attach path metadata to non-plain object instances', () => {
    class CustomValue {
      constructor() {
        this.value = new FP_DateTime(null, '2020-02-18');
      }
    }
    const wrapped = new CustomValue();
    const node = new ResourceNode(
      { getDecimal: FP_Decimal_Native.getDecimal, model: null },
      wrapped,
      null,
      'Wrapper.path',
      null,
      'WrapperType'
    );

    const resolved = fhirpath.resolveInternalTypes(node);

    expect(resolved).toBe(wrapped);
    expect(resolved.__path__).toBeUndefined();
    expect(resolved.value).toBeInstanceOf(FP_DateTime);
  });

  it('should not attach path metadata to nested objects inside a top-level item', () => {
    const nested = { value: new FP_DateTime(null, '2020-02-18') };
    Object.defineProperty(nested, '__path__', {
      value: { path: 'Nested.path' }
    });
    const raw = { nested };
    Object.defineProperty(raw, '__path__', {
      value: { path: 'Top.path' }
    });

    const resolved = fhirpath.resolveInternalTypes(raw);

    expect(resolved).not.toBe(raw);
    expect(resolved.__path__.path).toBe('Top.path');
    expect(resolved.nested).not.toBe(nested);
    expect(resolved.nested.__path__).toBeUndefined();
    expect(resolved.nested).toStrictEqual({ value: '2020-02-18' });
    expect(nested.__path__.path).toBe('Nested.path');
  });

  it('should not attach path metadata to nested arrays inside a top-level item', () => {
    const nestedArray = [new FP_DateTime(null, '2020-02-18')];
    Object.defineProperty(nestedArray, '__path__', {
      value: { path: 'Nested.array' }
    });
    const raw = [{ items: nestedArray }];

    const resolved = fhirpath.resolveInternalTypes(raw);

    expect(resolved[0].__path__).toBeUndefined();
    expect(resolved[0].items).not.toBe(nestedArray);
    expect(resolved[0].items.__path__).toBeUndefined();
    expect(resolved[0].items).toStrictEqual(['2020-02-18']);
  });
});

describe('types', () => {
  it('should return correct types for simple System primitive data types', () => {
    const value = fhirpath.evaluate(
      {},
      "true.combine(1).combine(2.5).combine('abc')",
      {},
      null,
      { resolveInternalTypes: false }
    );
    expect(
      fhirpath.types(value)
    ).toStrictEqual([
      'System.Boolean', 'System.Integer', 'System.Decimal', 'System.String'
    ]);
  });

  it('should return correct types for simple FHIR primitive data types', () => {
    const value = fhirpath.evaluate(
      observationResource,
      'Observation.status.combine(Observation.effectiveDateTime).combine(Observation.valueQuantity.value)',
      {},
      r4_model,
      { resolveInternalTypes: false }
    );
    expect(
      fhirpath.types(value)
    ).toStrictEqual([
      'FHIR.code', 'FHIR.dateTime', 'FHIR.decimal'
    ]);
  });

  it('should return the type of each element in FHIRPath result', () => {
    let value = fhirpath.evaluate(
      input.quantityExample,
      'QuestionnaireResponse.item.answer.value.combine(today())',
      {}, r4_model, {resolveInternalTypes: false}
    );
    expect(
      fhirpath.types(value)
    ).toStrictEqual([
      'FHIR.Quantity', 'FHIR.Quantity', 'FHIR.Quantity', 'FHIR.Quantity', 'System.Date'
    ]);
  });

  it('should allow root type name in expression prefix', () => {
    let partOfResource = fhirpath.evaluate(
      observationResource,
      "Observation.code.coding",
      {},
      r4_model
    );

    expect(fhirpath.evaluate(partOfResource, "code", {}, r4_model)).toStrictEqual(["29463-7", "3141-9", "27113001", "body-weight"]);
    expect(fhirpath.evaluate(partOfResource, "Coding.code", {}, r4_model)).toStrictEqual(["29463-7", "3141-9", "27113001", "body-weight"]);
    expect(fhirpath.evaluate(partOfResource, "select(Coding.code)", {}, r4_model)).toStrictEqual(["29463-7", "3141-9", "27113001", "body-weight"]);
  });
});

describe('evaluate type() on a FHIRPath evaluation result', () => {
  it('should return the type of each element in FHIRPath result', () => {
    let value = fhirpath.evaluate(
      input.quantityExample,
      'QuestionnaireResponse.item.answer.value.combine(today())',
      {}, r4_model, {resolveInternalTypes: false}
    );
    expect(
      fhirpath.evaluate(value, '%context.type().namespace', {}, r4_model)
    ).toStrictEqual([
      'FHIR', 'FHIR', 'FHIR', 'FHIR', 'System'
    ]);
    expect(
      fhirpath.evaluate(value, '%context.type().name', {}, r4_model)
    ).toStrictEqual([
      'Quantity', 'Quantity', 'Quantity', 'Quantity', 'Date'
    ]);
  });

  it('should return the type of sub-items of FHIRPath result', () => {
    let value = fhirpath.evaluate(
      input.quantityExample,
      'QuestionnaireResponse.item.answer.combine(today())',
      {}, r4_model, {resolveInternalTypes: false}
    );
    expect(
      fhirpath.evaluate(value, "%context.select(iif(value.exists(), value.type().namespace, $this.type().namespace))", {}, r4_model)
    ).toStrictEqual([
      'FHIR', 'FHIR', 'FHIR', 'FHIR', 'System'
    ]);
    expect(
      fhirpath.evaluate(value, "%context.select(iif(value.exists(), value.type().name, $this.type().name))", {}, r4_model)
    ).toStrictEqual([
      'Quantity', 'Quantity', 'Quantity', 'Quantity', 'Date'
    ]);
  });

  it('should not change the context input parameter containing environment variables', () => {
    const originalVars = {a: 'abc'};
    const vars = _.cloneDeep(originalVars);
    expect(fhirpath.evaluate(
      {},
      '%a = \'abc\'',
      vars
    )).toStrictEqual([true]);
    expect(originalVars).toStrictEqual(vars);
  })
});

describe('evaluate environment variables', () => {
  it('context can be immutable', () => {
    const vars = Object.freeze({a: 'abc', b: 'def'});
    expect(fhirpath.evaluate(
      {},
      '%a = \'abc\'',
      vars
    )).toStrictEqual([true]);
  })

  it('context can be immutable when new variables are defined', () => {
    const vars = Object.freeze({a: 'abc'});
    expect(fhirpath.evaluate(
      {},
      "%a.defineVariable('b')",
      vars
    )).toStrictEqual(['abc']);
  });
  it('variables are only read when needed', () => {
    const vars = {
      get a() { return 'abc'; },
      get b() { throw new Error('b should not be read'); }
    };
    expect(fhirpath.evaluate(
      {},
      '%a = \'abc\'',
      vars
    )).toStrictEqual([true]);
  })
});


describe('FP_Decimal in evaluate', () => {
  const { FP_Decimal } = fhirpath;

  it('should preserve precise decimal values in a resource', () => {
    const resource = {
      resourceType: 'Observation',
      valueQuantity: {
        value: FP_Decimal.getDecimal('12345678901234567890.12345678'),
        system: 'http://unitsofmeasure.org',
        code: 'mg'
      }
    };
    const result = fhirpath.evaluate(
      resource,
      'Observation.value.value',
      null,
      r4_model,
      { preciseMath: true, keepDecimalTypes: true }
    );
    expect(result[0] instanceof FP_Decimal).toBe(true);
    expect(result[0].toString()).toBe('12345678901234567890.12345678');
  });


  it('should correctly handle FP_Decimal in quantity expressions', () => {
    const resource = {
      resourceType: 'Observation',
      valueQuantity: {
        value: FP_Decimal.getDecimal('0.1'),
        system: 'http://unitsofmeasure.org',
        code: 'kg'
      }
    };
    const result = fhirpath.evaluate(
      resource,
      "Observation.value + 0.2 'kg'",
      null,
      r4_model,
      { preciseMath: true }
    );
    expect(result[0].toString()).toBe("0.3 'kg'");
  });

});


describe('util.splitCanonicalUrl', () => {

  it('splits a versioned canonical into url and version', () => {
    expect(util.splitCanonicalUrl('http://example.org/vs|2.0.0'))
      .toStrictEqual({url: 'http://example.org/vs', version: '2.0.0'});
  });


  it('returns only the url for an unversioned canonical', () => {
    expect(util.splitCanonicalUrl('http://example.org/vs'))
      .toStrictEqual({url: 'http://example.org/vs'});
  });


  it('emits url before version so the query is url=...&version=...', () => {
    const params = new URLSearchParams(
      util.splitCanonicalUrl('https://example.org/vs|1.0')
    ).toString();
    expect(params).toBe('url=https%3A%2F%2Fexample.org%2Fvs&version=1.0');
  });


  it('splits a versioned non-http(s) absolute URI (urn:oid)', () => {
    expect(util.splitCanonicalUrl('urn:oid:1.2.3|2026'))
      .toStrictEqual({url: 'urn:oid:1.2.3', version: '2026'});
  });


  it('returns only the url for an unversioned non-http(s) absolute URI', () => {
    expect(util.splitCanonicalUrl('urn:oid:1.2.3'))
      .toStrictEqual({url: 'urn:oid:1.2.3'});
  });


  it('splits a versioned urn:uuid absolute URI', () => {
    expect(util.splitCanonicalUrl(
      'urn:uuid:53fefa32-fcbb-4ff8-8a92-55ee120877b7|1.0'
    )).toStrictEqual({
      url: 'urn:uuid:53fefa32-fcbb-4ff8-8a92-55ee120877b7', version: '1.0'
    });
  });


  it('emits url before version for a urn so the query is url=...&version=...',
    () => {
      const params = new URLSearchParams(
        util.splitCanonicalUrl('urn:oid:1.2.3|2026')
      ).toString();
      expect(params).toBe('url=urn%3Aoid%3A1.2.3&version=2026');
    });


  it('returns the value unchanged for a relative reference', () => {
    expect(util.splitCanonicalUrl('ValueSet/123'))
      .toStrictEqual({url: 'ValueSet/123'});
  });

});


describe('iif() input validation', () => {

  it('reports the size of a multi-item root input without its content',
    () => {
      const resources = [
        {resourceType: 'Patient', id: 'secret-1'},
        {resourceType: 'Patient', id: 'secret-2'}
      ];
      expect(() => fhirpath.evaluate(resources, "iif(true, 'a')", null,
        r4_model)).toThrow(new Error('iif: Expected the input collection ' +
        'to contain at most one item, but got 2 items'));
    });


  it('reports the size of a multi-item criterion without its content', () => {
    expect(() => fhirpath.evaluate({}, "iif('x1' | 'x2', 'a')"))
      .toThrow(new Error('Unexpected collection of 2 items; ' +
        'expected singleton of type Boolean'));
  });

});


describe('Errors for multi-item collections', () => {
  const patient = {
    resourceType: 'Patient',
    name: [{given: ['secret-1']}, {given: ['secret-2']}]
  };

  it.each([
    ['Patient.name.given.round()', 'Unexpected collection of 2 items; ' +
      'expected a number or a Quantity'],
    ["'a' contains Patient.name.given",
      'Expected singleton on right side of contains, got 2 items'],
    ["Patient.name.given in ('x' | 'y')",
      'Expected singleton on left side of in, got 2 items'],
    ['Patient.name.given is string',
      "Expected singleton on left side of 'is', got 2 items"],
    ['Patient.name.given as string',
      "Expected singleton on left side of 'as', got 2 items"],
    ['%factory.string(Patient.name.given)', 'Unexpected collection of 2 ' +
      'items as a value for %factory.string(value, extensions)'],
    ["%factory.Extension('u', Patient.name.given)", 'Unexpected collection ' +
      'of 2 items as a value for %factory.Extension(url, value)'],
    ["%factory.Identifier('s', 'v', 'u', Patient.name)", 'Unexpected ' +
      'collection of 2 items as a type for ' +
      '%factory.Identifier(system, value, use, type)'],
    ["%factory.withExtension(Patient.name, 'u', 'v')", 'Unexpected ' +
      'collection of 2 items as an instance for ' +
      '%factory.withExtension(instance, url, value)'],
    ["%factory.withExtension(Patient, 'u', Patient.name.given)", 'Unexpected ' +
      'collection of 2 items as a value for ' +
      '%factory.withExtension(instance, url, value)'],
    ["%factory.withProperty(Patient.name, 'text', 'v')", 'Unexpected ' +
      'collection of 2 items as an instance for ' +
      '%factory.withProperty(instance, name, value)'],
    ["%factory.withProperty(Patient, 'id', Patient.name.given)", 'Unexpected ' +
      'collection of 2 items as a value for ' +
      '%factory.withProperty(instance, name, value)'],
    ["Patient.name.given + 'x'",
      "Cannot apply '+' to collections of 2 and 1 items"],
    ['Patient.name.given - 1',
      "Cannot apply '-' to collections of 2 and 1 items"],
    ['Patient.name.given * 2',
      "Cannot apply '*' to collections of 2 and 1 items"],
    ['1 / Patient.name.given',
      "Cannot apply '/' to collections of 1 and 2 items"]
  ])('%s reports the item count instead of the items', (expr, message) => {
    expect(() => fhirpath.evaluate(patient, expr, null, r4_model))
      .toThrow(new Error(message));
  });


  it.each([
    "Patient.name.given < 'x'",
    "'x' >= Patient.name.given",
    "Patient.name.given.comparable(1 'mg')"
  ])('%s reports the item count instead of the items', (expr) => {
    let error;
    try {
      fhirpath.evaluate(patient, expr, null, r4_model);
    } catch (e) {
      error = e;
    }
    expect(String(error)).toBe('Singleton was expected: ' +
      'Was expecting only one element but got 2 items');
  });

});


describe('Errors for unexpected argument types', () => {
  const patient = {
    resourceType: 'Patient',
    id: 'secret-id',
    name: [{given: ['secret-1']}]
  };

  it.each([
    ["'abc'.substring(Patient)", 'Expected integer, but got FHIR.Patient'],
    ["'abc'.substring(Patient.name)",
      'Expected integer, but got FHIR.HumanName'],
    ["'abc'.substring(Patient.name.given)",
      'Expected integer, but got FHIR.string'],
    ["'abc'.startsWith(1)", 'Expected string, but got System.Integer'],
    ['Patient.abs()',
      'Expected a number or a Quantity, but got FHIR.Patient'],
    ['Patient.name.given.first().sqrt()',
      'Expected a number, but got FHIR.string'],
    ["'a'.lowBoundary()",
      'Expected a Decimal, Date, DateTime, or Time, but got System.String'],
    ["%factory.HumanName('f', Patient.name)",
      'Expected string, but got FHIR.HumanName'],
    ['%factory.Address(Patient.name)',
      'Expected string, but got FHIR.HumanName'],
    ['%factory.CodeableConcept(Patient.name)', 'Unexpected value of type ' +
      'FHIR.HumanName; expected value of type Coding']
  ])('%s reports the type name instead of the value', (expr, message) => {
    expect(() => fhirpath.evaluate(patient, expr, null, r4_model))
      .toThrow(new Error(message));
  });


  it.each([
    ['Patient.name.given.first() > 5', 'InequalityExpression: ' +
      'Type FHIR.string did not match type System.Integer'],
    ['5 > Patient.id', 'InequalityExpression: ' +
      'Type System.Integer did not match type System.String'],
    ["@2020 <= 'secret'", 'InequalityExpression: ' +
      'Type System.Date did not match type System.String'],
    ["5 'mg' < Patient.name.given.first()", 'InequalityExpression: ' +
      'Type System.Quantity did not match type FHIR.string'],
    ["(1 | 'secret').sort()", 'InequalityExpression: ' +
      'Type System.String did not match type System.Integer']
  ])('%s reports the type names instead of the values', (expr, message) => {
    let error;
    try {
      fhirpath.evaluate(patient, expr, null, r4_model);
    } catch (e) {
      error = e;
    }
    expect(String(error)).toBe(message);
  });

});


describe('Errors for empty values in %factory string lists', () => {
  const patient = {
    resourceType: 'Patient',
    name: [{given: [null], _given: [{extension: [{url: 'u',
      valueString: 'secret'}]}]}],
    address: [{line: [null], _line: [{id: 'secret-id'}]}]
  };

  it.each([
    "%factory.HumanName('f', Patient.name.given)",
    '%factory.Address(Patient.address.line)'
  ])('%s reports an empty value', (expr) => {
    expect(() => fhirpath.evaluate(patient, expr, null, r4_model))
      .toThrow(new Error('Expected string, but got an empty value'));
  });

});


describe('Errors for empty %factory values', () => {

  it.each([
    ["%factory.Extension('u', {})", '%factory.Extension(url, value)'],
    ["%factory.withExtension(Patient, 'u', {})",
      '%factory.withExtension(instance, url, value)'],
    ["%factory.withProperty(Patient, 'id', {})",
      '%factory.withProperty(instance, name, value)']
  ])('%s reports an empty collection', (expr, fnSignature) => {
    expect(() => fhirpath.evaluate({resourceType: 'Patient'}, expr, null,
      r4_model)).toThrow(new Error('Unexpected empty collection as a ' +
      'value for ' + fnSignature));
  });

});


describe('Errors for invalid %factory primitive values', () => {
  const patient = {
    resourceType: 'Patient',
    name: [{given: ['secret-1']}]
  };
  const variables = {secret: 'secret value'};

  it.each([
    ['string', 'Patient.name', 'FHIR.HumanName'],
    ['string', "''", 'System.String'],
    ['integer', 'Patient.name.given', 'FHIR.string'],
    ['unsignedInt', '-1', 'System.Integer'],
    ['positiveInt', '0', 'System.Integer'],
    ['integer64', '%secret', 'System.String'],
    ['boolean', '%secret', 'System.String'],
    ['code', "'secret  value'", 'System.String'],
    ['canonical', '%secret', 'System.String'],
    ['uuid', '%secret', 'System.String'],
    ['decimal', '%secret', 'System.String'],
    ['decimal', 'Patient', 'FHIR.Patient'],
    ['decimal', "'NaN'", 'System.String'],
    ['decimal', "'Infinity'", 'System.String'],
    ['decimal', "'0x1F'", 'System.String'],
    ['decimal', "' 1.5 '", 'System.String'],
    ['decimal', "'+1.5'", 'System.String'],
    ['decimal', "'007'", 'System.String']
  ])('%%factory.%s(%s) reports the type name instead of the value',
    (type, arg, typeName) => {
      const expr = `%factory.${type}(${arg})`;
      [false, true].forEach(preciseMath => {
        expect(() => fhirpath.evaluate(patient, expr, variables, r4_model,
          {preciseMath})).toThrow(new Error(`Value of type ${typeName} ` +
          `does not satisfy the constraints of FHIR ${type} for ` +
          `%factory.${type}(value, extensions)`));
      });
    });

});


describe('FP_Decimal conversion errors', () => {
  const secret = 'secret value';

  it.each([
    ['FP_Decimal_Native from a string',
      () => FP_Decimal_Native.getDecimal(secret),
      'Cannot convert string to a decimal'],
    ['FP_Decimal_Native from an object',
      () => FP_Decimal_Native.getDecimal({secret}),
      'Cannot convert object to a decimal'],
    ['FP_Decimal_Native arithmetic with a string',
      () => FP_Decimal_Native.getDecimal(1).plus(secret),
      'Cannot convert string to a number'],
    ['FP_Decimal_Native arithmetic with an object',
      () => FP_Decimal_Native.getDecimal(1).plus({secret}),
      'Cannot convert object to a number'],
    ['FP_Decimal_Precise from a string',
      () => FP_Decimal_Precise.getDecimal(secret),
      'Cannot convert string to a decimal'],
    ['FP_Decimal_Precise from an object',
      () => FP_Decimal_Precise.getDecimal({secret}),
      'Cannot convert object to a decimal'],
    ['FP_Decimal_Precise arithmetic with a string',
      () => FP_Decimal_Precise.getDecimal(1).plus(secret),
      'Cannot convert string to Decimal'],
    ['FP_Decimal_Precise arithmetic with an object',
      () => FP_Decimal_Precise.getDecimal(1).plus({secret}),
      'Cannot convert object to Decimal']
  ])('%s reports the type instead of the value', (_desc, fn, message) => {
    expect(fn).toThrow(DecimalConversionError);
    expect(fn).toThrow(new Error(message));
  });

});


describe('Decimal string conversion parity', () => {
  const decimalClasses = [
    ['FP_Decimal_Native', FP_Decimal_Native],
    ['FP_Decimal_Precise', FP_Decimal_Precise]
  ];
  const invalidStrings = ['NaN', 'Infinity', '-Infinity', '0x1F', '0b11',
    '0o7', '1.', '+.5'];

  describe.each(decimalClasses)('%s', (_name, DecimalClass) => {

    it.each(invalidStrings)('getDecimal(%p) throws a DecimalConversionError',
      (value) => {
        expect(() => DecimalClass.getDecimal(value))
          .toThrow(DecimalConversionError);
      });


    it.each(invalidStrings)('arithmetic with %p throws a ' +
      'DecimalConversionError', (value) => {
      expect(() => DecimalClass.getDecimal(1).plus(value))
        .toThrow(DecimalConversionError);
    });

  });


  it.each([
    "1.0 + '0x10'",
    "'NaN' * 2.0",
    "2.0 - 'Infinity'"
  ])('%s is an error with and without preciseMath', (expr) => {
    [false, true].forEach(preciseMath => {
      expect(() => fhirpath.evaluate({}, expr, null, r4_model,
        {preciseMath})).toThrow();
    });
  });

});


describe('FP_Decimal methods do not accept numeric strings', () => {
  const decimalClasses = [
    ['FP_Decimal_Native', FP_Decimal_Native],
    ['FP_Decimal_Precise', FP_Decimal_Precise]
  ];

  describe.each(decimalClasses)('%s', (_name, DecimalClass) => {

    it.each(['plus', 'minus', 'mul', 'div', 'divToInt', 'mod'])(
      '%s() throws a DecimalConversionError', (method) => {
        expect(() => DecimalClass.getDecimal(1.5)[method]('1.5'))
          .toThrow(DecimalConversionError);
      });


    it('equals() returns undefined', () => {
      expect(DecimalClass.getDecimal(1.5).equals('1.5')).toBeUndefined();
    });


    it('compare() returns null', () => {
      expect(DecimalClass.getDecimal(1.5).compare('1.5')).toBeNull();
    });


    it('equivalentTo() returns false', () => {
      expect(DecimalClass.getDecimal(1.5).equivalentTo('1.5')).toBe(false);
    });


    it.each([
      [1.5, '1.50', true],
      ['1.3', '1.25', true],
      ['1.2', '1.25', false]
    ])('getDecimal(%p).equivalentTo(getDecimal(%p)) returns %p',
      (x, y, expected) => {
        expect(DecimalClass.getDecimal(x)
          .equivalentTo(DecimalClass.getDecimal(y))).toBe(expected);
      });


    it('equivalentTo() accepts a number and a bigint', () => {
      expect(DecimalClass.getDecimal(2).equivalentTo(2)).toBe(true);
      expect(DecimalClass.getDecimal(2).equivalentTo(2n)).toBe(true);
    });


    it.each(decimalClasses)('equivalentTo() accepts an %s', (_name, Other) => {
      expect(DecimalClass.getDecimal(1.5)
        .equivalentTo(Other.getDecimal('1.50'))).toBe(true);
    });

  });

});


describe('FP_Decimal round/power/log arguments', () => {
  const observation = {
    resourceType: 'Observation',
    valueInteger: -123456
  };
  const decimalClasses = [
    ['FP_Decimal_Native', FP_Decimal_Native],
    ['FP_Decimal_Precise', FP_Decimal_Precise]
  ];

  it('FHIRPath round() precision errors do not expose the supplied value',
    () => {
      expect(() => fhirpath.evaluate(observation,
        '1.0.round(Observation.value)', null, r4_model, {preciseMath: true}))
        .toThrow(expect.objectContaining({
          message: expect.not.stringContaining(
            String(observation.valueInteger))
        }));
    });


  describe.each(decimalClasses)('%s', (_name, DecimalClass) => {

    it('round(-1) throws a RangeError', () => {
      expect(() => DecimalClass.getDecimal(1.25).round(-1))
        .toThrow(RangeError);
    });


    it.each([
      [undefined, '1'],
      [0, '1'],
      [1, '1.3'],
      [1e10, '1.25']
    ])('round(%p) returns %p', (precision, expected) => {
      expect(DecimalClass.getDecimal(1.25).round(precision).toString())
        .toBe(expected);
    });


    it.each([
      3, 3n, FP_Decimal_Native.getDecimal(3),
      FP_Decimal_Precise.getDecimal(3)
    ])('power() and log() accept %p', (value) => {
      expect(DecimalClass.getDecimal(2).power(value).toNumber()).toBe(8);
      expect(DecimalClass.getDecimal(9).log(value).toNumber())
        .toBeCloseTo(2, 12);
    });

  });

});
