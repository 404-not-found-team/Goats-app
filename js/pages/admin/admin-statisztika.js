// Admin oldal: Statisztika fül. Csak superadminnak: az admin.js a jogosultság-ellenőrzés után tölti be,
// az admin_statisztika RPC a szerveren is ellenőriz (is_superadmin).
// - Időszak: 7 nap, 30 nap vagy Összes (az Összes havonta bontja a grafikont).
// - Csak összesített számok: csoportok, felhasználók, aktívak, csoportonként a tagok és az aktívak,
//   funkciónként a létrehozott elemek. Felhasználónkénti adatot az oldal nem mutat.
// - Aktív: aki az időszakban szavazott, tartozást, egyenlítést vagy naptáreseményt vett fel, vagy képet töltött fel.
// - Frissítés gomb: újra lekéri a jelenlegi állást (a gyorsítótár nélkül, mindig a szerverről).
// - Csoport törlése: a kuka gombbal, a csoport nevének begépelése után (képek + delete_group RPC).
// - Egy csoport részletei: a sorra koppintva (tagok, heti aktivitás, mit használnak, képek); a
//   Statisztika gombbal vissza az áttekintésre.
// - Inline stílus nincs: az oszlopok magassága osztályból jön (admin-stat-m0 … m10), a sávok <meter> elemek.
import * as adat from './admin-adat.js';
import { getState, refresh } from '../../hitelesites.js';

const $ = (id) => document.getElementById(id);

let napok = 30;           // null = Összes
let rendezes = 'aktivitas';
let csoportok = [];       // az utolsó betöltés csoportjai (a rendezéshez)
let keresSzam = 0;        // csak a legutóbbi kérés eredményét rajzoljuk ki
let reszletKeres = 0;     // ugyanez a csoport részleteinél
let nyitottCsoport = null; // a részletekben látható csoport ({ id, nev })

const FUNKCIOK = [
    ['szavazatok', () => tr('stats_votes', 'Ranglista-szavazatok')],
    ['tartozasok', () => tr('stats_debts', 'Tartozások')],
    ['egyenlitesek', () => tr('stats_settlements', 'Egyenlítések')],
    ['esemenyek', () => tr('stats_events', 'Naptáresemények')],
    ['kepek', () => tr('stats_pictures', 'Feltöltött képek')],
    ['jatekok', () => tr('stats_games', 'Goats Game játékok')],
];

function ujElem(tag, osztaly = '', szoveg = '') {
    const elem = document.createElement(tag);
    if (osztaly) elem.className = osztaly;
    if (szoveg !== '') elem.textContent = szoveg;
    return elem;
}

function allapot(szoveg, tipus) {
    const elem = $('adminStatAllapot');
    elem.textContent = szoveg;
    elem.className = `admin-allapot ${tipus ? `allapot-${tipus}` : ''}`;
}

const szam = (n) => Number(n || 0).toLocaleString(goatsNyelv.locale());

function sav(ertek, max, osztaly = '') {
    const meter = ujElem('meter', `admin-stat-sav ${osztaly}`.trim());
    meter.min = 0;
    meter.max = Math.max(1, max);
    meter.value = Math.min(ertek, meter.max);
    meter.setAttribute('aria-hidden', 'true'); // a számot a szöveg mondja el
    return meter;
}

// "ma", "tegnap", "5 napja", régebbinél a dátum
function mikor(ido) {
    if (!ido) return tr('stats_never', 'még nem volt');
    const datum = new Date(ido);
    const nap = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const kulonbseg = Math.round((nap(new Date()) - nap(datum)) / 86400000);
    if (kulonbseg <= 0) return tr('stats_today', 'ma');
    if (kulonbseg === 1) return tr('stats_yesterday', 'tegnap');
    if (kulonbseg < 60) return tr('stats_n_days_ago', '{n} napja', { n: kulonbseg });
    return datum.toLocaleDateString(goatsNyelv.locale(), { dateStyle: 'medium' });
}

