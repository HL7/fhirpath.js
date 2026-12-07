// This file holds utility functions used in implementing the public functions.

const util =  {};
const { ResourceNode, toJSON, hasOwnProperty } = require('./types');


/**
 * Converts a value to a JSON string, handling BigInt values.
 * This function is useful for serializing objects that may contain BigInt values,
 * which are not natively supported by JSON.stringify.
 *
 * @param {*} obj - The object to be converted to a JSON string.
 * @returns {string} - The JSON string representation of the object.
 */
util.toJSON = toJSON;


/**
 *  Reports and error to the calling environment and stops processing.
 * @param message the error message
 * @param fnName the name of the function raising the error (optional)
 */
util.raiseError = function(message, fnName) {
  fnName = fnName ? fnName + ": " : "";
  throw fnName + message;
};

/**
 *  Throws an exception if the collection contains not one value.
 * @param collection the collection to be checked.
 * @param errorMsgPrefix An optional prefix for the error message to assist in
 *  debugging.
 */
util.assertOnlyOne = function (collection, errorMsgPrefix) {
  if (collection.length !== 1) {
    util.raiseError("Was expecting only one element but got " +
      collection.length + " items", errorMsgPrefix);
  }
};

/**
 *  Throws an exception if the data is not one of the expected types.
 * @param data the value to be checked.  This may be a ResourceNode.
 * @param types an array of the permitted types
 * @param errorMsgPrefix An optional prefix for the error message to assist in
 *  debugging.
 * @return the value that was checked.  If "data" was a ResourceNode, this will
 *  be the ReourceNode's data.
 */
util.assertType = function(data, types, errorMsgPrefix) {
  let val = this.valData(data);
  if (types.indexOf(typeof val) < 0) {
    let typeList = types.length > 1 ? "one of "+types.join(", ") : types[0];
    util.raiseError("Found type '"+(typeof data)+"' but was expecting " +
      typeList, errorMsgPrefix);
  }
  return val;
};


/**
 * Checks whether the given value is empty.
 * A value is considered empty if it is null, undefined, or an empty array.
 * @param {*} x - the value to check.
 * @returns {boolean} true if the value is empty, false otherwise.
 */
util.isEmpty = function(x){
  return x === null || x === undefined || Array.isArray(x) && x.length === 0;
};


/**
 * Checks whether the given value is not empty (the inverse of
 * {@link util.isEmpty}).
 * @param {*} x - the value to check.
 * @returns {boolean} true if the value is not empty, false otherwise.
 */
util.isSome = function(x){
  return !util.isEmpty(x);
};


/**
 * Checks whether the given value is truthy in FHIRPath terms.
 * A value is true if it is the boolean `true`, or a singleton collection
 * whose single element's data value is `true`.
 * @param {*} x - the value to check (may be a boolean, an array, or a
 *   ResourceNode).
 * @returns {boolean} true if the value represents FHIRPath true,
 *   false otherwise.
 */
util.isTrue = function(x){
  // We use util.valData because we can use a boolean node as a criterion
  return x !== null && x !== undefined && (x === true || (x.length === 1 && util.valData(x[0]) === true));
};


/**
 * Checks whether the first character of the given string is uppercase.
 * @param {string} x - the string to check.
 * @returns {boolean} true if the first character is uppercase, false otherwise
 *   or if the string is empty/falsy.
 */
util.isCapitalized = function(x){
  return x && (x[0] === x[0].toUpperCase());
};


/**
 * Capitalizes the first character of the given string.
 * @param {string} x - the string to capitalize.
 * @returns {string} the string with the first character converted to uppercase.
 */
util.capitalize = function(x){
  return x[0].toUpperCase() + x.substring(1);
};


/**
 * Flattens a nested array by one level. If any element is a Promise, waits
 * for all to resolve before flattening.
 * @param {Array} x - the array to flatten.
 * @returns {Array|Promise<Array>} the flattened array, or a Promise resolving
 *   to the flattened array if any element is a Promise.
 */
