module.exports = function replaceViteEnv({ types }) {
  return {
    name: 'replace-import-meta-env-for-jest',
    visitor: {
      MemberExpression(path) {
        const object = path.node.object;
        if (
          types.isMetaProperty(object) &&
          types.isIdentifier(object.meta, { name: 'import' }) &&
          types.isIdentifier(object.property, { name: 'meta' }) &&
          types.isIdentifier(path.node.property, { name: 'env' })
        ) {
          path.replaceWith(types.memberExpression(types.identifier('process'), types.identifier('env')));
        }
      },
    },
  };
};
