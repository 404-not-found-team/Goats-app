// Játékszabályok: blokkok. Egy játék szabályai egymás utáni blokkokból állnak (jatek_lepesek tábla, soronként
// egy blokk, a "blokk" oszlop a típusa, az "adat" a beállításai):
//   szoveg    – cím + szöveg (előkészület, alapszabály, a játék vége)
//   lepes     – egy lépés / kör, "Ha… → akkor…" elágazásokkal (a régi szabályok mind ilyenek);
//               az egymás után következő lépések együtt egy számozott "Lépések / körök" részt adnak
//   tabla     – "ha → akkor" párok; adat: { mod: 'lista' | 'huzas' | 'dobas', sorok: [{ ha, akkor }] }
//               játék módban húzás (pakli: amíg el nem fogy) vagy dobás (bármelyik, ismétlődhet)
//   pontozas  – adat: { irany: 'fel' | 'le', kezdo: szám, resztvevok: ['A csapat', ...] }
//   idozito   – adat: { idozitok: [{ nev, perc }] }
// Ez a modul a megjelenítést (játék nézet, játék mód) és a szerkesztő blokk-specifikus részét adja;
// a jatekszabalyok.js hívja. Minden felhasználói szöveg esc()-en megy át, mielőtt HTML-be kerül.
import { esc } from '../../segedek/esc.js';
import { lepesSzovegFelbont, lepesSzovegEpit, lepesSzovegHTML } from './jatekszabalyok-szoveg.js';

export const BLOKK_TIPUSOK = ['szoveg', 'lepes', 'tabla', 'pontozas', 'idozito'];

export const blokkNev = (t) => ({
    szoveg: tr('block_text', 'Szöveg'),
    lepes: tr('block_step', 'Lépés / kör'),
    tabla: tr('block_table', 'Ha → akkor tábla'),
    pontozas: tr('block_score', 'Pontozás'),
    idozito: tr('block_timer', 'Időzítő'),
}[t] || t);

const TABLA_MODOK = () => ({
    lista: tr('table_mode_list', 'Csak lista'),
    huzas: tr('table_mode_draw', 'Húzás (mint egy pakli)'),
    dobas: tr('table_mode_roll', 'Dobás (véletlen, ismétlődhet)'),
});

const tipus = (l) => (BLOKK_TIPUSOK.includes(l?.blokk) ? l.blokk : 'lepes');
const adatOf = (l) => (l?.adat && typeof l.adat === 'object' ? l.adat : {});
const sorokOf = (l) => (Array.isArray(adatOf(l).sorok) ? adatOf(l).sorok : []);
const resztvevokOf = (l) => (Array.isArray(adatOf(l).resztvevok) ? adatOf(l).resztvevok : []);
const idozitokOf = (l) => (Array.isArray(adatOf(l).idozitok) ? adatOf(l).idozitok : []);

function bekezdesHTML(szoveg) {
    return szoveg ? `<p>${esc(szoveg).replace(/\n/g, '<br>')}</p>` : '';
}

// ---------- Játék nézet ----------

function tablaHTML(sorok) {
    return `<dl class="jsz-tabla">${sorok.map(s => `<dt>${esc(s.ha)}</dt><dd>${esc(s.akkor)}</dd>`).join('')}</dl>`;
}

// A játék összes blokkja; az egymás utáni lépések egy számozott listába kerülnek
export function nezetHTML(lepesek) {
    const reszek = [];
    let lepesSzam = 0;
    let nyitottLista = false;
    const listaZar = () => { if (nyitottLista) { reszek.push('</ol>'); nyitottLista = false; } };

    lepesek.forEach(l => {
        const t = tipus(l);
        if (t === 'lepes') {
            if (!nyitottLista) { reszek.push('<ol class="jsz-lepesek">'); nyitottLista = true; }
            lepesSzam += 1;
            reszek.push(`
                <li class="jsz-lepes">
                    <span class="jsz-szam" aria-hidden="true">${lepesSzam}</span>
                    <div class="jsz-lepes-tartalom">
                        ${l.cim ? `<h4>${esc(l.cim)}</h4>` : ''}
                        ${lepesSzovegHTML(l.szoveg)}
                    </div>
                </li>`);
            return;
        }
        listaZar();
        let tartalom = '';
        if (t === 'szoveg') tartalom = bekezdesHTML(l.szoveg);
        if (t === 'tabla') tartalom = tablaHTML(sorokOf(l)) + bekezdesHTML(l.szoveg);
        if (t === 'pontozas') {
            const a = adatOf(l);
            const irany = a.irany === 'le'
                ? tr('score_down_x', 'Visszaszámlálás, kezdőérték: {n}', { n: Number(a.kezdo) || 0 })
                : tr('score_up', 'Pontgyűjtés');
            tartalom = `<p class="jsz-blokk-meta">${esc(irany)} · ${resztvevokOf(l).map(esc).join(', ')}</p>${bekezdesHTML(l.szoveg)}`;
        }
        if (t === 'idozito') {
            tartalom = `<ul class="jsz-idozitok">${idozitokOf(l).map(i => `<li><b>${esc(i.nev)}</b> ${tr('n_min', '{n} perc', { n: Number(i.perc) || 0 })}</li>`).join('')}</ul>${bekezdesHTML(l.szoveg)}`;
        }
        reszek.push(`
            <section class="jsz-blokk" data-blokk="${t}">
                <h4 class="jsz-blokk-cim">${esc(l.cim || blokkNev(t))}</h4>
                ${tartalom}
            </section>`);
    });
    listaZar();
    return reszek.join('');
}

