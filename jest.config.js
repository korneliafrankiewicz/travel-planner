// Pin the timezone (Poland has DST) so date logic is tested the same everywhere.
process.env.TZ = 'Europe/Warsaw';

const createHtmlReport = process.env.npm_lifecycle_event === 'test:report';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Do not depend on Watchman being installed; Jest's own file crawler is fast enough here.
  watchman: false,
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/.expo/', '/server/', '/e2e/'],
  reporters: createHtmlReport
    ? [
        'default',
        [
          'jest-html-reporters',
          {
            publicPath: './report',
            filename: 'index.html',
            pageTitle: 'travel-planner',
            openReport: true,
          },
        ],
      ]
    : ['default'],
  coverageDirectory: 'coverage',
  coverageReporters: ['html', 'text-summary'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/app/**',
    '!src/test-utils/**',
    '!**/*.test.{ts,tsx}',
    '!**/*TestHelpers.ts',
  ],
};
