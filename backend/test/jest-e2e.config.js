import base from '../jest.config.js';

/** End-to-end tests: boot the real app against the docker-compose PostgreSQL. */
export default {
  ...base,
  rootDir: '.',
  testRegex: '.e2e-spec.ts$',
  setupFiles: ['<rootDir>/../jest.setup.js', '<rootDir>/e2e.env.js'],
  collectCoverageFrom: undefined,
  coverageThreshold: undefined,
};