// ---------- Szerkesztő ----------

function mezo(osztaly, ertek, cimke, max = 80) {
    const m = document.createElement('input');
    m.type = 'text';
    m.className = `jsz-mezo ${osztaly}`;
    m.maxLength = max;
    m.value = ertek ?? '';
    m.placeholder = cimke;
    m.setAttribute('aria-label', cimke);
    return m;
}

function szovegMezo(ertek, cimke) {
    const t = document.createElement('textarea');
    t.className = 'jsz-mezo jsz-blokk-szoveg';
    t.maxLength = 2000;
    t.rows = 3;
    t.value = ertek ?? '';
    t.placeholder = cimke;
    t.setAttribute('aria-label', cimke);
    return t;
}

function gomb(osztaly, szoveg) {
    const g = document.createElement('button');
    g.type = 'button';
    g.className = osztaly;
    g.textContent = szoveg;
    return g;
}

// Egy két mezős, törölhető sor (tábla: ha / akkor; időzítő: név / perc; pontozás: résztvevő)
function parSor(lista, mezok) {
    const sor = document.createElement('div');
    sor.className = 'jsz-elagazas-sor jsz-par-sor';
    const torles = gomb('jsz-elagazas-torles', '✕');
    torles.setAttribute('aria-label', tr('delete_row', 'Sor törlése'));
    torles.addEventListener('click', () => sor.remove());
    sor.append(...mezok, torles);
    lista.appendChild(sor);
    return sor;
}

