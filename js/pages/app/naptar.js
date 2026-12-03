// Főoldal: a csoport közös eseményei (Supabase "esemenyek" tábla). A "Közelgő események" kártya tetején
// egy kéthetes sáv (ez a hét és a jövő hét, hétfőtől), pöttyel azokon a napokon, ahol van esemény; alatta
// a mai naptól a sáv végéig tartó események időrendben. Egy napra bökve csak annak a napnak az eseményei
// látszanak (újra bökve vissza az összesre); üres, nem múltbeli napra bökve új esemény nyílik azzal a
// dátummal. A "+ Új" gombbal lehet újat felvenni, egy eseményre koppintva szerkeszteni vagy törölni.
let esemenyekListaja = [];
let aktivEsemeny = null;
let kivalasztottNap = null; // 'ÉÉÉÉ-HH-NN' vagy null (= a két hét összes eseménye)
const SAV_NAPOK = 14;

document.addEventListener('DOMContentLoaded', () => {
    initNaptar();
});

// aktualisGroupCode(): lásd js/segedek/csoport-kod.js (közös, minden klasszikus oldalscript használja)

async function initNaptar() {
    setupGombok();
    if (window.goatsAuth) await window.goatsAuth.ready;
    await betoltEsemenyek();
}

function setupGombok() {
    // Az esemény-ablakok × gombja (a háttérre kattintás és az Esc a közös goatsAblak.nyit-ból jön)
    document.getElementById('close-esemeny-modal')?.addEventListener('click', () => goatsAblak.zar('esemeny-modal'));
    document.getElementById('ment-esemeny-btn')?.addEventListener('click', mentUjEsemeny);
    document.getElementById('close-esemeny-reszletek-modal')?.addEventListener('click', () => goatsAblak.zar('esemeny-reszletek-modal'));

    // "Közelgő események" kártya: új esemény a mai dátummal
    document.getElementById('kozelgo-uj-gomb')?.addEventListener('click', () => ujEsemenyModal(datumKulcs(new Date())));

    document.getElementById('modosit-esemeny-btn')?.addEventListener('click', modositEsemeny);
    document.getElementById('torol-esemeny-btn')?.addEventListener('click', async () => {
        if (aktivEsemeny && await goatsAblak.megerosites(tr('confirm_delete_event', 'Biztosan törlöd ezt az eseményt: "{title}"?', { title: aktivEsemeny.cim }), { gomb: tr('delete', 'Törlés'), veszely: true })) {
            torolEsemeny(aktivEsemeny.id);
            goatsAblak.zar('esemeny-reszletek-modal');
        }
    });
}

// Előbb az utoljára látott események (azonnal), majd a friss lista a háttérben (js/segedek/adat-gyorsitotar.js)
async function betoltEsemenyek() {
    const groupCode = aktualisGroupCode();
    if (!groupCode) return;

    const lekero = async () => {
        const client = typeof _supabase !== 'undefined' ? _supabase : supabase;
        const { data, error } = await client
            .from('esemenyek')
            .select('*')
            .eq('group_code', groupCode);
        if (window.goatsHiba.hibaVan(error, 'az események betöltésekor')) {
            return undefined;
        }
        return data || [];
    };
    const megjelenito = (adat) => {
        esemenyekListaja = adat;
        kirajzolKozelgoket();
    };

    if (window.goatsAdatTar) await window.goatsAdatTar.betolt('esemenyek', lekero, megjelenito);
    else {
        const adat = await lekero();
        if (adat !== undefined) megjelenito(adat);
    }
}

// Helyi módosítás után a tárolt példány is frissül (a következő betöltés is a mostani állapotot mutatja)
function esemenyekTarolasa() {
    window.goatsAdatTar?.ir('esemenyek', esemenyekListaja);
}

function ujEsemenyModal(datum) {
    const datumInput = document.getElementById('esemeny-datum-input');
    if (datumInput) datumInput.value = datum;
    goatsAblak.nyit('esemeny-modal', { fokusz: '#esemeny-cim-input' });
}

// "ÉÉÉÉ-HH-NN" -> helyi Date (éjfél)
function datumbol(dString) {
    const [ev, honap, nap] = dString.split('-').map(Number);
    return new Date(ev, honap - 1, nap);
}

