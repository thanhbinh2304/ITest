/** @type {import('jest').Config} */
export default {
  roots: ['<rootDir>/test'],
  testRegex: '.*\\.(spec|test)\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest'
  },
  collectCoverageFrom: ['src/**/*.ts', '!**/node_modules/**'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: {
    '^modules/(.*)$': '<rootDir>/src/modules/$1',
    '^generated/(.*)$': '<rootDir>/src/generated/$1',
    '^common/(.*)$': '<rootDir>/src/common/$1',
    '^logger/(.*)$': '<rootDir>/src/logger/$1',
    '^logger$': '<rootDir>/src/logger',
    '^interceptors/(.*)$': '<rootDir>/src/interceptors/$1',
    '^interceptors$': '<rootDir>/src/interceptors/$1',
    '^config$': '<rootDir>/src/config',
    '^config/(.*)$': '<rootDir>/src/config/$1',
    '^shared/(.*)$': '<rootDir>/src/shared/$1'
  },
  setupFilesAfterEnv: ['jest-extended/all'],
  testEnvironment: 'node',
  forceExit: true
};
