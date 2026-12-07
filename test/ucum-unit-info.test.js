// Tests for getUcumUnitInfo(), which reads internal fields of the units of
// @lhncbc/ucum-lhc (magnitude_, cnvPfx_, isSpecial_, dim_.dimVec_, moleExp_,
// equivalentExp_, isArbitrary_). If an upstream release changes these fields,
// these tests fail instead of quantity equivalence silently changing.

const { getUcumUnitInfo } = require('../src/types');


describe('getUcumUnitInfo', () => {

  it('should return the info for a regular unit', () => {
    expect(getUcumUnitInfo('mg')).toEqual({
      magnitude: 0.001,
      scale: 0.001,
      isSpecial: false,
      isDecreasing: false,
      dimKey: '0,0,1,0,0,0,0|0|0'
    });
  });


  it('should return the info for a special unit', () => {
    expect(getUcumUnitInfo('B[W]')).toEqual({
      magnitude: 1000,
      scale: 1000,
      isSpecial: true,
      isDecreasing: false,
      dimKey: '2,-3,1,0,0,0,0|0|0'
    });
  });


  it('should apply the conversion prefix to the scale of a special unit',
    () => {
      expect(getUcumUnitInfo('dB')).toEqual({
        magnitude: 1,
        scale: 0.1,
        isSpecial: true,
        isDecreasing: false,
        dimKey: '0,0,0,0,0,0,0|0|0'
      });
    });


  it('should detect a decreasing conversion function', () => {
    expect(getUcumUnitInfo("[hp'_X]").isDecreasing).toBe(true);
    expect(getUcumUnitInfo('[pH]').isDecreasing).toBe(true);
    expect(getUcumUnitInfo('Cel').isDecreasing).toBe(false);
  });


  it('should include the mole exponent in the dimension key', () => {
    expect(getUcumUnitInfo('mol').dimKey).toBe('0,0,0,0,0,0,0|1|0');
    expect(getUcumUnitInfo('1').dimKey).toBe('0,0,0,0,0,0,0|0|0');
  });


  it('should return null for an arbitrary unit', () => {
    expect(getUcumUnitInfo('[iU]')).toBeNull();
  });


  it('should return null for an invalid unit', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    try {
      expect(getUcumUnitInfo('foo')).toBeNull();
    } finally {
      log.mockRestore();
    }
  });

});