// A szerkesztő sorának teste a blokk típusa szerint. A "lepes" teste a jatekszabalyok.js-ben marad
// (elágazásokkal); itt a többi típus.
export function blokkTestEpit(test, t, l = {}) {
    test.replaceChildren();
    const cim = mezo('jatek-lepes-cim-input', l.cim, tr('block_title_ph', 'Cím (pl. Előkészület)'));
    test.appendChild(cim);

    if (t === 'szoveg') {
        test.appendChild(szovegMezo(l.szoveg, tr('rule_text_ph', 'Mi a szabály?')));
    }

    if (t === 'tabla') {
        const mod = document.createElement('select');
        mod.className = 'jsz-mezo jsz-tabla-mod';
        mod.setAttribute('aria-label', tr('table_mode', 'Játék módban'));
        Object.entries(TABLA_MODOK()).forEach(([k, v]) => {
            const o = document.createElement('option');
            o.value = k;
            o.textContent = v;
            mod.appendChild(o);
        });
        mod.value = adatOf(l).mod || 'lista';
        const lista = document.createElement('div');
        lista.className = 'jsz-elagazasok jsz-tabla-sorok';
        const ujSor = (ha = '', akkor = '', fokusz = false) => {
            const s = parSor(lista, [
                mezo('jsz-tabla-ha', ha, tr('table_if_ph', 'Ha… (pl. Ász, 6-os)')),
                Object.assign(document.createElement('span'), { className: 'jsz-elagazas-nyil', textContent: '→' }),
                mezo('jsz-tabla-akkor', akkor, tr('table_then_ph', 'akkor… (pl. vízesés)'), 300),
            ]);
            if (fokusz) s.querySelector('input').focus();
        };
        (sorokOf(l).length ? sorokOf(l) : [{}, {}]).forEach(s => ujSor(s.ha, s.akkor));
        const uj = gomb('jsz-link', `+ ${tr('add_row', 'Sor')}`);
        uj.addEventListener('click', () => ujSor('', '', true));
        test.append(mod, lista, uj, szovegMezo(l.szoveg, tr('block_note_ph', 'Megjegyzés (opcionális)')));
    }

    if (t === 'pontozas') {
        const a = adatOf(l);
        const irany = document.createElement('select');
        irany.className = 'jsz-mezo jsz-pont-irany';
        irany.setAttribute('aria-label', tr('score_mode', 'Pontozás módja'));
        [['fel', tr('score_up', 'Pontgyűjtés')], ['le', tr('score_down', 'Visszaszámlálás (pl. maradék pohár)')]].forEach(([k, v]) => {
            const o = document.createElement('option');
            o.value = k;
            o.textContent = v;
            irany.appendChild(o);
        });
        irany.value = a.irany === 'le' ? 'le' : 'fel';
        const kezdo = mezo('jsz-pont-kezdo', a.kezdo ?? '', tr('score_start', 'Kezdőérték (pl. 10)'), 4);
        kezdo.inputMode = 'numeric';
        const lista = document.createElement('div');
        lista.className = 'jsz-elagazasok jsz-resztvevok';
        const ujSor = (nev = '', fokusz = false) => {
            const s = parSor(lista, [mezo('jsz-resztvevo', nev, tr('participant_ph', 'Csapat vagy játékos'), 40)]);
            if (fokusz) s.querySelector('input').focus();
        };
        (resztvevokOf(l).length ? resztvevokOf(l) : [tr('team_a', 'A csapat'), tr('team_b', 'B csapat')]).forEach(n => ujSor(n));
        const uj = gomb('jsz-link', `+ ${tr('add_participant', 'Résztvevő')}`);
        uj.addEventListener('click', () => ujSor('', true));
        test.append(irany, kezdo, lista, uj, szovegMezo(l.szoveg, tr('block_note_ph', 'Megjegyzés (opcionális)')));
    }

    if (t === 'idozito') {
        const lista = document.createElement('div');
        lista.className = 'jsz-elagazasok jsz-idozito-sorok';
        const ujSor = (nev = '', perc = '', fokusz = false) => {
            const p = mezo('jsz-idozito-perc', perc, tr('minutes', 'perc'), 4);
            p.inputMode = 'numeric';
            const s = parSor(lista, [mezo('jsz-idozito-nev', nev, tr('timer_name_ph', 'Mire? (pl. Elbújás)'), 40), p]);
            if (fokusz) s.querySelector('input').focus();
        };
        (idozitokOf(l).length ? idozitokOf(l) : [{}]).forEach(i => ujSor(i.nev, i.perc));
        const uj = gomb('jsz-link', `+ ${tr('add_timer', 'Időzítő')}`);
        uj.addEventListener('click', () => ujSor('', '', true));
        test.append(lista, uj, szovegMezo(l.szoveg, tr('block_note_ph', 'Megjegyzés (opcionális)')));
    }
}

// A csukott sor felirata: a cím, vagy a típus szerint egy rövid összefoglaló
export function blokkOsszefoglalo(sor, t) {
    const cim = sor.querySelector('.jatek-lepes-cim-input')?.value.trim();
    if (cim) return { szoveg: cim, halvany: false };
    if (t === 'tabla') {
        const n = [...sor.querySelectorAll('.jsz-tabla-ha')].filter(m => m.value.trim()).length;
        return { szoveg: `${blokkNev(t)} · ${tr('n_rows', '{n} sor', { n })}`, halvany: true };
    }
    if (t === 'pontozas' || t === 'idozito') return { szoveg: blokkNev(t), halvany: true };
    const elso = sor.querySelector('.jsz-blokk-szoveg')?.value.trim().split('\n')[0];
    return { szoveg: elso || blokkNev(t), halvany: true };
}

const egesz = (v, min, max) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : null;
};

// A sor adatai mentéshez ({ blokk, cim, szoveg, adat }), vagy null, ha üres (nem mentjük)
export function blokkOsszegyujt(sor, t) {
    const cim = sor.querySelector('.jatek-lepes-cim-input')?.value.trim() || null;
    const szoveg = sor.querySelector('.jsz-blokk-szoveg')?.value.trim() || '';
    if (t === 'szoveg') return szoveg ? { blokk: t, cim, szoveg, adat: null } : null;
    if (t === 'tabla') {
        const sorok = [...sor.querySelectorAll('.jsz-par-sor')].map(s => ({
            ha: s.querySelector('.jsz-tabla-ha').value.trim(),
            akkor: s.querySelector('.jsz-tabla-akkor').value.trim(),
        })).filter(s => s.ha || s.akkor);
        if (!sorok.length) return null;
        return { blokk: t, cim, szoveg, adat: { mod: sor.querySelector('.jsz-tabla-mod').value, sorok } };
    }
    if (t === 'pontozas') {
        const resztvevok = [...sor.querySelectorAll('.jsz-resztvevo')].map(m => m.value.trim()).filter(Boolean);
        if (!resztvevok.length) return null;
        const irany = sor.querySelector('.jsz-pont-irany').value;
        const kezdo = egesz(sor.querySelector('.jsz-pont-kezdo').value, 0, 9999) ?? (irany === 'le' ? 10 : 0);
        return { blokk: t, cim, szoveg, adat: { irany, kezdo, resztvevok } };
    }
    if (t === 'idozito') {
        const idozitok = [...sor.querySelectorAll('.jsz-par-sor')].map(s => ({
            nev: s.querySelector('.jsz-idozito-nev').value.trim(),
            perc: egesz(s.querySelector('.jsz-idozito-perc').value, 1, 1440),
        })).filter(i => i.perc);
        if (!idozitok.length) return null;
        return { blokk: t, cim, szoveg, adat: { idozitok } };
    }
    return null;
}

