const LruCache = require('../src/lru-cache');


describe('LruCache', () => {

  it('should store and return values', () => {
    const cache = new LruCache(3);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.set('a', 1)).toBe(cache);
    expect(cache.get('a')).toBe(1);
    expect(cache.size).toBe(1);
    expect(cache.maxSize).toBe(3);
  });


  it('should evict the least-recently-used entry when the maximum size is exceeded', () => {
    const cache = new LruCache(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.size).toBe(2);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);
  });


  it('should refresh an entry on get()', () => {
    const cache = new LruCache(2);
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.get('a')).toBe(1); // 'b' is now the least-recently-used entry
    cache.set('c', 3);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    expect(cache.get('c')).toBe(3);
  });


  it('should keep the order when the most-recently-used entry is read again',
    () => {
      const cache = new LruCache(3);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.set('c', 3);
      expect(cache.get('c')).toBe(3);
      expect(cache.get('c')).toBe(3);
      expect(cache.get('a')).toBe(1); // 'b' is now the least-recently-used
      expect(cache.get('a')).toBe(1);
      cache.set('d', 4);
      expect(cache.get('b')).toBeUndefined();
      expect(cache.get('c')).toBe(3);
      expect(cache.get('a')).toBe(1);
      expect(cache.get('d')).toBe(4);
    });


  it('should refresh an entry read after clear() and set()', () => {
    const cache = new LruCache(2);
    cache.set('a', 1);
    cache.clear();
    cache.set('b', 2);
    cache.set('a', 1);
    expect(cache.get('b')).toBe(2); // 'a' is now the least-recently-used
    cache.set('c', 3);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);
  });


  it('should refresh an entry on set() of an existing key without growing', () => {
    const cache = new LruCache(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('a', 10); // 'b' is now the least-recently-used entry
    expect(cache.size).toBe(2);
    cache.set('c', 3);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(10);
    expect(cache.get('c')).toBe(3);
  });


  it('should store null values and keep them in the cache', () => {
    const cache = new LruCache(2);
    cache.set('a', null);
    cache.set('b', 2);
    expect(cache.get('a')).toBeNull(); // 'b' is now the least-recently-used entry
    cache.set('c', 3);
    expect(cache.get('a')).toBeNull();
    expect(cache.get('b')).toBeUndefined();
  });


  it('should keep falsy values other than undefined', () => {
    const cache = new LruCache(3);
    cache.set('zero', 0);
    cache.set('empty', '');
    cache.set('no', false);
    expect(cache.get('zero')).toBe(0);
    expect(cache.get('empty')).toBe('');
    expect(cache.get('no')).toBe(false);
  });


  it('should remove all entries on clear()', () => {
    const cache = new LruCache(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.get('a')).toBeUndefined();
    cache.set('c', 3);
    expect(cache.get('c')).toBe(3);
  });


  it('should work with a maximum size of 1', () => {
    const cache = new LruCache(1);
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.size).toBe(1);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
  });


  it('should evict the least-recently-used entry without Map iterators',
    () => {
      const cache = new LruCache(2);
      // Simulates IE11, where Map has no iterators
      cache._map.keys = undefined;
      cache._map.values = undefined;
      cache._map.entries = undefined;
      cache.set('a', 1);
      cache.set('b', 2);
      expect(() => cache.set('c', 3)).not.toThrow();
      expect(cache.size).toBe(2);
      expect(cache.get('a')).toBeUndefined();
      expect(cache.get('b')).toBe(2);
      cache.set('d', 4);
      expect(cache.get('c')).toBeUndefined();
      expect(cache.get('b')).toBe(2);
      expect(cache.get('d')).toBe(4);
    });

});