function kartya(cimke, ertek, megjegyzes) {
    const doboz = ujElem('div', 'admin-stat-kartya');
    doboz.append(ujElem('span', 'admin-stat-cimke', cimke), ujElem('span', 'admin-stat-ertek', szam(ertek)));
    if (megjegyzes) doboz.append(ujElem('span', 'admin-stat-megjegyzes', megjegyzes));
    return doboz;
}

function osszesitoKirajzolasa(o = {}) {
    const arany = o.felhasznalok ? Math.round((o.aktiv || 0) / o.felhasznalok * 100) : 0;
    $('adminStatKartyak').replaceChildren(
        kartya(tr('stats_groups', 'Csoportok'), o.csoportok),
        kartya(tr('stats_users', 'Felhasználók'), o.felhasznalok),
        kartya(tr('stats_active', 'Aktív'), o.aktiv, tr('stats_active_share', '{pct}% a felhasználókból', { pct: arany })),
        kartya(tr('stats_no_group', 'Csoport nélkül'), o.csoport_nelkul),
    );
}

function grafikonKirajzolasa(pontok = [], havi = false) {
    const max = Math.max(1, ...pontok.map(p => p.aktiv || 0));
    const oszlopok = pontok.map((p, i) => {
        const szint = p.aktiv ? Math.max(1, Math.round(p.aktiv / max * 10)) : 0;
        const oszlop = ujElem('span', `admin-stat-oszlop admin-stat-m${szint}${i === pontok.length - 1 ? ' admin-stat-oszlop--utolso' : ''}`);
        const datum = new Date(`${p.nap}T00:00:00`);
        const cimke = havi
            ? datum.toLocaleDateString(goatsNyelv.locale(), { year: 'numeric', month: 'short' })
            : datum.toLocaleDateString(goatsNyelv.locale(), { month: 'short', day: 'numeric' });
        oszlop.title = `${cimke}: ${szam(p.aktiv)}`;
        return oszlop;
    });
    const grafikon = $('adminStatGrafikon');
    grafikon.replaceChildren(...oszlopok);
    grafikon.setAttribute('aria-label', tr('stats_chart_aria', 'Oszlopdiagram az aktív felhasználókról, a legtöbb: {max}', { max: szam(max) }));

    $('adminStatGrafikonLeiras').textContent = havi
        ? tr('stats_monthly', 'Havonta, az indulás óta')
        : tr('stats_daily_n', 'Naponta, az elmúlt {n} napban', { n: napok });
    const elso = pontok[0] ? new Date(`${pontok[0].nap}T00:00:00`) : null;
    $('adminStatTengelyEleje').textContent = !elso ? ''
        : havi ? elso.toLocaleDateString(goatsNyelv.locale(), { year: 'numeric', month: 'short' })
            : tr('stats_n_days_ago', '{n} napja', { n: napok });
}

function monogram(nev) {
    const szavak = String(nev || '?').trim().split(/\s+/).filter(Boolean);
    return (szavak.length > 1 ? szavak[0][0] + szavak[1][0] : (szavak[0] || '?').slice(0, 2)).toUpperCase();
}

// Kuka ikon (dekoráció, a gomb aria-labelje mondja el, mit csinál)
function kukaIkon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'].forEach(d => {
        const ut = document.createElementNS(ns, 'path');
        ut.setAttribute('d', d);
        svg.append(ut);
    });
    return svg;
}

async function csoportTorlese(cs, gomb) {
    const megerositve = await goatsAblak.begepeloMegerosites({
        cim: tr('delete_group', 'Csoport törlése'),
        szoveg: tr('confirm_delete_group', 'A csoport és MINDEN adata (tartozások, tervek, események...) véglegesen törlődik.\n\nA megerősítéshez írd be a csoport nevét: {name}', { name: cs.nev }),
        szo: cs.nev,
        gomb: tr('delete_group', 'Csoport törlése'),
    });
    if (!megerositve) return;

    gomb.disabled = true;
    allapot(tr('stats_deleting_group', 'Törlés: {name}…', { name: cs.nev }), null);
    const { error, kepHibak } = await adat.csoportTorlese(cs.id);
    if (error) {
        gomb.disabled = false;
        allapot(tr('err_stats_group_delete', 'A csoport törlése nem sikerült: {msg}', { msg: error.message || '' }), 'hiba');
        return;
    }
    // ha a saját csoportját törölte, a bejelentkezési állapot is frissüljön
    if (getState().group?.id === cs.id) await refresh();
    if (nyitottCsoport?.id === cs.id) attekintesre();
    await betoltes();
    allapot(kepHibak.length
        ? tr('err_some_images_delete', 'Néhány kép törlése nem sikerült, de a művelet folytatódik.')
        : tr('stats_group_deleted', 'A(z) {name} csoport törölve.', { name: cs.nev }), kepHibak.length ? 'hiba' : 'ok');
}