// ---------- Játék mód ----------
// Egy lap a játék módban. Az interaktív blokkok (húzás, pontozás, időzítő) állapota a játék mód
// megnyitásától a bezárásáig él (jmAllapot), lapozáskor megmarad.

const jmAllapot = new Map();
let idozitoKor = null; // setInterval az időzítők frissítéséhez

export function jatekModAlaphelyzet() {
    jmAllapot.clear();
    clearInterval(idozitoKor);
    idozitoKor = null;
}

function allapotOf(i, alap) {
    if (!jmAllapot.has(i)) jmAllapot.set(i, alap());
    return jmAllapot.get(i);
}

const keverve = (n) => {
    const t = [...Array(n).keys()];
    for (let i = t.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
};

const ido = (mp) => `${String(Math.floor(mp / 60)).padStart(2, '0')}:${String(mp % 60).padStart(2, '0')}`;

// A lap HTML-je (a fejléc: típus vagy sorszám, cím)
export function jatekModLapHTML(l, i, lepesSorszam) {
    const t = tipus(l);
    const fej = t === 'lepes'
        ? `<div class="jm-sorszam">${tr('rule_n', '{n}. szabály', { n: lepesSorszam })}</div>`
        : `<div class="jm-sorszam">${esc(blokkNev(t))}</div>`;
    const cim = l.cim ? `<h2 class="jm-cim">${esc(l.cim)}</h2>` : '';

    if (t === 'lepes') return `${fej}${cim}<div class="jm-szoveg">${lepesSzovegHTML(l.szoveg)}</div>`;
    if (t === 'szoveg') return `${fej}${cim}<div class="jm-szoveg">${bekezdesHTML(l.szoveg)}</div>`;

    if (t === 'tabla') {
        const sorok = sorokOf(l);
        const mod = adatOf(l).mod;
        if (mod !== 'huzas' && mod !== 'dobas') return `${fej}${cim}<div class="jm-szoveg">${tablaHTML(sorok)}${bekezdesHTML(l.szoveg)}</div>`;
        const a = allapotOf(i, () => ({ pakli: keverve(sorok.length), aktualis: null }));
        const lap = a.aktualis === null ? null : sorok[a.aktualis];
        const marad = mod === 'huzas' ? `<p class="jm-marad">${tr('cards_left', '{n} maradt', { n: a.pakli.length })}</p>` : '';
        const gombSzoveg = mod === 'huzas'
            ? (a.pakli.length ? tr('draw_card', 'Húzz lapot') : tr('reshuffle', 'Újrakeverés'))
            : tr('roll', 'Dobj');
        return `${fej}${cim}
            <div class="jm-huzott${lap ? '' : ' ures'}" aria-live="polite">
                ${lap ? `<b>${esc(lap.ha)}</b><span>${esc(lap.akkor)}</span>` : `<span>${tr('draw_hint', 'Nyomd meg a gombot')}</span>`}
            </div>
            ${marad}
            <button type="button" class="jsz-fo-gomb jm-huz" data-jm="huz">${gombSzoveg}</button>`;
    }

    if (t === 'pontozas') {
        const a0 = adatOf(l);
        const resztvevok = resztvevokOf(l);
        const a = allapotOf(i, () => ({ pontok: resztvevok.map(() => (a0.irany === 'le' ? Number(a0.kezdo) || 0 : 0)) }));
        return `${fej}${cim}
            <ul class="jm-pontozas">
                ${resztvevok.map((n, k) => `
                    <li>
                        <span class="jm-pont-nev">${esc(n)}</span>
                        <button type="button" class="jm-pont-gomb" data-jm="pont" data-k="${k}" data-d="-1" aria-label="${esc(tr('minus_one', '{name}: −1', { name: n }))}">−</button>
                        <b class="jm-pont-ertek">${a.pontok[k]}</b>
                        <button type="button" class="jm-pont-gomb" data-jm="pont" data-k="${k}" data-d="1" aria-label="${esc(tr('plus_one', '{name}: +1', { name: n }))}">+</button>
                    </li>`).join('')}
            </ul>
            <button type="button" class="jsz-link jm-nullaz" data-jm="nullaz">${tr('reset', 'Nullázás')}</button>`;
    }

    if (t === 'idozito') {
        const idozitok = idozitokOf(l);
        const a = allapotOf(i, () => ({ ora: idozitok.map(x => ({ marad: (Number(x.perc) || 1) * 60, fut: false, vege: null })) }));
        // ha közben másik lapon voltunk, a futó időzítő a záróidőpontjából számol tovább
        a.ora.forEach(o => {
            if (!o.fut) return;
            o.marad = Math.max(0, Math.round((o.vege - Date.now()) / 1000));
            if (o.marad === 0) o.fut = false;
        });
        return `${fej}${cim}
            <ul class="jm-idozitok">
                ${idozitok.map((x, k) => {
                    const o = a.ora[k];
                    return `
                    <li class="${o.marad === 0 ? 'lejart' : ''}">
                        <span class="jm-ido-nev">${esc(x.nev || tr('timer', 'Időzítő'))}</span>
                        <b class="jm-ido" data-k="${k}">${o.marad === 0 ? tr('time_up', 'Lejárt!') : ido(o.marad)}</b>
                        <button type="button" class="jsz-fo-gomb kicsi" data-jm="ido" data-k="${k}">${o.fut ? tr('pause', 'Szünet') : tr('start', 'Indítás')}</button>
                        <button type="button" class="jsz-link" data-jm="ido-vissza" data-k="${k}">${tr('reset', 'Nullázás')}</button>
                    </li>`;
                }).join('')}
            </ul>`;
    }
    return `${fej}${cim}`;
}

// Az interaktív gombok bekötése egy lapon; az ujrarajzol() a lap újrarajzolását kéri
export function jatekModLapBekotes(lap, l, i, ujrarajzol) {
    const t = tipus(l);
    const a = jmAllapot.get(i);
    lap.querySelectorAll('[data-jm]').forEach(g => g.addEventListener('click', () => {
        const k = Number(g.dataset.k);
        if (g.dataset.jm === 'huz') {
            const sorok = sorokOf(l);
            if (adatOf(l).mod === 'dobas') a.aktualis = Math.floor(Math.random() * sorok.length);
            else if (!a.pakli.length) { a.pakli = keverve(sorok.length); a.aktualis = null; }
            else a.aktualis = a.pakli.pop();
            navigator.vibrate?.(20);
        }
        if (g.dataset.jm === 'pont') a.pontok[k] += Number(g.dataset.d);
        if (g.dataset.jm === 'nullaz') {
            const a0 = adatOf(l);
            a.pontok = a.pontok.map(() => (a0.irany === 'le' ? Number(a0.kezdo) || 0 : 0));
        }
        if (g.dataset.jm === 'ido') {
            const o = a.ora[k];
            if (o.fut) { o.marad = Math.max(0, Math.round((o.vege - Date.now()) / 1000)); o.fut = false; }
            else if (o.marad > 0) { o.vege = Date.now() + o.marad * 1000; o.fut = true; }
        }
        if (g.dataset.jm === 'ido-vissza') {
            a.ora[k] = { marad: (Number(idozitokOf(l)[k].perc) || 1) * 60, fut: false, vege: null };
        }
        ujrarajzol();
    }));

    // futó időzítők: másodpercenként frissül a kijelzés, lejártkor rezeg
    clearInterval(idozitoKor);
    idozitoKor = null;
    if (t === 'idozito' && a?.ora.some(o => o.fut)) {
        idozitoKor = setInterval(() => {
            let ujra = false;
            a.ora.forEach((o, k) => {
                if (!o.fut) return;
                o.marad = Math.max(0, Math.round((o.vege - Date.now()) / 1000));
                const kijelzo = lap.querySelector(`.jm-ido[data-k="${k}"]`);
                if (kijelzo) kijelzo.textContent = o.marad === 0 ? tr('time_up', 'Lejárt!') : ido(o.marad);
                if (o.marad === 0) { o.fut = false; ujra = true; navigator.vibrate?.([300, 150, 300]); }
            });
            if (ujra) ujrarajzol();
        }, 500);
    }
}

export { lepesSzovegFelbont, lepesSzovegEpit };
