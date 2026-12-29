import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', '.wrangler', 'node_modules', 'worker-configuration.d.ts'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: { ...globals.browser, ...globals.worker } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react-icons/bi', 'react-icons/ci', 'react-icons/fa', 'react-icons/fa6', 'react-icons/gi', 'react-icons/im', 'react-icons/lu', 'react-icons/ri', 'react-icons/si', 'react-icons/ti', 'react-icons/tfi', 'react-icons/vsc', 'react-icons/wi'], message: 'This react-icons set is not MIT/Apache-2.0. Use react-icons/tb or hi2.' },
          ],
        },
      ],
    },
  },
)
