// ESLint (npm run lint:js). Csak a valódi hibákra és a projekt saját szabályaira figyel, stílusra nem.
import js from '@eslint/js';
import globals from 'globals';
import htmlBiztonsag from './eszkozok/eslint/html-biztonsag.js';

// Az oldalak közös, window-on keresztül elérhető segédei (klasszikus scriptek adják őket)
const appGlobalok = {
    tr: 'readonly', goatsAblak: 'readonly', goatsAuth: 'readonly', goatsKapcsolok: 'readonly',
    goatsAdatTar: 'readonly', goatsHiba: 'readonly', goatsKepGyorsitotar: 'readonly', goatsKepek: 'readonly',
    goatsNyelv: 'readonly', italKategoriak: 'readonly', italKep: 'readonly', szinOsztaly: 'readonly',
    supabase: 'readonly', _supabase: 'readonly', aktualisGroupCode: 'readonly', aktualisGroupId: 'readonly',
    toggleNavDrawer: 'readonly',
};

export default [
    { ignores: ['js/kulso/**', 'node_modules/**', 'supabase/**'] },
    js.configs.recommended,
    {
        files: ['js/**/*.js', 'sw.js'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: { ...globals.browser, ...globals.serviceworker, ...appGlobalok },
        },
        plugins: { goats: { rules: { 'html-biztonsag': htmlBiztonsag } } },
        rules: {
            // XSS: innerHTML-be csak escape-elt vagy saját, statikus tartalom (eszkozok/eslint/html-biztonsag.js)
            'goats/html-biztonsag': 'error',
            // stílus csak .css fájlban lehet (CSP: style-src-attr 'none'); JS-ből osztályt kapcsolunk
            'no-restricted-syntax': ['error',
                { selector: "MemberExpression[property.name='style']", message: 'Ne írj stílust JS-ből: kapcsolj osztályt (classList), a stílus a .css fájlba kerüljön.' },
                { selector: "CallExpression[callee.property.name='setAttribute'][arguments.0.value='style']", message: 'Nincs inline style: használj osztályt.' },
            ],
            'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
            'no-empty': ['error', { allowEmptyCatch: true }],
        },
    },
];