util.flatten = function(x){
  if (x.some(i => i instanceof Promise)) {
    return Promise.all(x).then(arr => flattenSync(arr));
  }
  return flattenSync(x);
};

/**
 * Creates a shallow copy of the source array and replaces those elements of the
 * source array that are arrays with their contents.
 * For example:
 * [1, [2, 3]] -> [1, 2, 3]
 * @param {Array} x - source array
 * @return {Array}
 */
function flattenSync(x) {
  return [].concat(...x);
}


/**
 * Converts the input to an array.
 * - If the input is already an array, returns it as is.
 * - If the input is not null or undefined, wraps it in an array.
 * - If the input is null or undefined, returns an empty array.
 *
 * @param {*} x - The value to convert to an array.
 * @returns {Array} - The resulting array.
 */
util.arraify = function(x) {
  if (Array.isArray(x)) return x;
  if (x !== null && x !== undefined) return [x];
  return [];
};


/**
 * If the input parameter is a promise, arraify the result of that promise,
 * otherwise arraify the input parameter.
 * @param {*|Promise<*>} x - input parameter
 * @return {*[]|Promise<*[]>}
 */
util.resolveAndArraify = function(x){
  return x instanceof Promise
    ? x.then(r => util.arraify(r))
    : util.arraify(x);
};


/**
 * Returns the data value of the given parameter, which might be a ResourceNode.
 * If the value is a ResourceNode, returns its `data` property; otherwise,
 * returns the value as-is.
 * @param {*} val - the value to unwrap.
 * @returns {*} the unwrapped data value.
 */
util.valData = function(val) {
  return (val instanceof ResourceNode) ? val.data : val;
};


/**
 * Returns the data value of the given parameter, which might be a ResourceNode.
 * If the value is a ResourceNode, returns its converted data (e.g. a Quantity
 * ResourceNode is converted to an FP_Quantity). Otherwise, returns the value
 * as-is.
 * @param {*} val - the value to unwrap and convert.
 * @returns {*} the unwrapped and converted data value.
 */
util.valDataConverted = function(val) {
  if (val instanceof ResourceNode) {
    val = val.convertData();
  }
  return val;
};


/**
 * Prepares a string for insertion into a regular expression.
 * @param {string} str - the string to escape.
 * @returns {string} the escaped string safe for use in a RegExp.
 */
