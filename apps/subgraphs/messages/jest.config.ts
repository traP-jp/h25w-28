export default {
  displayName: 'messages',
  preset: '../../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }]
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../../../coverage/apps/subgraphs/messages',
  moduleNameMapper: {
    '^uuid$': require.resolve('uuid')
  }
};
