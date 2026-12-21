const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*', 'ios/*', 'android/*'],
  },
  {
    rules: {
      // NativeWind's `className` prop trips the base react/no-unknown-property
      // rule in some configurations; it's a first-class prop here (TECH-STACK.md).
      'react/no-unknown-property': ['error', { ignore: ['className'] }],

      // React Compiler is enabled (experiments.reactCompiler, TECH-STACK.md)
      // and eslint-config-expo wires its lint rules, but both rules below
      // false-positive on Reanimated's SharedValue `.value` mutation — the
      // one sanctioned "assignment" pattern in this codebase (worklets are
      // extracted by Reanimated's own Babel plugin before React Compiler
      // ever sees them, so this is not an actual compiler-safety issue).
      // Every other component still gets full react-hooks/react-compiler
      // coverage; only these two checks are disabled, project-wide, because
      // `usePressScale`, `BottomSheet`, `LiveBadge`, and every future
      // Reanimated-driven component would otherwise need a per-line
      // disable comment on every `.value =` assignment.
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
];