util.escapeStringForRegExp = function (str) {
  return str.replace(/[-[\]{}()*+?.,\\/^$|#\s]/g, '\\$&');
};


/**
 * Splits a canonical URL of the form "url[|version]" into its "url" and
 * "version" parts, suitable for use as FHIR search parameters (the "version"
 * search parameter is supported by ValueSet, CodeSystem, and ConceptMap). This
 * is a pure splitter: it always returns an object with a "url" key (listed
 * first, so a URLSearchParams built from it emits "url" before "version"), and
 * adds a "version" key only when a non-empty version is present. Any absolute
 * URI - one that begins with a scheme such as "http:", "https:", or "urn:" - is
 * split. A relative reference (e.g. "ValueSet/123") has no scheme and is
 * returned unchanged as {url: canonical}.
 * @param {string} canonical - a canonical URL, optionally suffixed with
 *  "|version".
 * @returns {{url: string, version?: string}}
 */
util.splitCanonicalUrl = function (canonical) {
  // Match any absolute URI by its RFC 3986 scheme ("scheme:...") up to the
  // first "|"; a value with no scheme (a relative reference) is left unchanged.
  const match = /^([a-zA-Z][a-zA-Z0-9+.-]*:[^|]*)(\|(.*))?/.exec(canonical);
  if (match) {
    return match[3] ? {url: match[1], version: match[3]} : {url: match[1]};
  }
  return {url: canonical};
};


/**
 * Binding to the Array.prototype.push.apply function to define a function to
 * push the contents of the source array to the destination array.
 * @name pushFn
 * @function
 * @param {Array} destArray - destination array
 * @param {Array} sourceArray - source array
 * @returns the new length property of destArray
 */
util.pushFn = Function.prototype.apply.bind(Array.prototype.push);

/**
 * Creates child resource nodes for the specified resource node property.
 * Handles choice type paths, underscore-prefixed FHIR JSON properties, array
 * values, and model-based type resolution.
 * @param {Object} ctx - the FHIRPath evaluation context.
 * @param {ResourceNode} parentResNode - the parent resource node.
 * @param {string} childProperty - name of the child property to extract.
 * @param {Object} [model] - the FHIR "model" data object specific to a domain,
 *   e.g. R4.
 * @returns {ResourceNode[]} an array of child ResourceNodes (may be empty).
 */
util.makeChildResNodes = function(ctx, parentResNode, childProperty, model) {
  const parentResNodePath = parentResNode.path;
  const data = parentResNode.data;
  let childPath = null;
  let fhirNodeDataType = null;
  let toAdd, _toAdd;

  if (parentResNodePath) {
    childPath = parentResNodePath + '.' + childProperty;

    if (model) {
      childPath = model.pathsDefinedElsewhere[childPath] || childPath;
    }

    const actualTypes = model && model.choiceTypePaths[childPath];
    if (actualTypes) {
      // Use actualTypes to find the field's value
      for (const t of actualTypes) {
        const field = childProperty + t;
        toAdd = data?.[field];
        _toAdd = data?.['_' + field];
        if (toAdd !== undefined || _toAdd !== undefined) {
          childPath += t;
          break;
        }
      }
    } else {
      toAdd = data?.[childProperty];
      _toAdd = data?.['_' + childProperty];
      if (toAdd === undefined && _toAdd === undefined) {
        toAdd = parentResNode._data?.[childProperty];
      }
      if (childProperty === 'extension') {
        childPath = 'Extension';
      }
    }

    if (model) {
      fhirNodeDataType = model.path2Type[childPath];
      childPath = model.path2TypeWithoutElements[childPath] || childPath;
    }
  } else {
    toAdd = data?.[childProperty];
    _toAdd = data?.['_' + childProperty];
    if (toAdd === undefined && _toAdd === undefined) {
      toAdd = parentResNode._data?.[childProperty];
    }}

  if (!util.isSome(toAdd) && !util.isSome(_toAdd)) {
    return [];
  }

  if (Array.isArray(toAdd)) {
    const result = toAdd.map((x, i) =>
      ResourceNode.makeResNode(ctx, x, parentResNode, childPath,
        _toAdd && _toAdd[i], fhirNodeDataType, childProperty, i));
    // Add items to the end of the ResourceNode list that have no value
    // but have associated data, such as extensions or ids.
    const _toAddLength = _toAdd?.length || 0;
    for (let i = toAdd.length; i < _toAddLength; ++i) {
      result.push(ResourceNode.makeResNode(ctx, null, parentResNode, childPath,
        _toAdd[i], fhirNodeDataType, childProperty, i));
    }
    return result;
  }

  if (toAdd == null && Array.isArray(_toAdd)) {
    // Add items to the end of the ResourceNode list when there are no
    // values at all, but there is a list of associated data, such as
    // extensions or ids.
    return _toAdd.map((x, i) => ResourceNode.makeResNode(ctx, null,
      parentResNode, childPath, x, fhirNodeDataType, childProperty, i));
  }

  return [ResourceNode.makeResNode(ctx, toAdd, parentResNode, childPath,
    _toAdd, fhirNodeDataType, childProperty)];
};


// Object for storing shared fetch requests and successful responses.
const requestCache = {};
// Duration of data storage in cache.
const requestCacheStorageTime = 3600000; // 1 hour = 60 * 60 * 1000

const defaultPostHeaders = {
  'Accept': 'application/fhir+json; charset=utf-8',
  'Content-Type': 'application/fhir+json; charset=utf-8'
};
const defaultGetHeaders = {
  'Accept': 'application/fhir+json; charset=utf-8'
};


/**
 * Creates the standardized error returned to a consumer whose request was
 * cancelled.
 * @returns {DOMException}
 */
function makeAbortError() {
  return new DOMException('The request was aborted.', 'AbortError');
}


/**
 * Creates the standardized error returned when a shared request remains
 * pending beyond its lifetime.
 * @returns {DOMException}
 */
function makeTimeoutError() {
  return new DOMException(
    'The request exceeded the one-hour pending request limit.',
    'TimeoutError'
  );
}


/**
 * Removes a shared request from the cache if it is still the current entry for
 * its key.
 * @param {string} requestKey - cache key of the shared request.
 * @param {Object} entry - shared request cache entry.
 */
function removeRequestCacheEntry(requestKey, entry) {
  if (requestCache[requestKey] === entry) {
    delete requestCache[requestKey];
  }
}


/**
 * Stops a pending shared request and rejects its consumers independently of
 * whether the underlying fetch honors its abort signal.
 * @param {string} requestKey - cache key of the shared request.
 * @param {Object} entry - shared request cache entry.
 * @param {Error|DOMException} error - error with which to reject consumers.
 */
function disposePendingRequest(requestKey, entry, error) {
  if (entry.settled || entry.disposed) {
    return;
  }

  entry.disposed = true;
  removeRequestCacheEntry(requestKey, entry);
  clearTimeout(entry.timeoutId);
  entry.timeoutId = null;
  // Settle the shared promise before aborting. In particular, a timeout must
  // remain a TimeoutError even when aborting synchronously rejects fetch with
  // an AbortError.
  entry.rejectDisposal(error);
  entry.controller?.abort();
}


/**
 * Returns a consumer-specific promise for a shared request. Cancelling one
 * consumer rejects only its promise. The underlying request is cancelled only
 * after every pending consumer has cancelled it.
 * @param {string} requestKey - cache key of the shared request.
 * @param {Object} entry - shared request cache entry.
 * @param {AbortSignal|undefined} signal - this consumer's cancellation signal.
 * @returns {Promise<Object|string>}
 */
function attachRequestConsumer(requestKey, entry, signal) {
  if (signal?.aborted) {
    return Promise.reject(makeAbortError());
  }

  return new Promise((resolve, reject) => {
    const consumer = {};
    let finished = false;

    entry.consumers.add(consumer);

    const cleanup = () => {
      entry.consumers.delete(consumer);
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      if (finished) {
        return;
      }
      finished = true;
      cleanup();
      reject(makeAbortError());

      if (!entry.settled && entry.consumers.size === 0) {
        disposePendingRequest(requestKey, entry, makeAbortError());
      }
    };

    signal?.addEventListener('abort', onAbort, {once: true});
    entry.promise.then(
      result => {
        if (!finished) {
          finished = true;
          cleanup();
          resolve(result);
        }
      },
      error => {
        if (!finished) {
          finished = true;
          cleanup();
          reject(error);
        }
      }
    );
  });
}


/**
 * Fetches a resource from the given URL with caching and context-based options.
 * Applies context-specific HTTP headers and tracks the signal passed to the
 * evaluation function (e.g., fhirpath.evaluate() or a compiled evaluator) for
 * this consumer. Identical requests share one underlying fetch; cancelling one
 * consumer does not cancel the fetch while another consumer remains active.
 * Request options are merged with the context options, and successful responses
 * are cached for a set duration to avoid redundant network requests.
 * A request that remains pending for one hour is removed from the cache, its
 * consumers reject with a TimeoutError, and its underlying fetch is aborted
 * when the runtime supports AbortController.
 * Automatically applies default FHIR headers based on the request method.
 * Cleans up expired cache entries before making a new request.
 * Handles JSON and text responses, rejecting on error or non-OK status.
 *
 * @param {string} url - The URL of the resource to fetch.
 * @param {Object} ctx - Context object, may contain httpHeaders and signal.
 * @param {Object} [options] - Optional fetch options (method, headers, etc.).
 * @returns {Promise<Object|string>} - A promise resolving to the fetched
 *  resource or rejecting with error/text.
 */
util.fetchWithCache = function(url, ctx, options) {
  // Do not place a caller's AbortSignal in the shared request options. Each
  // caller receives a consumer-specific promise below, while the underlying
  // fetch uses an internal signal and is aborted only when all consumers cancel.
  const consumerSignal = ctx.signal;
  options = options ? {...options} : undefined;
  if (consumerSignal?.aborted) {
    return Promise.reject(makeAbortError());
  }

  // Apply the context's HTTP headers if they are provided.
  // The context may have a property "httpHeaders" that is an object
  // with keys as FHIR server URLs and values as objects with HTTP headers.
  // If the URL starts with one of the keys, the corresponding headers will be
  // applied to the request.
  if (ctx.httpHeaders) {
    // Find the configured base URL (key) that the request URL belongs to. The
    // key must be a prefix of the request URL at a path/query boundary, so that
    // when several terminology servers are configured each server receives only
    // its own headers (e.g. its own Authorization token) instead of another
    // server's credentials. When more than one configured base URL matches
    // (e.g. overlapping bases such as "https://x" and "https://x/fhir"), the
    // longest (most specific) match wins so the selection is deterministic
    // regardless of key order.
    let urlWithHeaders;
    let longestBaseLength = -1;
    for (const key of Object.keys(ctx.httpHeaders)) {
      const base = key.endsWith('/') ? key.slice(0, -1) : key;
      if (url === base || url.startsWith(base + '/') ||
        url.startsWith(base + '?') || url.startsWith(base + '#')) {
        if (base.length > longestBaseLength) {
          longestBaseLength = base.length;
          urlWithHeaders = key;
        }
      }
    }

    if (urlWithHeaders) {
      const commonHeaders = ctx.httpHeaders[urlWithHeaders];
      if (commonHeaders) {
        if (options) {
          // If options already has headers, merge them with the common headers.
          options.headers = {
            ...commonHeaders,
            ...options.headers,
          };
        } else {
          // If options is not provided, create a new object with common headers.
          options = {
            headers: commonHeaders
          };
        }
      }
    }
  }

  // Apply default headers based on the request method.
  const defaultHeaders = options?.method === 'POST' ?
    defaultPostHeaders : defaultGetHeaders;
  const headers = new Headers({
    ...defaultHeaders,
    ...(options?.headers || {})
  });
  options = {
    ...options,
    headers
  };
  // Build the key from the normalized primitive header entries. Serializing a
  // caller-provided header object directly would invoke a custom toJSON(),
  // which could hide values that are still sent with the request.
  const requestKey = util.toJSON([
    url,
    {
      ...options,
      headers: Array.from(headers.entries())
    }
  ]);

  const timestamp = Date.now();
  for (const key in requestCache) {
    const entry = requestCache[key];
    if (timestamp - entry.timestamp >= requestCacheStorageTime) {
      if (entry.settled) {
        removeRequestCacheEntry(key, entry);
      } else {
        // Timers can be throttled in inactive browser tabs. Expire an overdue
        // pending entry opportunistically before deciding whether to share it.
        disposePendingRequest(key, entry, makeTimeoutError());
      }
    }
  }

  if (!requestCache[requestKey]) {
    // AbortController is unavailable in some supported browser runtimes. The
    // shared promise can still time out and be evicted there; only cancellation
    // of the underlying network operation becomes best-effort.
    const controller = typeof AbortController === 'function' ?
      new AbortController() : null;
    const entry = {
      timestamp,
      controller,
      consumers: new Set(),
      disposed: false,
      rejectDisposal: null,
      settled: false,
      promise: null,
      timeoutId: null
    };
    if (controller) {
      options.signal = controller.signal;
    }
    let resolveFetch;
    let rejectFetch;
    const fetchPromise = new Promise((resolve, reject) => {
      resolveFetch = resolve;
      rejectFetch = reject;
    });
    const requestPromise = fetchPromise.then(r => {
      const contentType = r.headers.get('Content-Type') || '';
      const isJson = contentType.includes('application/json') ||
        contentType.includes('application/fhir+json');
      try {
        if (isJson) {
          return r.json().then((json) => r.ok ? json : Promise.reject(json));
        } else {
          return r.text().then((text) => Promise.reject(text));
        }
      } catch (e) {
        return Promise.reject(new Error(e));
      }
    });
    const disposalPromise = new Promise((resolve, reject) => {
      entry.rejectDisposal = reject;
    });
    entry.promise = Promise.race([requestPromise, disposalPromise]);
    requestCache[requestKey] = entry;
    entry.timeoutId = setTimeout(() => {
      disposePendingRequest(requestKey, entry, makeTimeoutError());
    }, requestCacheStorageTime);
    entry.timeoutId.unref?.();
    entry.promise.then(
      () => {
        entry.settled = true;
        clearTimeout(entry.timeoutId);
        entry.timeoutId = null;
        // Start the response TTL when the request successfully settles. A
        // long-running request should not produce an immediately stale result.
        entry.timestamp = Date.now();
      },
      () => {
        entry.settled = true;
        clearTimeout(entry.timeoutId);
        entry.timeoutId = null;
        // Rejected requests are never cached. In particular, this prevents an
        // aborted or transiently failed request from poisoning later
        // evaluations for the full cache storage period.
        removeRequestCacheEntry(requestKey, entry);
      }
    );

    // Attach the first consumer before dispatch so that its cancellation is
    // observed even by a synchronously behaving fetch implementation.
    const consumerPromise = attachRequestConsumer(
      requestKey, entry, consumerSignal
    );
    try {
      // A promise returned by fetch in Jest can come from another realm.
      // Resolving the local bridge assimilates that promise while invoking the
      // currently installed fetch implementation before this function returns.
      resolveFetch(fetch(url, options));
    } catch (error) {
      rejectFetch(error);
    }
    return consumerPromise;
  }

  return attachRequestConsumer(
    requestKey, requestCache[requestKey], consumerSignal
  );
};


/**
 * Clears the module-level fetch response cache used by "fetchWithCache".
 * Intended for internal use only (e.g. test isolation, to prevent cached
 * responses from leaking between tests); not part of the public API.
 */
util._clearRequestCache = function() {
  for (const key in requestCache) {
    const entry = requestCache[key];
    if (entry.settled) {
      clearTimeout(entry.timeoutId);
      removeRequestCacheEntry(key, entry);
    } else {
      disposePendingRequest(key, entry, makeAbortError());
    }
  }
};


/**
 * Checks if the given context allows asynchronous functions.
 * Throws an error if asynchronous functions are not allowed.
 *
 * @param {Object} ctx - An object describing the context of expression
 *  evaluation (see the "applyParsedPath" function).
 * @param {string} fnName - The name of the function being checked, used in
 *  the error message.
 * @throws {Error} - Throws an error if the context does not allow asynchronous
 *  functions.
 */
util.checkAllowAsync = function(ctx, fnName) {
  if(!ctx.async) {
    throw new Error(`The asynchronous function "${fnName}" is not allowed. ` +
      'To enable asynchronous functions, use the async=true or async="always"' +
      ' option.');
  }
};


/**
 * Reference to the native Object.prototype.hasOwnProperty method, bound to
 * Function.prototype.call. This can be used to safely check if an object has
 * a property as its own (not inherited), avoiding issues if the object has
 * a custom hasOwnProperty property.
 *
 * Example usage:
 * // Cannot use util.hasOwnProperty directly because it triggers the error:
 * // "Do not access Object.prototype method 'hasOwnProperty' from target object"
 * const { hasOwnProperty } = require("./utilities");
 * ...
 * hasOwnProperty(obj, 'propertyName')
 *
 * @type {Function}
 */
util.hasOwnProperty = hasOwnProperty;


module.exports = util;
