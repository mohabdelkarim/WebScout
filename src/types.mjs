/**
 * Shared shapes of the audit data written to report.json.
 *
 * @typedef {'P0'|'P1'|'P2'} Severity
 *
 * @typedef {object} Finding
 * @property {string} id
 * @property {Severity} severity
 * @property {string} message
 * @property {string} [url]
 * @property {string[]} [urls]
 *
 * @typedef {object} PageResult
 * @property {string} name
 * @property {string} url
 * @property {string} [finalUrl]
 * @property {number} [status]
 * @property {string} [title]
 * @property {string} [error]
 * @property {{ kind: string, reason: string }} [blocked]
 * @property {string[]} [files]
 *
 * @typedef {object} AuditResult
 * @property {string} url
 * @property {string} startedAt
 * @property {string} [outDir]
 * @property {object} [robots]
 * @property {PageResult[]} [pages]
 * @property {Finding[]} [findings]
 * @property {boolean} [incomplete]
 */

export {};
