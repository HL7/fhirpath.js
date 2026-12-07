// This file contains a small bounded least-recently-used (LRU) cache.

/**
 * A bounded LRU cache. Entries are kept in a doubly linked list ordered from
 * the least-recently-used one (the head) to the most-recently-used one (the
 * tail), and a Map finds the list node for a key. The head is evicted when the
 * cache grows beyond its maximum size. Marking an entry as used only moves its
 * node to the tail, which is cheaper than reinserting it into the Map, and
 * eviction does not need Map iterators (not available in IE11).
 * Any value (including null) can be stored, and undefined is returned from
 * get() only for keys that are not in the cache.
 * @template K
 * @template V
 */
class LruCache {
  /**
   * Constructs an LruCache.
   * @param {number} maxSize - the maximum number of entries to retain (must
   *  be a positive integer).
   */
  constructor(maxSize) {
    /**
     * The maximum number of entries to retain.
     * @type {number}
     */
    this.maxSize = maxSize;
    /**
     * List nodes by key.
     * @type {Map<K, {key: K, value: V, prev: Object|null, next: Object|null}>}
     * @private
     */
    this._map = new Map();
    /**
     * The node of the least-recently-used entry.
     * @type {{key: K, value: V, prev: Object|null, next: Object|null}|null}
     * @private
     */
    this._head = null;
    /**
     * The node of the most-recently-used entry.
     * @type {{key: K, value: V, prev: Object|null, next: Object|null}|null}
     * @private
     */
    this._tail = null;
  }


  /**
   * Returns the value stored for the key and marks the entry as the
   * most-recently-used one.
   * @param {K} key - the cache key.
   * @return {V|undefined} the stored value, or undefined if there is no entry
   *  for the key.
   */
  get(key) {
    const node = this._map.get(key);
    if (node === undefined) {
      return undefined;
    }
    if (node !== this._tail) {
      this._unlink(node);
      this._append(node);
    }
    return node.value;
  }


  /**
   * Stores a value as the most-recently-used entry, evicting the
   * least-recently-used entry if the cache exceeds its maximum size.
   * @param {K} key - the cache key.
   * @param {V} value - the value to store.
   * @return {LruCache} this cache.
   */
  set(key, value) {
    const map = this._map;
    let node = map.get(key);
    if (node !== undefined) {
      node.value = value;
      if (node !== this._tail) {
        this._unlink(node);
        this._append(node);
      }
      return this;
    }
    node = {key, value, prev: null, next: null};
    map.set(key, node);
    this._append(node);
    if (map.size > this.maxSize) {
      const head = this._head;
      this._unlink(head);
      map.delete(head.key);
    }
    return this;
  }


  /**
   * The current number of entries in the cache.
   * @type {number}
   */
  get size() {
    return this._map.size;
  }


  /**
   * Removes all entries from the cache.
   */
  clear() {
    this._map.clear();
    this._head = this._tail = null;
  }


  /**
   * Removes a node from the list.
   * @param {{prev: Object|null, next: Object|null}} node - the node to remove.
   * @private
   */
  _unlink(node) {
    const {prev, next} = node;
    if (prev) {
      prev.next = next;
    } else {
      this._head = next;
    }
    if (next) {
      next.prev = prev;
    } else {
      this._tail = prev;
    }
    node.prev = node.next = null;
  }


  /**
   * Adds a node to the end of the list as the most-recently-used entry.
   * @param {{prev: Object|null, next: Object|null}} node - the node to add.
   * @private
   */
  _append(node) {
    const tail = this._tail;
    node.prev = tail;
    if (tail) {
      tail.next = node;
    } else {
      this._head = node;
    }
    this._tail = node;
  }
}


module.exports = LruCache;
