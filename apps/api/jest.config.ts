import type { Config } from 'jest';

const config: Config = {
  projects: [
    {
      displayName: 'unit',
      testMatch: ['**/__tests__/**/*.spec.ts'],
      transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.test.json' }] },
      moduleNameMapper: {
        '^(\\.{1,2}/.*)\\.js$': '$1',
        '^@common/(.*)$': '<rootDir>/src/common/$1',
        '^@db$': '<rootDir>/src/db.service',
      },
      testEnvironment: 'node',
    },
  ],
};

export default config;
