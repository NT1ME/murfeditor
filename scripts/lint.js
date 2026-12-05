// Lints every js/*.js file as an ES module (strict mode, explicit imports).
// An undefined name, an unused import, an unused variable or an empty block
// fails the run.
//   npm run lint
const path = require('path');
const { ESLint } = require('eslint');
const globals = require('globals');

(async () => {
  const eslint = new ESLint({
    cwd: path.join(__dirname, '..'),
    overrideConfigFile: true,
    overrideConfig: [{
      files: ['js/**/*.js'],
      languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser } },
      rules: {
        'no-undef': 'error', 'no-unused-vars': ['warn', { vars: 'all', args: 'none', caughtErrors: 'none' }],
        'no-redeclare': 'error', 'no-empty': 'warn', 'no-dupe-keys': 'error', 'no-unreachable': 'warn',
        'no-fallthrough': 'warn', 'no-self-assign': 'warn', 'no-const-assign': 'error', 'no-import-assign': 'error',
        'no-cond-assign': 'warn', 'no-case-declarations': 'warn',
      },
    }],
  });
  const results = await eslint.lintFiles(['js/**/*.js']);
  let n = 0;
  for (const r of results) {
    for (const m of r.messages) {
      n++;
      console.log(path.relative(path.join(__dirname, '..'), r.filePath) + ':' + m.line + '  ' + (m.severity === 2 ? 'error' : 'warn ') + '  ' + m.message + '  (' + m.ruleId + ')');
    }
  }
  console.log(n ? '\n' + n + ' problem(s)' : 'lint clean: ' + results.length + ' files');
  process.exit(n ? 1 : 0);
})();
