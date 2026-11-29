// Lints the app the way the browser runs it: all js/*.js concatenated in the
// order index.html loads them (they share one global scope, so a per-file
// lint can't see cross-file names). Fails on any warning or error.
//   npm run lint
const fs = require('fs');
const path = require('path');
const { ESLint } = require('eslint');
const globals = require('globals');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map((m) => m[1]);

// Concatenate, remembering where each file starts so messages can name it.
let text = '';
const starts = [];
for (const f of files) {
  starts.push({ file: f, line: text.split('\n').length });
  text += fs.readFileSync(path.join(root, f), 'utf8') + '\n';
}
const where = (line) => {
  let hit = starts[0];
  for (const s of starts) if (s.line <= line) hit = s;
  return hit.file + ':' + (line - hit.line + 1);
};

(async () => {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [{
      files: ['**/*.js'],
      languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...globals.browser } },
      rules: {
        'no-undef': 'error', 'no-unused-vars': ['warn', { vars: 'all', args: 'none', caughtErrors: 'none' }],
        'no-redeclare': 'error', 'no-empty': 'warn', 'no-dupe-keys': 'error', 'no-unreachable': 'warn',
        'no-fallthrough': 'warn', 'no-self-assign': 'warn', 'no-const-assign': 'error',
        'no-cond-assign': 'warn', 'no-case-declarations': 'warn',
      },
    }],
  });
  const [result] = await eslint.lintText(text, { filePath: path.join(root, 'all-scripts.js') });
  for (const m of result.messages) console.log(where(m.line) + '  ' + (m.severity === 2 ? 'error' : 'warn ') + '  ' + m.message + '  (' + m.ruleId + ')');
  console.log(result.messages.length ? '\n' + result.messages.length + ' problem(s)' : 'lint clean: ' + files.length + ' files');
  process.exit(result.messages.length ? 1 : 0);
})();