function csoportSor(cs) {
    const li = ujElem('li', 'admin-sor admin-stat-csoport');
    const megnyit = ujElem('button', 'admin-stat-csoport-gomb');
    megnyit.type = 'button';
    megnyit.addEventListener('click', () => csoportReszletek(cs));
    const jel = ujElem('span', 'admin-stat-monogram', monogram(cs.nev));
    jel.setAttribute('aria-hidden', 'true');

    const szoveg = ujElem('span', 'admin-sor-szoveg');
    const fej = ujElem('span', 'admin-stat-sor-fej');
    fej.append(
        ujElem('span', 'admin-sor-nev', cs.nev || '–'),
        ujElem('span', 'admin-sor-leiras', tr('stats_group_meta', '{members} tag · {active} aktív', { members: szam(cs.tagok), active: szam(cs.aktiv) })),
    );
    szoveg.append(
        fej,
        sav(cs.aktiv || 0, cs.tagok || 0),
        ujElem('span', 'admin-sor-leiras', tr('stats_last_activity', 'Utolsó aktivitás: {when}', { when: mikor(cs.utolso) })),
    );
    const torles = ujElem('button', 'admin-ikon-gomb veszelyes');
    torles.type = 'button';
    torles.setAttribute('aria-label', tr('stats_delete_group_aria', '{name} csoport törlése', { name: cs.nev || '–' }));
    torles.title = tr('delete_group', 'Csoport törlése');
    torles.append(kukaIkon());
    torles.addEventListener('click', () => csoportTorlese(cs, torles));

    megnyit.append(jel, szoveg);
    li.append(megnyit, torles);
    return li;
}

let kirajzoltSorrend = []; // a csoportlista sorrendje (id-k), a fókusz visszaállításához
const rendezettIndex = (id) => kirajzoltSorrend.indexOf(id) + 1;

function csoportokKirajzolasa() {
    const rendezett = [...csoportok].sort((a, b) => {
        if (rendezes === 'nev') return String(a.nev || '').localeCompare(String(b.nev || ''), goatsNyelv.locale());
        if (rendezes === 'tagok') return (b.tagok || 0) - (a.tagok || 0);
        // aktivitás: előbb az aktívak száma, egyezésnél a legutóbbi aktivitás
        return (b.aktiv || 0) - (a.aktiv || 0) || String(b.utolso || '').localeCompare(String(a.utolso || ''));
    });
    kirajzoltSorrend = rendezett.map(c => c.id);
    $('adminStatCsoportok').replaceChildren(...(rendezett.length
        ? rendezett.map(csoportSor)
        : [ujElem('li', 'admin-sor admin-ures', tr('stats_empty_groups', 'Még nincs csoport.'))]));
}

function funkciokKirajzolasa(f = {}) {
    const max = Math.max(1, ...FUNKCIOK.map(([kulcs]) => f[kulcs] || 0));
    $('adminStatFunkciok').replaceChildren(...FUNKCIOK.map(([kulcs, nev]) => {
        const li = ujElem('li', 'admin-sor admin-stat-funkcio');
        const fej = ujElem('div', 'admin-stat-sor-fej');
        fej.append(ujElem('span', 'admin-sor-nev', nev()), ujElem('span', 'admin-stat-darab', szam(f[kulcs])));
        li.append(fej, sav(f[kulcs] || 0, max, 'admin-stat-sav--zold'));
        return li;
    }));
}

