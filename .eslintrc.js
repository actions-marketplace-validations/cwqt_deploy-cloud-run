module.exports = {
  ignorePatterns: [
    '.cache',
    '.tmp',
    '.turbo',
    'build',
    'dist',
    'node_modules',
    'public',
    'tests',
    '*.test.ts',
  ],
  plugins: ['import', 'prettier', '@typescript-eslint'],
  settings: {
    'import/parsers': {
      '@typescript-eslint/parser': ['.ts', '.tsx'],
    },
    'import/resolver': {
      typescript: {
        alwaysTryTypes: true,
        project: ['./tsconfig.json'],
      },
    },
  },
  parserOptions: {
    tsconfigRootDir: __dirname,
    project: './tsconfig.json',
  },
  overrides: [
    {
      files: ['*.json'],
      extends: ['plugin:jsonc/recommended-with-json'],
    },
    {
      files: ['package.json'],
      parser: 'jsonc-eslint-parser',
      rules: {
        'jsonc/sort-keys': [
          'error',
          {
            pathPattern: '^$',
            order: [
              'name',
              'type',
              'version',
              'private',
              'packageManager',
              'description',
              'keywords',
              'license',
              'author',
              'repository',
              'funding',
              'main',
              'module',
              'types',
              'unpkg',
              'jsdelivr',
              'exports',
              'files',
              'bin',
              'sideEffects',
              'scripts',
              'peerDependencies',
              'peerDependenciesMeta',
              'dependencies',
              'optionalDependencies',
              'devDependencies',
              'husky',
              'lint-staged',
              'eslintConfig',
            ],
          },
          {
            pathPattern: '^(?:dev|peer|optional|bundled)?[Dd]ependencies$',
            order: { type: 'asc' },
          },
        ],
      },
    },
    {
      files: ['src/**/*.js'],
      parser: '@babel/eslint-parser',
      extends: [
        'eslint:recommended',
        'airbnb-base',
        'plugin:node/recommended',
        'plugin:import/recommended',
        'plugin:prettier/recommended',
      ],
      env: {
        commonjs: true,
        es2021: true,
        node: true,
        browser: false,
      },
      excludedFiles: ['*.tests.js'],
      parserOptions: {
        requireConfigFile: false,
        ecmaVersion: 'latest',
        ecmaFeatures: {
          experimentalObjectRestSpread: true,
          jsx: false,
        },
      },
      globals: {
        strapi: true,
      },
      rules: {
        strict: ['error', 'global'],
        // airbnb overrides
        'import/no-unresolved': 'off',
        'import/no-extraneous-dependencies': 'off',
        'node/no-missing-require': 'off',
        'node/no-extraneous-require': 'off',
        'node/no-unpublished-require': 'off',
        'no-continue': 'off',
        'no-console': 'off',
        'no-restricted-syntax': [
          'error',
          {
            selector: 'LabeledStatement',
            message: 'Labels are a form of GOTO; using them makes code confusing and hard to maintain and understand.',
          },
          {
            selector: 'WithStatement',
            message: '`with` is disallowed in strict mode because it makes code impossible to predict and optimize.',
          },
        ],

        // strapi backend rules
        'no-param-reassign': ['error', { props: false }],
        'global-require': 'off',
        'no-return-await': 'error',
        'object-shorthand': ['error', 'always', { avoidExplicitReturnArrows: true }],
        'import/order': 'error',
        'import/no-cycle': 'error',
        'import/no-useless-path-segments': 'error',
        'import/first': 'error',
        'import/newline-after-import': 'error',
        'node/exports-style': ['error', 'module.exports'],
        'node/no-new-require': 'error',
        'node/no-path-concat': 'error',
        'node/no-callback-literal': 'error',
        'node/handle-callback-err': 'error',
        'one-var': ['error', 'never'],
        'prettier/prettier': 'error',
      },
    },
    {
      files: ['src/**/*.ts'],
      extends: [
        'airbnb',
        'airbnb-typescript',
        'plugin:import/recommended',
        'plugin:import/typescript',
        'plugin:prettier/recommended',
      ],
      parserOptions: {
        project: ['./tsconfig.json'], // Specify it only for TypeScript files
      },
      env: {
        commonjs: false,
        node: true,
        browser: false,
      },
      excludedFiles: ['*.tests.ts'],
      globals: {
        strapi: true,
      },
      rules: {
        'prettier/prettier': ['error'],
        'import/prefer-default-export': 'off',
        'consistent-return': 'off',
        'no-restricted-syntax': ['error', 'ForInStatement', 'LabeledStatement', 'WithStatement'],
        'no-await-in-loop': 'off',
        'no-continue': 'off',
        'no-sequences': 'off',
        'no-param-reassign': 'off',
        'no-control-regex': 'off',
        'no-return-assign': 'off',
        'no-console': 'off',
      },
    }
  ],
};