// "Ma" / "Holnap" / "4 nap múlva" / "2 napja"
function mikorSzoveg(dString) {
    const ma = new Date();
    ma.setHours(0, 0, 0, 0);
    const hanyNap = Math.round((datumbol(dString) - ma) / 86400000);
    if (hanyNap === 0) return tr('today', 'Ma');
    if (hanyNap === 1) return tr('tomorrow', 'Holnap');
    if (hanyNap > 1) return tr('in_days', '{n} nap múlva', { n: hanyNap });
    return tr('days_ago', '{n} napja', { n: -hanyNap });
}

// "ÉÉÉÉ-HH-NN" a helyi dátumból (az esemenyek.datum is ilyen formájú)
function datumKulcs(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// A sáv napjai: ennek a hétnek a hétfőjétől 14 nap
function savNapjai() {
    const hetfo = new Date();
    hetfo.setHours(0, 0, 0, 0);
    hetfo.setDate(hetfo.getDate() - ((hetfo.getDay() + 6) % 7));
    return Array.from({ length: SAV_NAPOK }, (_, i) => {
        const d = new Date(hetfo);
        d.setDate(hetfo.getDate() + i);
        return d;
    });
}

// A kéthetes sáv: fölötte a napok rövid neve, minden nap egy gomb (ma kiemelve, a múlt halványan,
// pötty ha van esemény, a kiválasztott nap keretezve)
function kirajzolSavot(napok, ma) {
    const sav = document.getElementById('kozelgo-naptar');
    if (!sav) return;
    const fejlec = napok.slice(0, 7).map(d => {
        const n = document.createElement('span');
        n.className = 'kn-hetnap';
        n.setAttribute('aria-hidden', 'true');
        n.textContent = d.toLocaleDateString(goatsNyelv.locale(), { weekday: 'short' }).replace('.', '');
        return n;
    });
    const gombok = napok.map(d => {
        const kulcs = datumKulcs(d);
        const db = esemenyekListaja.filter(e => e.datum === kulcs).length;
        const gomb = document.createElement('button');
        gomb.type = 'button';
        gomb.className = 'kn-nap';
        gomb.textContent = d.getDate();
        gomb.classList.toggle('ma', kulcs === ma);
        gomb.classList.toggle('mult', kulcs < ma);
        gomb.classList.toggle('van', db > 0);
        gomb.setAttribute('aria-pressed', String(kulcs === kivalasztottNap));
        const datumSzoveg = d.toLocaleDateString(goatsNyelv.locale(), { month: 'long', day: 'numeric', weekday: 'long' });
        gomb.setAttribute('aria-label', db ? tr('day_events', '{date}: {n} esemény', { date: datumSzoveg, n: db }) : datumSzoveg);
        gomb.addEventListener('click', () => napraBokes(kulcs, db, ma));
        return gomb;
    });
    sav.replaceChildren(...fejlec, ...gombok);
}

function napraBokes(kulcs, db, ma) {
    if (!db) {
        if (kulcs >= ma) ujEsemenyModal(kulcs); // üres nap: új esemény erre a napra
        return;
    }
    kivalasztottNap = kivalasztottNap === kulcs ? null : kulcs;
    kirajzolKozelgoket();
}

// Az alatta lévő lista: a kiválasztott nap eseményei, különben a mai naptól a sáv végéig
function kirajzolKozelgoket() {
    const lista = document.getElementById('kozelgo-lista');
    if (!lista) return;
    const napok = savNapjai();
    const ma = datumKulcs(new Date());
    const vege = datumKulcs(napok[napok.length - 1]);
    if (kivalasztottNap && !esemenyekListaja.some(e => e.datum === kivalasztottNap)) kivalasztottNap = null;
    kirajzolSavot(napok, ma);

    const kozelgok = esemenyekListaja
        .filter(e => (kivalasztottNap ? e.datum === kivalasztottNap : e.datum >= ma && e.datum <= vege))
        .sort((a, b) => a.datum.localeCompare(b.datum) || a.cim.localeCompare(b.cim));
    lista.replaceChildren(...kozelgok.map(kozelgoElem));
    const ures = document.getElementById('kozelgo-ures');
    if (ures) ures.hidden = kozelgok.length > 0;
}

function kozelgoElem(es) {
    const datum = datumbol(es.datum);
    const nap = datum.getDate();

    const elem = document.createElement('button');
    elem.type = 'button';
    elem.className = 'kozelgo-elem';

    const jelveny = document.createElement('span');
    jelveny.className = 'kozelgo-datum';
    const napSzam = document.createElement('b');
    napSzam.textContent = nap;
    const honapNev = document.createElement('span');
    honapNev.textContent = datum.toLocaleDateString(goatsNyelv.locale(), { month: 'short' }).replace('.', '');
    jelveny.append(napSzam, honapNev);

    const szoveg = document.createElement('span');
    szoveg.className = 'kozelgo-szoveg';
    const cim = document.createElement('b');
    cim.textContent = es.cim;
    const mikor = document.createElement('span');
    mikor.textContent = mikorSzoveg(es.datum);
    szoveg.append(cim, mikor);

    elem.append(jelveny, szoveg);
    elem.addEventListener('click', () => nyisdEsemenySzerkesztest(es));
    return elem;
}

// Szerkesztő modal megnyitása
function nyisdEsemenySzerkesztest(esemeny) {
    aktivEsemeny = esemeny;
    const cimInput = document.getElementById('szerkeszt-esemeny-cim');
    const datumInput = document.getElementById('szerkeszt-esemeny-datum');
    if (!cimInput || !datumInput) return;
    cimInput.value = esemeny.cim;
    datumInput.value = esemeny.datum;
    goatsAblak.nyit('esemeny-reszletek-modal');
}

async function modositEsemeny() {
    if (!aktivEsemeny) return;

    const cimInput = document.getElementById('szerkeszt-esemeny-cim');
    const datumInput = document.getElementById('szerkeszt-esemeny-datum');

    const ujCim = cimInput ? cimInput.value.trim() : '';
    const ujDatum = datumInput ? datumInput.value : '';

    if (!ujCim || !ujDatum) {
        return goatsAblak.toast(tr('err_title_date', 'Adj meg címet és dátumot.'), 'hiba');
    }

    try {
        const client = typeof _supabase !== 'undefined' ? _supabase : supabase;

        const { error } = await client
            .from('esemenyek')
            .update({ cim: ujCim, datum: ujDatum })
            .eq('id', aktivEsemeny.id);

        if (window.goatsHiba.hibaVan(error, 'az esemény módosításakor')) {
            goatsAblak.toast(tr('err_modify', 'Hiba a módosításkor: {msg}', { msg: error.message }), 'hiba');
            return;
        }

        const index = esemenyekListaja.findIndex(e => e.id === aktivEsemeny.id);
        if (index !== -1) {
            esemenyekListaja[index].cim = ujCim;
            esemenyekListaja[index].datum = ujDatum;
        }

        goatsAblak.zar('esemeny-reszletek-modal');
        esemenyekTarolasa();
        kirajzolKozelgoket();
    } catch (err) {
        console.error('Kivétel történt:', err);
        goatsAblak.toast(tr('err_modify_unexpected', 'Nem sikerült menteni a módosítást. Próbáld újra.'), 'hiba');
    }
}

async function mentUjEsemeny() {
    const groupCode = aktualisGroupCode();
    const cimInput = document.getElementById('esemeny-cim-input');
    const datumInput = document.getElementById('esemeny-datum-input');

    if (!groupCode) return goatsAblak.toast(tr('err_join_group_first', 'Előbb lépj be egy csoportba.'), 'hiba');
    if (!cimInput.value.trim() || !datumInput.value) {
        return goatsAblak.toast(tr('err_title_date', 'Adj meg címet és dátumot.'), 'hiba');
    }

    const ujEsemeny = {
        group_code: groupCode,
        cim: cimInput.value.trim(),
        datum: datumInput.value
    };

    const client = typeof _supabase !== 'undefined' ? _supabase : supabase;
    const { data, error } = await client
        .from('esemenyek')
        .insert([ujEsemeny])
        .select();

    if (window.goatsHiba.hibaVan(error, 'az esemény mentésekor', tr('err_saving', 'Nem sikerült menteni. Próbáld újra.'))) return;

    if (data) esemenyekListaja.push(data[0]);
    window.goatsKezdoLepesKesz?.('program');

    cimInput.value = '';
    datumInput.value = '';
    goatsAblak.zar('esemeny-modal');

    esemenyekTarolasa();
    kirajzolKozelgoket();
}

async function torolEsemeny(id) {
    const client = typeof _supabase !== 'undefined' ? _supabase : supabase;
    const { error } = await client
        .from('esemenyek')
        .delete()
        .eq('id', id);

    if (window.goatsHiba.hibaVan(error, 'az esemény törlésekor', tr('err_deleting', 'Nem sikerült törölni. Próbáld újra.'))) return;

    esemenyekListaja = esemenyekListaja.filter(e => e.id !== id);
    esemenyekTarolasa();
    kirajzolKozelgoket();
}
