/**
 * @fileoverview Compatibility exports for test database fixtures.
 *
 * New test helpers should import from the focused lifecycle/auth/portfolio
 * modules directly. Existing tests keep this barrel so the refactor can stay
 * incremental.
 */

export * from './auth-fixtures';
export * from './portfolio-db-fixtures';
export * from './test-db-lifecycle';
