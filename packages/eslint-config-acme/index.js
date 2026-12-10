const stylistic = require("@stylistic/eslint-plugin");
const tseslint = require("typescript-eslint");

module.exports = [
    { ignores: ["**/build/**", "**/dist/**", "**/.output/**", "**/.nuxt/**", "**/.yalc/**"] },
    ...[
        ...tseslint.configs.recommended,
        {
            plugins: { "@stylistic": stylistic },
            rules: {
                "@stylistic/semi": ["error", "always"],
                "@stylistic/indent": ["error", 4, { "SwitchCase": 1 }]
            }
        }
    ].map(config => ({ ...config, files: ["**/*.ts"] }))
];
