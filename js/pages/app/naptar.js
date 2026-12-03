// Főoldal: a csoport közös eseményei (Supabase "esemenyek" tábla). A "Közelgő események" kártya a mai és
// a későbbi eseményeket mutatja időrendben; a "+ Új" gombbal lehet újat felvenni, egy eseményre
// koppintva szerkeszteni vagy törölni. (Korábban itt volt a havi naptár is; azt kivettük.)
let esemenyekListaja = [];
let aktivEsemeny = null;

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

// Közelgő események kártya: az összes mai és későbbi esemény időrendben; ha nincs ilyen, egy rövid
// üzenet hív új esemény felvételére

function kirajzolKozelgoket() {
    const lista = document.getElementById('kozelgo-lista');
    if (!lista) return;
    const ma = datumKulcs(new Date());
    const kozelgok = esemenyekListaja
        .filter(e => e.datum >= ma)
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