// ---------- Egy csoport részletei ----------

function attekintesre() {
    nyitottCsoport = null;
    $('adminStatCsoport').hidden = true;
    $('adminStatAttekintes').hidden = false;
}

const meretSzoveg = (bajt) => {
    const mb = (bajt || 0) / (1024 * 1024);
    return mb >= 1 ? `${mb.toLocaleString(goatsNyelv.locale(), { maximumFractionDigits: 1 })} MB`
        : `${Math.round((bajt || 0) / 1024).toLocaleString(goatsNyelv.locale())} KB`;
};

function adatSor(cimke, ertek) {
    const li = ujElem('li', 'admin-sor admin-stat-adat');
    li.append(ujElem('span', 'admin-sor-leiras', cimke), ujElem('span', 'admin-stat-darab', ertek));
    return li;
}

function hetiGrafikon(hetek = []) {
    const max = Math.max(1, ...hetek.map(h => h.aktiv || 0));
    $('adminStatCsGrafikon').replaceChildren(...hetek.map((h, i) => {
        const het = ujElem('span', 'admin-stat-het');
        // a szám miatt legfeljebb 80% magas az oszlop (admin-stat-m0 … m8)
        const szint = h.aktiv ? Math.max(1, Math.round(h.aktiv / max * 8)) : 0;
        const oszlop = ujElem('span', `admin-stat-oszlop admin-stat-m${szint}${i === hetek.length - 1 ? ' admin-stat-oszlop--utolso' : ''}`);
        oszlop.title = tr('stats_week_of', '{date} hete: {n}', {
            date: new Date(`${h.het}T00:00:00`).toLocaleDateString(goatsNyelv.locale(), { month: 'short', day: 'numeric' }),
            n: szam(h.aktiv),
        });
        het.append(ujElem('span', 'admin-stat-het-szam', szam(h.aktiv)), oszlop);
        return het;
    }));
    $('adminStatCsGrafikon').setAttribute('aria-label', tr('stats_weekly_aria', 'Oszlopdiagram: aktív tagok hetente, 8 hét, {list}', {
        list: hetek.map(h => h.aktiv || 0).join(', '),
    }));
}

async function csoportReszletek(cs) {
    nyitottCsoport = { id: cs.id, nev: cs.nev };
    const sajat = ++reszletKeres;
    $('adminStatAttekintes').hidden = true;
    $('adminStatCsoport').hidden = false;
    $('adminStatCsMonogram').textContent = monogram(cs.nev);
    $('adminStatCsNev').textContent = cs.nev || '–';
    $('adminStatCsMeta').textContent = '';
    ['adminStatCsKartyak', 'adminStatCsGrafikon', 'adminStatCsFunkciok', 'adminStatCsAdatok'].forEach(id => $(id).replaceChildren());
    $('adminStatCsNev').focus();
    const allapotElem = $('adminStatCsAllapot');
    allapotElem.className = 'admin-allapot';
    allapotElem.textContent = tr('stats_loading', 'Betöltés…');

    const { data, error } = await adat.csoportStatisztika(cs.id);
    if (sajat !== reszletKeres || nyitottCsoport?.id !== cs.id) return;
    if (error) {
        allapotElem.className = 'admin-allapot allapot-hiba';
        allapotElem.textContent = tr('err_stats_group_load', 'A csoport adatainak betöltése nem sikerült. Lefutott már az admin_csoport_statisztika SQL-je?');
        return;
    }
    allapotElem.textContent = '';
    const d = data || {};
    const letrehozva = d.letrehozva ? new Date(d.letrehozva).toLocaleDateString(goatsNyelv.locale(), { dateStyle: 'medium' }) : '–';
    $('adminStatCsMeta').textContent = tr('stats_group_created', 'Létrehozva: {date} · {n} admin', { date: letrehozva, n: szam(d.adminok) });

    $('adminStatCsKartyak').replaceChildren(
        kartya(tr('stats_members', 'Tagok'), d.tagok),
        kartya(tr('stats_active_30', 'Aktív (30 nap)'), d.aktiv_30),
    );
    const utolso = ujElem('div', 'admin-stat-kartya');
    utolso.append(ujElem('span', 'admin-stat-cimke', tr('stats_last', 'Utolsó')), ujElem('span', 'admin-stat-ertek admin-stat-ertek--szoveg', mikor(d.utolso)));
    $('adminStatCsKartyak').append(utolso);

    hetiGrafikon(d.heti);

    const f = d.funkciok || {};
    const rendezett = [...FUNKCIOK].sort((a, b) => (f[b[0]] || 0) - (f[a[0]] || 0));
    const max = Math.max(1, ...rendezett.map(([k]) => f[k] || 0));
    $('adminStatCsFunkciok').replaceChildren(...rendezett.map(([kulcs, nev]) => {
        const li = ujElem('li', 'admin-sor admin-stat-funkcio');
        const fej = ujElem('div', 'admin-stat-sor-fej');
        fej.append(ujElem('span', 'admin-sor-nev', nev()), ujElem('span', 'admin-stat-darab', szam(f[kulcs])));
        li.append(fej, sav(f[kulcs] || 0, max, 'admin-stat-sav--zold'));
        return li;
    }));

    $('adminStatCsAdatok').replaceChildren(
        adatSor(tr('stats_stored_pictures', 'Tárolt képek'), `${szam(d.kepek_db)} · ${meretSzoveg(d.kepek_meret)}`),
        adatSor(tr('stats_admins', 'Adminok'), szam(d.adminok)),
    );
}

