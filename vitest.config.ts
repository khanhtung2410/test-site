module.exports = {
  resolve: {
    alias: {
      '@': `${process.cwd()}/src`,
    },
  },
  test: {
    environment: 'node',
    setupFiles: ['src/test/setup-dom.ts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: [
            'src/**/*.test.ts',
            'src/**/*.test.tsx',
            'prisma/**/*.test.ts',
            'scripts/**/*.test.ts',
            'e2e/**/*.test.ts',
          ],
          exclude: ['**/*.integration.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['src/**/*.integration.test.ts', 'scripts/**/*.integration.test.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
};
