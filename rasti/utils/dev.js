/**
 * Development mode flag.
 * This will be replaced during build:
 * - ESM/CJS: replaced with process.env.NODE_ENV !== 'production'
 * - UMD dev: replaced with true
 * - UMD prod: replaced with false
 * @type {boolean}
 * @module
 * @private
 */
const __DEV__ = (typeof process !== 'undefined' && process.env && process.env.NODE_ENV) ? process.env.NODE_ENV !== 'production' : false;

export { __DEV__ as default };
//# sourceMappingURL=dev.js.map
