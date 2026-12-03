// Saját színválasztó a böngésző beépített (telefononként más kinézetű) ablaka helyett, az app minden
// <input type="color"> mezőjére (ranglista: az ital színei; Tabella: a játék és a játékosok színe).
// A mező a helyén marad, és ő tárolja az értéket: a rá bökést elkapjuk, és saját lapot nyitunk
// (telefonon alulról felcsúszik, gépen kis ablak). Választás közben "input", a Kész gombra "change"
// eseményt küldünk a mezőnek, így a meglévő kódok (élő előnézet, mentés) változatlanul működnek.
// Mégse / háttér / Esc: visszaáll az eredeti szín.
// A lapon: 16 gyakori szín, az utoljára használtak (localStorage, eszközönként), és egyéni árnyalat
// két csúszkával és kóddal (#RRGGBB). A main.js tölti be.

const t = (kulcs, alap, p) => (window.tr ? window.tr(kulcs, alap, p) : alap);

const GYAKORI = [
    '#e30613', '#f97316', '#facc15', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
    '#7f1d1d', '#92400e', '#365314', '#134e4a', '#1e3a8a', '#4c1d95', '#111111', '#ffffff',
];
const LEGUTOBBI_KULCS = 'goats_szin_legutobbi';
const LEGUTOBBI_MAX = 8;
const HEX = /^#[0-9a-f]{6}$/i;

// ---------- Színek CSS-osztályként (CSP: nincs style attribútum; mint a js/segedek/szin-osztaly.js) ----------

let lap = null;
const ismert = new Set();
function szinOsztaly(szin) {
    if (!HEX.test(szin)) return 'szvs-ures';
    const nev = `szvs-${szin.slice(1).toLowerCase()}`;
    if (!ismert.has(nev)) {
        if (!lap) {
            lap = new CSSStyleSheet();
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, lap];
        }
        lap.insertRule(`.${nev} { --szv: ${szin}; }`, lap.cssRules.length);
        ismert.add(nev);
    }
    return nev;
}

function szinezes(elem, szin) {
    // a színosztályok előtagja "szvs-" (a többi "szv-" osztály a szerkezeté, azokat nem bántjuk)
    [...elem.classList].filter(o => o.startsWith('szvs-')).forEach(o => elem.classList.remove(o));
    elem.classList.add(szinOsztaly(szin));
}

// ---------- Átváltás HEX <-> HSL ----------

