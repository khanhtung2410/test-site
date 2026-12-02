module.exports = {
  resolve: {
    alias: {
      '@': `${process.cwd()}/src`,
    },
  },
  test: {
    environment: 'node',
    include: [
      'src/**/*.test.ts',
      'src/**/*.test.tsx',
      'prisma/**/*.test.ts',
      'scripts/**/*.test.ts',
    ],
    setupFiles: ['src/test/setup-dom.ts'],
  },
};
