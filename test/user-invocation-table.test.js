const fhirpath = require('../src/fhirpath');

describe('custom fn to square values', () => {

  it('Can apply custom fn', () => {

    const options = {
      userInvocationTable: {
        pow: {fn: (inputs,exp=2)=>inputs.map(i => Math.pow(i, exp)), arity: {0: [], 1: ["Integer"]}},
      }
    };

    let retrieved = fhirpath.evaluate({"a": [5,6,7]}, "a.pow()", null, null, options);
    expect(retrieved).toEqual([25, 36, 49]);

    retrieved = fhirpath.evaluate({}, "(5 | 6 | 7).pow()", null, null, options);
    expect(retrieved).toEqual([25, 36, 49]);

    retrieved = fhirpath.evaluate({"a": [5,6,7]}, "a.pow(3)", null, null, options);
    expect(retrieved).toEqual([125, 216, 343]);

    retrieved = fhirpath.evaluate({"a": [5,6,7], "b": 3}, "a.pow(%context.b)", null, null, options);
    expect(retrieved).toEqual([125, 216, 343]);

  });

  it('Can apply custom fn with internal structures', () => {
    const valData = fhirpath.util.valData;

    const options = {
      userInvocationTable: {
        pow: {fn: (inputs,exp=2)=>inputs.map(i => Math.pow(valData(i), exp)), arity: {0: [], 1: ["Integer"]}, internalStructures: true},
      }
    };

    let retrieved = fhirpath.evaluate({"a": [5,6,7]}, "a.pow()", null, null, options);
    expect(retrieved).toEqual([25, 36, 49]);

    retrieved = fhirpath.evaluate({}, "(5 | 6 | 7).pow()", null, null, options);
    expect(retrieved).toEqual([25, 36, 49]);

    retrieved = fhirpath.evaluate({"a": [5,6,7]}, "a.pow(3)", null, null, options);
    expect(retrieved).toEqual([125, 216, 343]);

    retrieved = fhirpath.evaluate({"a": [5,6,7], "b": 3}, "a.pow(%context.b)", null, null, options);
    expect(retrieved).toEqual([125, 216, 343]);

  });
});


describe('concept', () => {
  it('Can follow concept links', () => {

    const concepts = {
      a: {next: "b", display: "A"},
      b: {next: "c", display: "B"},
      c: {display: "C"}
    };

    const options = {
      userInvocationTable: {
        concept: {fn: (input) => [concepts[input[0]]], arity: {0: []}},
      }
    };

    let expr =  "next.concept().display";
    let retrieved = fhirpath.evaluate(concepts.a, expr, null, null, options);
    expect(retrieved).toEqual(["B"]);

    expr = "next.concept().select($this.display)";
    retrieved = fhirpath.evaluate(concepts.a, expr, null, null, options);
    expect(retrieved).toEqual(["B"]);

    expr = "next.concept().select($this | $this.next.concept()).display";
    retrieved = fhirpath.evaluate(concepts.a, expr, null, null, options);
    expect(retrieved).toEqual(["B", "C"]);
  });
});

describe("toString", () => {
  it("Works when userInvocationTable passed without overriding toString", () => {
    const options = {
      userInvocationTable: {},
    };

    let result = fhirpath.evaluate(
      { index: 0 },
      "index.toString()",
      null,
      null,
      options
    );

    expect(result).toEqual(["0"]);
  });
});


describe("sort override", () => {

  it("passes evaluated arguments to an overridden sort function", () => {
    const options = {
      userInvocationTable: {
        sort: {
          fn: (input, param) => [param],
          arity: {1: ["String"]}
        }
      }
    };

    const result = fhirpath.evaluate(
      { value: [1, 2] },
      "value.sort('x')",
      null,
      null,
      options
    );

    expect(result).toEqual(["x"]);
  });


  it("passes evaluated arguments to an overridden delimited sort function", () => {
    const options = {
      userInvocationTable: {
        sort: {
          fn: (input, param) => [param],
          arity: {1: ["String"]}
        }
      }
    };

    const result = fhirpath.evaluate(
      { value: [1, 2] },
      "value.`sort`('x')",
      null,
      null,
      options
    );

    expect(result).toEqual(["x"]);
  });


  it("passes identifier text to an overridden sort function", () => {
    const options = {
      userInvocationTable: {
        sort: {
          fn: (_input, id) => [id],
          arity: {1: ["Identifier"]}
        }
      }
    };

    const result = fhirpath.evaluate(
      { value: [1, 2] },
      "value.sort(x)",
      null,
      null,
      options
    );

    expect(result).toEqual(["x"]);
  });


});


describe("Not implemented exception", () => {
    it("Fires exception without userInvocationTable", () => {
        try {
            fhirpath.evaluate({ index: 0 }, "index.missing()");
        } catch(e){
            expect(e.message).toEqual('Not implemented: missing');
        }
    });
    it("Fires exception with userInvocationTable", () => {
        const options = {
            userInvocationTable: {},
        };

        try {
            fhirpath.evaluate(
                { index: 0 },
                "index.missing()",
                null,
                null,
                options

            );
        } catch (e) {
            expect(e.message).toEqual('Not implemented: missing');
        }
    });
});


describe('iif() with a user-defined criterion', () => {

  it('does not evaluate the criterion for a multi-item input', () => {
    let calls = 0;
    const options = {
      userInvocationTable: {
        probe: {
          fn: () => {
            calls++;
            return true;
          },
          arity: {0: []}
        }
      }
    };

    expect(() => fhirpath.evaluate({}, "(1 | 2).iif(probe(), 'a', 'b')",
      null, null, options)
    ).toThrow('iif: Expected the input collection to contain at most one item');
    expect(calls).toBe(0);
  });

});
