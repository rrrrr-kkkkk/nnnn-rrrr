module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }],
    ['@babel/preset-react', { runtime: 'automatic' }],
    ['@babel/preset-typescript', { ignoreExtensions: true }],
  ],
  plugins: [require.resolve('./test/babel-vite-env.cjs')],
};
