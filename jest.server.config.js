module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/server/__tests__/**/*.test.js'],
  setupFilesAfterEnv: ['<rootDir>/server/__tests__/setup.js'],
  modulePathIgnorePatterns: ['<rootDir>/node_modules/'],
  testTimeout: 30000,
  verbose: true
};