async function betoltes() {
    const sajat = ++keresSzam;
    const gomb = $('adminStatFrissites');
    if (gomb) gomb.disabled = true;
    allapot(tr('stats_loading', 'Betöltés…'), null);
    const { data, error } = await adat.statisztikaLekerese(napok);
    if (sajat !== keresSzam) return; // közben másik időszakot választottak
    if (gomb) gomb.disabled = false;

    if (error) {
        allapot(error.code === '42501'
            ? tr('err_no_permission', 'Nincs jogosultságod ehhez.')
            : tr('err_stats_load', 'A statisztika betöltése nem sikerült. Lefutott már az admin_statisztika SQL-je?'), 'hiba');
        return;
    }
    const ido = new Date().toLocaleTimeString(goatsNyelv.locale(), { hour: '2-digit', minute: '2-digit' });
    allapot(tr('stats_updated_at', 'Frissítve: {time}', { time: ido }), null);
    const d = data || {};
    osszesitoKirajzolasa(d.osszesito);
    grafikonKirajzolasa(d.grafikon, d.havi === true);
    csoportok = d.csoportok || [];
    csoportokKirajzolasa();
    funkciokKirajzolasa(d.funkciok);
}

export function indit() {
    const gombok = document.querySelectorAll('#adminStatIdoszak .admin-alful-gomb');
    gombok.forEach(gomb => {
        gomb.addEventListener('click', () => {
            gombok.forEach(g => g.setAttribute('aria-selected', String(g === gomb)));
            napok = gomb.dataset.napok ? Number(gomb.dataset.napok) : null;
            betoltes();
        });
    });
    $('adminStatFrissites')?.addEventListener('click', betoltes);
    $('adminStatVissza')?.addEventListener('click', () => {
        const id = nyitottCsoport?.id;
        attekintesre();
        // a fókusz visszakerül a csoport sorára
        if (id && rendezettIndex(id) > 0) {
            $('adminStatCsoportok').querySelector(`li:nth-child(${rendezettIndex(id)}) .admin-stat-csoport-gomb`)?.focus();
        }
    });
    $('adminStatCsTorles')?.addEventListener('click', () => {
        const cs = csoportok.find(c => c.id === nyitottCsoport?.id) || nyitottCsoport;
        if (cs) csoportTorlese(cs, $('adminStatCsTorles'));
    });
    $('adminStatRendezes')?.addEventListener('change', (e) => {
        rendezes = e.target.value;
        csoportokKirajzolasa();
    });
    betoltes();
}
