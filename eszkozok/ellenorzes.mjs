// Saját ellenőrzések, amiket az ESLint/Stylelint nem tud (npm run ellenorzes, és a GitHub Action is futtatja):
//  1. a nyelvi fájlok (nyelvek/hu.json, en.json, de.json) kulcsai egyeznek
//  2. a HTML-ben nincs inline style és onclick-szerű attribútum (CSP: style-src-attr 'none', script-src)
//  3. a JS-sablonokban sincs style="..." attribútum
//  4. a sw.js ALAP / gyorsítótár-listáiban szereplő fájlok és oldalmappák mind léteznek
//  5. CI-ben: ha az app fájljai változtak, a sw.js CACHE_NEV is változott (lásd .githooks/pre-commit)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const hibak = [];
const hiba = (s) => hibak.push(s);

function bejar(mappa, kiterjesztes, ki = []) {
    for (const nev of readdirSync(mappa)) {
        const ut = join(mappa, nev);
        if (['node_modules', '.git', 'kulso', 'supabase'].includes(nev)) continue;
        if (statSync(ut).isDirectory()) bejar(ut, kiterjesztes, ki);
        else if (nev.endsWith(kiterjesztes)) ki.push(ut);
    }
    return ki;
}

// 1. nyelvi kulcsok
const nyelvek = ['hu', 'en', 'de'];
const kulcsok = Object.fromEntries(nyelvek.map(n => [n, new Set(Object.keys(JSON.parse(readFileSync(`nyelvek/${n}.json`, 'utf8'))))]));
for (const a of nyelvek) for (const b of nyelvek) {
    if (a === b) continue;
    // a kategórianevek (cat_*) magyarul az adatbázisból jönnek, a hu.json-ban nem kellenek
    const hianyzik = [...kulcsok[a]].filter(k => !kulcsok[b].has(k) && !(b === 'hu' && k.startsWith('cat_')));
    if (hianyzik.length) hiba(`nyelvek/${b}.json: hiányzó kulcsok (${a}.json-ban megvannak): ${hianyzik.join(', ')}`);
}

// 2. HTML: inline stílus és eseménykezelő
for (const f of [...bejar('.', '.html')]) {
    const t = readFileSync(f, 'utf8');
    t.split('\n').forEach((sor, i) => {
        if (/<[^>]*\sstyle\s*=/i.test(sor)) hiba(`${f}:${i + 1}: inline style attribútum (tedd .css fájlba)`);
        if (/<[^>]*\son[a-z]+\s*=/i.test(sor)) hiba(`${f}:${i + 1}: inline eseménykezelő (használd a data-katt / addEventListener megoldást)`);
    });
}

// 3. JS-sablonok: style="..."
for (const f of bejar('js', '.js')) {
    readFileSync(f, 'utf8').split('\n').forEach((sor, i) => {
        if (/<[a-z][^>]*\sstyle\s*=\s*["'`$]/i.test(sor)) hiba(`${f}:${i + 1}: style attribútum HTML-sablonban (használj osztályt)`);
    });
}

// 4. sw.js listái
const sw = readFileSync('sw.js', 'utf8');
for (const [, ut] of sw.matchAll(/^\s*'([^']+\.(?:js|css|html|json|webp|png|svg|ico))',?$/gm)) {
    if (!existsSync(ut)) hiba(`sw.js: nem létező fájl a gyorsítótár-listában: ${ut}`);
}
// oldalak a mappájukkal (pl. 'kepek/'): a mappában index.html kell
for (const [, ut] of sw.matchAll(/^\s*'([a-z0-9/-]+\/)',?$/gm)) {
    if (!existsSync(join(ut, 'index.html'))) hiba(`sw.js: nem létező oldal a gyorsítótár-listában: ${ut}`);
}

// 5. CACHE_NEV emelés (csak ha a CI megadja az összehasonlítás alapját)
const alap = process.env.ALAP_COMMIT;
if (alap && !/^0+$/.test(alap)) {
    try {
        const valtozott = execSync(`git diff --name-only ${alap} HEAD`, { encoding: 'utf8' }).split('\n').filter(Boolean);
        const appFajl = valtozott.filter(f => !/(\.md$|^\.github\/|^\.githooks\/|^eszkozok\/|^dokumentacio\/|^supabase\/|^package(-lock)?\.json$|^eslint\.config\.js$|^\.stylelintrc\.json$|^\.gitignore$|^\.gitattributes$)/.test(f));
        const cacheValtozott = execSync(`git diff ${alap} HEAD -- sw.js`, { encoding: 'utf8' }).includes('+const CACHE_NEV');
        if (appFajl.length && !cacheValtozott) {
            hiba(`Az app fájljai változtak (${appFajl.slice(0, 5).join(', ')}${appFajl.length > 5 ? '…' : ''}), de a sw.js CACHE_NEV nem: a telepített appok a régi fájlokat kapnák. Emeld meg (vagy kapcsold be a .githooks/pre-commit-et, lásd README).`);
        }
    } catch (e) {
        console.warn('CACHE_NEV ellenőrzés kihagyva:', e.message);
    }
}

if (hibak.length) {
    console.error(hibak.map(h => `✖ ${h}`).join('\n'));
    console.error(`\n${hibak.length} hiba.`);
    process.exit(1);
}
console.log('✔ Saját ellenőrzések rendben (nyelvi kulcsok, inline stílus, sw.js lista).');
