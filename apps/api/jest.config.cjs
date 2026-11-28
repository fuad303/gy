/** @type {import('jest').Config} */
const config = {
  projects: [
    {
      displayName: 'unit',
      testMatch: ['**/__tests__/**/*.spec.ts'],
      transform: {
        '^.+\\.ts$': [
          '@swc/jest',
          {
            jsc: {
              parser: { syntax: 'typescript', decorators: true },
              transform: {
                legacyDecorator: true,
                decoratorMetadata: true,
              },
              target: 'es2021',
            },
            module: { type: 'commonjs' },
          },
        ],
      },
      moduleNameMapper: {
        '^(\\.{1,2}/.*)\\.js$': '$1',
        '^@common/(.*)$': '<rootDir>/src/common/$1',
        '^@db$': '<rootDir>/src/db.service',
      },
      testEnvironment: 'node',
    },
  ],
};

module.exports = config;