function hexbolHsl(hex) {
    const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslbolHex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return `#${[f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
}

// ---------- Legutóbb használt színek ----------

function legutobbiak() {
    try {
        const l = JSON.parse(localStorage.getItem(LEGUTOBBI_KULCS) || '[]');
        return Array.isArray(l) ? l.filter(x => HEX.test(x)) : [];
    } catch { return []; }
}

function legutobbiMentese(szin) {
    const lista = [szin, ...legutobbiak().filter(x => x !== szin)].slice(0, LEGUTOBBI_MAX);
    try { localStorage.setItem(LEGUTOBBI_KULCS, JSON.stringify(lista)); } catch { /* nem kritikus */ }
}

// ---------- A lap ----------

let mezo = null;      // a megnyitó <input type="color">
let eredeti = null;   // a megnyitáskor érvényes szín (Mégse esetén ez áll vissza)
let elozoFokusz = null;
let hsl = { h: 0, s: 80, l: 50 };

function el(tag, osztaly, szoveg) {
    const e = document.createElement(tag);
    if (osztaly) e.className = osztaly;
    if (szoveg !== undefined) e.textContent = szoveg;
    return e;
}

function lapEpitese() {
    const hatter = el('div', 'szv-hatter');
    hatter.hidden = true;
    const ablak = el('div', 'szv-lap');
    ablak.setAttribute('role', 'dialog');
    ablak.setAttribute('aria-modal', 'true');
    ablak.setAttribute('aria-labelledby', 'szv-cim');

    const fej = el('div', 'szv-fej');
    const elonezet = el('span', 'szv-elonezet');
    elonezet.setAttribute('aria-hidden', 'true');
    const fejSzoveg = el('div', 'szv-fej-szoveg');
    const cim = el('b', 'szv-cim');
    cim.id = 'szv-cim';
    const kod = el('span', 'szv-kod-felirat');
    fejSzoveg.append(cim, kod);
    fej.append(elonezet, fejSzoveg);

    const gyakoriCim = el('p', 'szv-szakasz', t('common_colors', 'Gyakori színek'));
    const gyakori = el('div', 'szv-racs szv-gyakori');
    gyakori.setAttribute('role', 'group');
    gyakori.setAttribute('aria-label', t('common_colors', 'Gyakori színek'));
    const legutobbiCim = el('p', 'szv-szakasz szv-legutobbi-cim', t('recent_colors', 'Legutóbb használt'));
    const legutobbi = el('div', 'szv-racs szv-legutobbi');

    const egyeniCim = el('p', 'szv-szakasz', t('custom_shade', 'Egyéni árnyalat'));
    const arnyalat = el('input', 'szv-csuszka szv-arnyalat');
    Object.assign(arnyalat, { type: 'range', min: '0', max: '360', step: '1' });
    arnyalat.setAttribute('aria-label', t('hue', 'Árnyalat'));
    const vilagossag = el('input', 'szv-csuszka szv-vilagossag');
    Object.assign(vilagossag, { type: 'range', min: '5', max: '95', step: '1' });
    vilagossag.setAttribute('aria-label', t('lightness', 'Világosság'));

    const also = el('div', 'szv-also');
    const kodMezo = el('input', 'szv-kod');
    Object.assign(kodMezo, { type: 'text', maxLength: 7, spellcheck: false, autocomplete: 'off' });
    kodMezo.setAttribute('aria-label', t('color_code', 'Színkód (#RRGGBB)'));
    const megse = el('button', 'szv-gomb masodlagos', t('cancel', 'Mégse'));
    megse.type = 'button';
    const kesz = el('button', 'szv-gomb', t('done', 'Kész'));
    kesz.type = 'button';
    also.append(kodMezo, megse, kesz);

    ablak.append(fej, gyakoriCim, gyakori, legutobbiCim, legutobbi, egyeniCim, arnyalat, vilagossag, also);
    hatter.appendChild(ablak);
    document.body.appendChild(hatter);

    const pottyok = (doboz, szinek) => doboz.replaceChildren(...szinek.map(szin => {
        const p = el('button', 'szv-potty');
        p.type = 'button';
        p.dataset.szin = szin;
        p.setAttribute('aria-label', szin.toUpperCase());
        szinezes(p, szin);
        return p;
    }));
    pottyok(gyakori, GYAKORI);

    // választás: a mező értéke és az előnézet frissül, a mező "input" eseményt kap (élő előnézet)
    const valaszt = (szin, { csuszkak = true, kodba = true } = {}) => {
        if (!HEX.test(szin) || !mezo) return;
        szin = szin.toLowerCase();
        mezo.value = szin;
        mezo.dispatchEvent(new Event('input', { bubbles: true }));
        szinezes(elonezet, szin);
        kod.textContent = szin.toUpperCase();
        if (kodba) kodMezo.value = szin.toUpperCase();
        if (csuszkak) {
            hsl = hexbolHsl(szin);
            arnyalat.value = String(hsl.h);
            vilagossag.value = String(Math.max(5, Math.min(95, hsl.l)));
        }
        // a világosság-csúszka közepe a választott árnyalat
        szinezes(vilagossag, hslbolHex(hsl.h, hsl.s < 25 ? 75 : hsl.s, 50));
        ablak.querySelectorAll('.szv-potty').forEach(p => p.setAttribute('aria-pressed', String(p.dataset.szin === szin)));
    };

    ablak.addEventListener('click', (e) => {
        const p = e.target.closest('.szv-potty');
        if (p) valaszt(p.dataset.szin);
    });
    const csuszkabol = () => {
        hsl = { h: Number(arnyalat.value), s: hsl.s < 25 ? 75 : hsl.s, l: Number(vilagossag.value) };
        valaszt(hslbolHex(hsl.h, hsl.s, hsl.l), { csuszkak: false });
    };
    arnyalat.addEventListener('input', csuszkabol);
    vilagossag.addEventListener('input', csuszkabol);
    kodMezo.addEventListener('input', () => {
        let v = kodMezo.value.trim();
        if (v && !v.startsWith('#')) v = `#${v}`;
        if (HEX.test(v)) valaszt(v, { kodba: false });
    });

    const bezar = (elfogad) => {
        if (!mezo) return;
        const m = mezo;
        if (elfogad) {
            legutobbiMentese(m.value.toLowerCase());
            m.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (m.value !== eredeti) {
            m.value = eredeti;
            m.dispatchEvent(new Event('input', { bubbles: true }));
        }
        mezo = null;
        hatter.hidden = true;
        document.body.classList.remove('szv-nyitva');
        (elozoFokusz && document.contains(elozoFokusz) ? elozoFokusz : m).focus?.();
    };
    megse.addEventListener('click', () => bezar(false));
    kesz.addEventListener('click', () => bezar(true));
    hatter.addEventListener('click', (e) => { if (e.target === hatter) bezar(false); });
    hatter.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); bezar(false); }
        if (e.key === 'Enter' && e.target === kodMezo) bezar(true);
    });

    return {
        nyit(input) {
            mezo = input;
            eredeti = input.value;
            elozoFokusz = document.activeElement;
            cim.textContent = mezoNeve(input);
            const lu = legutobbiak();
            legutobbiCim.hidden = legutobbi.hidden = lu.length === 0;
            pottyok(legutobbi, lu);
            hatter.hidden = false;
            document.body.classList.add('szv-nyitva');
            valaszt(HEX.test(input.value) ? input.value : '#e30613');
            (ablak.querySelector('.szv-potty[aria-pressed="true"]') || kesz).focus();
        },
    };
}

// A mező felirata: aria-label, a hozzá tartozó <label>, vagy általános "Szín"
function mezoNeve(input) {
    const cimke = input.getAttribute('aria-label')
        || input.closest('label')?.querySelector('.ablak-cimke, span')?.textContent
        || (input.id && document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent);
    return (cimke || t('color', 'Szín')).replace(/:\s*$/, '').trim();
}

let lapPeldany = null;
function nyit(input) {
    if (!lapPeldany) lapPeldany = lapEpitese();
    lapPeldany.nyit(input);
}

// Minden (később létrehozott) színmezőre: a natív ablak helyett a saját lap. A kattintást az elkapó
// fázisban fogjuk meg, így a böngésző saját választója meg sem nyílik.
document.addEventListener('click', (e) => {
    const input = e.target.closest?.('input[type="color"]');
    if (!input || input.disabled) return;
    e.preventDefault();
    nyit(input);
}, true);
document.addEventListener('keydown', (e) => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'color' || input.disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        nyit(input);
    }
}, true);
