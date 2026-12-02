// Tartozások oldal: saját egyenleg + csoport-táblázat címkékkel ("+3 000 Ákostól", "−500 Ferinek"), egy címkére
// koppintva a pár tételei (Kifizetve / Törlés, kölcsönös tartozásnál Egyenlítés); új tartozás közös költség-elosztással.
// Modul: az adatréteg (tartozasok-adat.js) végzi a Supabase-hívásokat; a pár tételei és az egyenlítés
// a tartozasok-egyenlites.js-ben vannak, csak első használatkor töltődnek be.
import { betolt } from '../../segedek/adat-gyorsitotar.js';
import { tartozasokLekerese, tartozasokMentese, tartozasTorlese, tartozasKifizetese } from './tartozasok-adat.js';

// Egy tartozás-sor (egy főre jutó rész) felső határa Ft-ban – az adatbázis is ezt kényszeríti ki
const MAX_TARTOZAS_FORE = 100000000;

window.onload = async function () {
    if (window.goatsAuth) await window.goatsAuth.ready;
    // Globálisan kikapcsolt tartozás-felvétel (FELADAT15): a gomb letiltva, a szerver is elutasítaná
    window.goatsKapcsolok?.funkcioGombTiltas(document.getElementById('tartozasHozzaadGomb'), 'funkcio_tartozas_felvetel');
    window.goatsKapcsolok?.funkcioGombTiltas(document.getElementById('uj-tartozas-gomb'), 'funkcio_tartozas_felvetel');
    window.goatsKapcsolok?.funkcioGombTiltas(document.getElementById('uj-tartozas-gomb-rovid'), 'funkcio_tartozas_felvetel');
    ujTartozasAblakBekotese();
    initMembersAndContainers();
    loadTartozasok(true);

    // Közös költség: előnézet és egyedi összegek élő frissítése
    document.getElementById('mennyiertInput')?.addEventListener('input', frissitKozosKoltseg);
    document.querySelectorAll('input[name="elosztasMod"]').forEach(r => r.addEventListener('change', frissitKozosKoltseg));
    document.getElementById('dropdownContent')?.addEventListener('change', frissitKozosKoltseg);
    document.getElementById('egyediOsszegek')?.addEventListener('input', frissitOsszesen);

    // Címkék, saját egyenleg sorai, pár-panel gombjai – egyszer felkötve, újrarajzoláskor is működik.
    // A .jobb-sav-ra kötjük (nem a konténerre), mert a pár-panel a konténeren KÍVÜL, de a .jobb-sav-on belül van.
    document.querySelector('.jobb-sav')?.addEventListener('click', kezeldTartozasKattintast);
    // Esc a pár-panelt csukja – de csak ha nem egy fölötte lévő ablakot zárt be épp
    // (azok az Esc-et "elfogyasztják": preventDefault, lásd ujTartozasAblakBekotese és ablakok.js)
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !e.defaultPrevented
            && document.getElementById('uj-tartozas-modal')?.hidden !== false) zardPart();
    });
};

// aktualisGroupCode(): lásd js/segedek/csoport-kod.js (közös, minden klasszikus oldalscript használja)

// Tagok: [{ user_id, display_name }] – az azonosító a kulcs, a név csak megjelenítés.
function aktualisTagok() {
    const allapot = window.goatsAuth?.getState();
    return (allapot?.members || []).map(m => ({ user_id: m.user_id, display_name: m.display_name }));
}

function tagNev(userId, tartalekNev) {
    const tag = aktualisTagok().find(m => m.user_id === userId);
    return tag ? tag.display_name : (tartalekNev || tr('deleted_member', 'Törölt tag'));
}

// Magyar részeshatározó-rag (-nak/-nek); más nyelven a név változatlan (a mondatot a fordítás adja)
function getNakNek(name) {
    if (!name) return '';
    if (window.goatsNyelv && goatsNyelv.aktualis() !== 'hu') return name;

    const lowerName = name.toLowerCase().trim();
    const melyMgh = ['a', 'á', 'o', 'ó', 'u', 'ú'];
    const vanBenneMely = lowerName.split('').some(char => melyMgh.includes(char));

    if (vanBenneMely) {
        return name + 'nak';
    }

    return name + 'nek';
}

const PALETTE = [
    '#470047',
    '#FF7F50',
    '#5D3FD3',
    '#15BF16',
    '#9C27B0',
    '#FF9800',
    '#00BCD4',
    '#E91E63',
    '#4CAF50',
    '#FFEB3B',
    '#3F51B5',
    '#009688',
    '#FF5722',
    '#795548',
    '#607D8B'
];

function getMemberColor(index) {
    if (index < PALETTE.length) {
        return PALETTE[index];
    }
    const extraIndex = index - PALETTE.length;
    return `hsl(${(extraIndex * 137.5) % 360}, 70%, 50%)`;
}

let selectedKinek = '';      // user_id

// A "Kinek?" és a "Ki tartozik?" lenyíló sorok az Új tartozás ablakban (css/elemek/ablak.css, .ablak-lenyilo):
// a sor végén a választott érték, koppintásra a sor alatt nyílik a lista (pipás sorok: rejtett rádió /
// jelölőnégyzet, a név, a végén a pipa).
const PIPA_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L19 7"></path></svg>';

function valasztoSor(tipus, nev, ertek, szoveg) {
    const sor = document.createElement('label');
    sor.className = 'ablak-sor ablak-valaszto';
    const input = document.createElement('input');
    input.type = tipus;
    input.name = nev;
    input.value = ertek;
    const felirat = document.createElement('span');
    felirat.className = 'ablak-sor-szoveg';
    felirat.textContent = szoveg;
    const pipa = document.createElement('span');
    pipa.className = 'ablak-pipa';
    pipa.innerHTML = PIPA_SVG; // állandó ikon, nem felhasználói adat
    sor.append(input, felirat, pipa);
    return { sor, input };
}

// Egy lenyíló sor nyitása/csukása (egyszerre csak egy lehet nyitva)
function lenyiloAllit(gombId, nyitva) {
    const gomb = document.getElementById(gombId);
    if (!gomb) return;
    gomb.setAttribute('aria-expanded', String(nyitva));
    document.getElementById(gomb.getAttribute('aria-controls')).hidden = !nyitva;
}

function lenyilokZarasa() {
    lenyiloAllit('kinekGomb', false);
    lenyiloAllit('kiTartozikGomb', false);
}

function lenyiloValt(gombId) {
    const nyitva = document.getElementById(gombId)?.getAttribute('aria-expanded') === 'true';
    lenyilokZarasa();
    lenyiloAllit(gombId, !nyitva);
}

function feliratBeallit(elem, szoveg) {
    const ures = !szoveg;
    elem.textContent = szoveg || tr('tap_to_choose', 'Válassz');
    elem.classList.toggle('ures', ures);
}

function frissitKinekFelirat() {
    const valasztott = document.querySelector('#kinekDropdownContent input:checked');
    feliratBeallit(document.getElementById('kinekDropdownLabel'),
        valasztott?.closest('label')?.querySelector('.ablak-sor-szoveg')?.textContent || '');
}

function frissitKiTartozikFelirat() {
    const dobozok = [...document.querySelectorAll('#dropdownContent input')];
    const jelolt = dobozok.filter(d => d.checked);
    let szoveg = '';
    if (jelolt.length && jelolt.length === dobozok.length) szoveg = tr('everyone', 'Mindenki');
    else if (jelolt.length > 2) szoveg = tr('n_people_selected', '{n} ember kiválasztva', { n: jelolt.length });
    else szoveg = jelolt.map(d => d.closest('label').querySelector('.ablak-sor-szoveg').textContent).join(', ');
    feliratBeallit(document.getElementById('dropdownBtnLabel'), szoveg);
}

// "Kinek?" alapból a bejelentkezett tag (nagy eséllyel neki tartoznak: az veszi fel, aki fizetett)
function kinekAlapra() {
    const sajat = sajatAzonosito();
    const radio = [...document.querySelectorAll('#kinekDropdownContent input')].find(i => i.value === sajat);
    if (radio) radio.checked = true;
    selectedKinek = radio ? sajat : '';
    frissitKinekFelirat();
}

function initMembersAndContainers() {
    const members = aktualisTagok();

    // Kinek tartozik? – egyválasztós (rádió); a név ragozva: "Zalánnak". Választás után becsukódik.
    const kinekContent = document.getElementById('kinekDropdownContent');
    if (kinekContent) {
        kinekContent.replaceChildren(...members.map(member => {
            const { sor, input } = valasztoSor('radio', 'kinek', member.user_id, getNakNek(member.display_name));
            input.addEventListener('change', () => {
                selectedKinek = member.user_id;
                frissitKinekFelirat();
                lenyiloAllit('kinekGomb', false);
                document.getElementById('kinekGomb')?.focus();
                frissitKozosKoltseg();
            });
            return sor;
        }));
        kinekAlapra();
    }

    // Ki tartozik? – többválasztós (jelölőnégyzet), nyitva marad; a költség-előnézetet a konténer
    // 'change' figyelője frissíti (window.onload)
    const dropdownContent = document.getElementById('dropdownContent');
    if (dropdownContent) {
        dropdownContent.replaceChildren(...members.map(member =>
            valasztoSor('checkbox', 'ki-tartozik', member.user_id, member.display_name).sor));
        dropdownContent.addEventListener('change', frissitKiTartozikFelirat);
        frissitKiTartozikFelirat();
    }

    document.getElementById('kinekGomb')?.addEventListener('click', () => lenyiloValt('kinekGomb'));
    document.getElementById('kiTartozikGomb')?.addEventListener('click', () => lenyiloValt('kiTartozikGomb'));

    // "Mindenki": ha nincs mindenki kijelölve, mindenkit kijelöl; ha igen, senkit
    document.getElementById('mindenki-gomb')?.addEventListener('click', () => {
        const dobozok = [...document.querySelectorAll('#dropdownContent input')];
        const mind = dobozok.length > 0 && dobozok.every(d => d.checked);
        dobozok.forEach(d => { d.checked = !mind; });
        frissitKiTartozikFelirat();
        frissitKozosKoltseg();
    });
}

function sajatAzonosito() {
    return window.goatsAuth?.getState()?.user?.id || null;
}

// Az utolsó betöltött összesítés ([{ados_id, hitelezo_id, nyitott_osszeg}]) – a címkék, a saját egyenleg
// és az egyenlítés-modal "előtte" összegei is ebből jönnek, nem kell külön RPC-hívás.
let osszesitesAdatok = [];

// A nyitott pár-panel: { ados, hitelezo } vagy null; és az elem, amelyik megnyitotta (bezáráskor oda megy a fókusz)
let nyitottPar = null;
let parNyitoElem = null;

function nyitottOsszeg(adosId, hitelezoId) {
    const sor = osszesitesAdatok.find(s => s.ados_id === adosId && s.hitelezo_id === hitelezoId);
    return sor ? Number(sor.nyitott_osszeg) : 0;
}

// Oldalbetöltéskor (elsoBetoltes) előbb az utoljára látott tartozások jelennek meg azonnal, a friss
// adat a háttérben érkezik (js/segedek/adat-gyorsitotar.js); módosítás utáni újratöltésnél csak a friss
async function loadTartozasok(elsoBetoltes = false) {
    const groupCode = aktualisGroupCode();

    await betolt('tartozasok', () => tartozasokLekerese(groupCode), megjelenitTartozasok, { taroltElobb: elsoBetoltes === true });
}

// Magyar ablativusz-rag (-tól/-től), a getNakNek párja; más nyelven a név változatlan
function getTolTol(name) {
    if (!name) return '';
    if (window.goatsNyelv && goatsNyelv.aktualis() !== 'hu') return name;
    const vanBenneMely = name.toLowerCase().split('').some(c => 'aáoóuú'.includes(c));
    return name + (vanBenneMely ? 'tól' : 'től');
}

// Ezres tagolás "Ft" nélkül (a címkékben: "+3 000 Ákostól")
function formatSzam(szam) {
    return String(Math.round(szam)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

// Kerek monogram a tag színével (a szín a tag eredeti sorszámából jön, így nem változik)
function tagAvatar(member, index) {
    const avatar = document.createElement('span');
    avatar.className = 'tag-avatar';
    if (index !== -1) avatar.classList.add(szinOsztaly(getMemberColor(index)));
    avatar.setAttribute('aria-hidden', 'true');
    // monogram: az első két szó kezdőbetűje ("Kiss Ákos" → "KÁ"), egy szónál az első betű
    // (a régi "első két karakter" a "404 not found"-ból "40"-et csinált)
    const szavak = (member?.display_name || '?').trim().split(/\s+/).filter(Boolean);
    avatar.textContent = szavak.slice(0, 2).map(sz => [...sz][0]).join('').toUpperCase() || '?';
    return avatar;
}

function megjelenitTartozasok(adat) {
    const members = aktualisTagok();
    osszesitesAdatok = (adat.osszesites || []).filter(s => Number(s.nyitott_osszeg) > 0);

    rajzolCsoportot(members);
    rajzolRegiTeteleket(members, adat.legacy || []);
    frissitSajatEgyenleget(members);

    // A nyitott panel a friss számokat mutassa (kifizetés, törlés, egyenlítés után)
    if (nyitottPar) nyisdPart(nyitottPar.ados, nyitottPar.hitelezo, { frissites: true });
}

// Egy címke: zöld "+850 Feritől" (ennyi jár a sor tagjának) vagy piros "−500 Ferinek" (ennyivel tartozik)
function cimke(adosId, hitelezoId, osszeg, plusz) {
    const gomb = document.createElement('button');
    gomb.type = 'button';
    gomb.className = `tartozas-cimke ${plusz ? 'plusz' : 'minusz'}`;
    gomb.dataset.ados = adosId;
    gomb.dataset.hitelezo = hitelezoId;
    gomb.textContent = plusz
        ? tr('chip_from', '+{amount} {name}', { amount: formatSzam(osszeg), name: getTolTol(tagNev(adosId)) })
        : tr('chip_to', '−{amount} {name}', { amount: formatSzam(osszeg), name: getNakNek(tagNev(hitelezoId)) });
    if (nyitottPar && nyitottPar.ados === adosId && nyitottPar.hitelezo === hitelezoId) gomb.classList.add('kivalasztva');
    return gomb;
}

// A csoport-táblázat: tagonként egy sor (a saját elöl), benne a nyitott tartozásai címkékként
function rajzolCsoportot(members) {
    const kontener = document.getElementById('csoport-sorok');
    if (!kontener) return;
    const sajatId = sajatAzonosito();
    const sorrend = members.map((member, index) => ({ member, index }))
        .sort((a, b) => (b.member.user_id === sajatId) - (a.member.user_id === sajatId));

    kontener.replaceChildren(...sorrend.map(({ member, index }) => {
        const sor = document.createElement('div');
        sor.className = 'csoport-sor';
        sor.classList.toggle('sajat', member.user_id === sajatId);

        const nevElem = document.createElement('span');
        nevElem.className = 'csoport-nev';
        const nevSzoveg = document.createElement('span');
        nevSzoveg.textContent = member.display_name;
        nevElem.append(tagAvatar(member, index), nevSzoveg);
        if (member.user_id === sajatId) {
            const te = document.createElement('span');
            te.className = 'te-jelveny';
            te.textContent = tr('you_badge', 'Te');
            nevElem.appendChild(te);
        }

        const cimkek = document.createElement('span');
        cimkek.className = 'csoport-cimkek';
        const jar = osszesitesAdatok.filter(s => s.hitelezo_id === member.user_id);
        const tartozik = osszesitesAdatok.filter(s => s.ados_id === member.user_id);
        jar.forEach(s => cimkek.appendChild(cimke(s.ados_id, s.hitelezo_id, s.nyitott_osszeg, true)));
        tartozik.forEach(s => cimkek.appendChild(cimke(s.ados_id, s.hitelezo_id, s.nyitott_osszeg, false)));
        if (!cimkek.children.length) {
            const ures = document.createElement('span');
            ures.className = 'csoport-ures';
            ures.textContent = tr('no_open_debt_short', 'Nincs nyitott tartozás');
            cimkek.appendChild(ures);
        }

        sor.append(nevElem, cimkek);
        return sor;
    }));
}

// Régi, azonosító nélküli sorok (nem állíthatók párba se egyenlítéshez, se összevonáshoz): egyszerű lista törléssel
function rajzolRegiTeteleket(members, legacy) {
    const kontener = document.getElementById('regi-tetelek');
    if (!kontener) return;
    const tagByName = nev => members.find(m => m.display_name === nev);
    const nevE = (id, nev) => (id ? tagNev(id) : (tagByName(nev)?.display_name || nev || tr('deleted_member', 'Törölt tag')));

    if (legacy.length === 0) {
        kontener.hidden = true;
        kontener.replaceChildren();
        return;
    }
    const cim = document.createElement('h3');
    cim.textContent = tr('old_items', 'Régi tételek');
    // ugyanolyan sorok, mint a pár-panelen (css/elemek/tartozasok-egyenlitese.css, .par-sor), a végén kuka
    const csoport = document.createElement('div');
    csoport.className = 'ablak-csoport par-csoport';
    csoport.append(...legacy.map(item => {
        const sor = document.createElement('div');
        sor.className = 'par-sor tetel-sor';
        const szoveg = document.createElement('span');
        szoveg.className = 'par-sor-szoveg tetel-miert';
        szoveg.textContent = tr('old_debt_row', '{debtor} → {creditor}: {why}', {
            debtor: nevE(item.ados_id, item.kitartozik), creditor: nevE(item.hitelezo_id, item.kinek), why: item.miert,
        });
        const osszeg = document.createElement('span');
        osszeg.className = 'tetel-osszeg tetel-osszeg-fo';
        osszeg.textContent = formatFt(Number(item.mennyiert) || 0);
        const torles = document.createElement('button');
        torles.type = 'button';
        torles.className = 'par-ikon-gomb torles';
        torles.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"></path><path d="M10 11v6M14 11v6"></path><path d="M6 7l1 13h10l1-13"></path><path d="M9 7V4h6v3"></path></svg>';
        torles.setAttribute('aria-label', tr('delete_item_aria', 'Törlés: {what}', { what: item.miert }));
        torles.title = tr('delete', 'Törlés');
        torles.addEventListener('click', () => deleteTartozas(item.id));
        sor.append(szoveg, osszeg, torles);
        return sor;
    }));
    kontener.replaceChildren(cim, csoport);
    kontener.hidden = false;
}

// "Az én egyenlegem": nettó egyenleg (+ jár, − tartozol), alatta kinek tartozom és ki tartozik nekem
function frissitSajatEgyenleget(members) {
    const doboz = document.getElementById('sajat-egyenleg');
    const sajatId = sajatAzonosito();
    if (!doboz || !sajatId || !members.some(m => m.user_id === sajatId)) {
        if (doboz) doboz.hidden = true;
        return;
    }

    const tartozom = osszesitesAdatok.filter(s => s.ados_id === sajatId);
    const nekem = osszesitesAdatok.filter(s => s.hitelezo_id === sajatId);
    const osszesen = sorok => sorok.reduce((a, s) => a + Number(s.nyitott_osszeg), 0);
    const netto = osszesen(nekem) - osszesen(tartozom);

    const nettoElem = document.getElementById('egyenleg-netto');
    nettoElem.textContent = (netto > 0 ? '+' : netto < 0 ? '−' : '') + formatFt(Math.abs(netto));
    nettoElem.classList.toggle('egyenleg-nekem', netto > 0);
    nettoElem.classList.toggle('egyenleg-tartozom', netto < 0);

    const sor = (s, masikId, szoveg, irany) => {
        const index = members.findIndex(m => m.user_id === masikId);
        const gomb = document.createElement('button');
        gomb.type = 'button';
        gomb.className = 'egyenleg-sor';
        gomb.dataset.ados = s.ados_id;
        gomb.dataset.hitelezo = s.hitelezo_id;
        const szovegElem = document.createElement('span');
        szovegElem.className = 'egyenleg-sor-szoveg';
        szovegElem.textContent = szoveg;
        const osszegElem = document.createElement('b');
        osszegElem.className = irany;
        osszegElem.textContent = formatFt(s.nyitott_osszeg);
        gomb.append(tagAvatar(members[index], index), szovegElem, osszegElem);
        return gomb;
    };
    const csoport = (cimKulcs, cimAlap, gombok) => {
        if (!gombok.length) return [];
        const cim = document.createElement('h3');
        cim.className = 'egyenleg-alcim';
        cim.textContent = tr(cimKulcs, cimAlap);
        return [cim, ...gombok];
    };

    const elemek = [
        ...csoport('you_owe_heading', 'Te tartozol', tartozom.map(s => sor(s, s.hitelezo_id, getNakNek(tagNev(s.hitelezo_id)), 'egyenleg-tartozom'))),
        ...csoport('owed_to_you_heading', 'Neked tartoznak', nekem.map(s => sor(s, s.ados_id, tagNev(s.ados_id), 'egyenleg-nekem'))),
    ];
    if (elemek.length === 0) {
        const ures = document.createElement('p');
        ures.className = 'egyenleg-ures';
        ures.textContent = tr('no_open_debts', 'Nincs nyitott tartozásod, és neked sem tartozik senki.');
        elemek.push(ures);
    }
    document.getElementById('egyenleg-sorok').replaceChildren(...elemek);
    doboz.hidden = false;
}

// ---------- Pár-panel (egy adós–hitelező pár tételei; telefonon alulról felcsúszó lap) ----------

async function nyisdPart(adosId, hitelezoId, { frissites = false } = {}) {
    const panel = document.getElementById('par-reszletek');
    if (!panel) return;
    nyitottPar = { ados: adosId, hitelezo: hitelezoId };
    if (!frissites) document.getElementById('par-lab').hidden = true; // másik pár: a betöltésig ne a régi összeg látsszon

    document.querySelectorAll('.tartozas-cimke').forEach(c =>
        c.classList.toggle('kivalasztva', c.dataset.ados === adosId && c.dataset.hitelezo === hitelezoId));

    const osszeg = nyitottOsszeg(adosId, hitelezoId);
    const ellen = nyitottOsszeg(hitelezoId, adosId);
    // fejléc: "Zalán → Feri"; alatta nagyban a nyitott összeg és egy mondatban, ki kinek tartozik
    document.getElementById('par-cim').textContent = `${tagNev(adosId)} → ${tagNev(hitelezoId)}`;
    const osszegElem = document.getElementById('par-osszeg');
    osszegElem.textContent = osszeg > 0 ? formatFt(osszeg) : tr('settled_short', 'rendezve');
    osszegElem.classList.toggle('rendezve', osszeg <= 0);
    document.getElementById('par-alcim').textContent =
        tr('pair_title', '{debtor} tartozik {creditor}', { debtor: tagNev(adosId), creditor: getNakNek(tagNev(hitelezoId)) });

    // Kölcsönös tartozásnál beszámítás: bárki csoporttag indíthatja (mint a törlést is)
    const egyenlites = document.getElementById('par-egyenlites');
    if (osszeg > 0 && ellen > 0) {
        const info = document.createElement('span');
        info.className = 'par-egyenlites-szoveg';
        info.textContent = tr('pair_reverse', 'Közben {creditor} is tartozik {debtor}: {amount}', {
            creditor: tagNev(hitelezoId), debtor: getNakNek(tagNev(adosId)), amount: formatFt(ellen),
        });
        const gomb = document.createElement('button');
        gomb.type = 'button';
        gomb.className = 'gomb-egyenlit';
        gomb.textContent = tr('settle', 'Egyenlítés');
        egyenlites.replaceChildren(info, gomb);
        egyenlites.hidden = false;
    } else {
        egyenlites.replaceChildren();
        egyenlites.hidden = true;
    }

    document.getElementById('par-hatter').hidden = false;
    panel.hidden = false;
    document.body.classList.add('par-nyitva');
    if (!frissites) document.getElementById('par-cim').focus({ preventScroll: window.innerWidth > 600 });

    const modul = await import('./tartozasok-egyenlites.js');
    const nyitottTetelek = await modul.toltsReszleteket(document.getElementById('par-tetelek'), adosId, hitelezoId);
    if (nyitottTetelek) mindKifizetveGomb(nyitottTetelek);
}

// ---------- "Mind kifizetve" (a pár-panel alján) ----------
// Az összes nyitott tétel egyszerre kifizetettnek jelölve (egy megerősítéssel); nem vonható vissza.
let mindKifizetendo = [];

function mindKifizetveGomb(tetelek) {
    mindKifizetendo = tetelek;
    const osszesen = tetelek.reduce((s, t) => s + t.nyitott, 0);
    document.getElementById('par-lab').hidden = tetelek.length === 0;
    document.getElementById('par-mind-kifizetve').textContent =
        tr('pay_all', 'Mind kifizetve · {amount}', { amount: formatFt(osszesen) });
}

async function mindKifizetve() {
    const tetelek = mindKifizetendo;
    if (tetelek.length === 0) return;
    const osszesen = tetelek.reduce((s, t) => s + t.nyitott, 0);
    const igen = await goatsAblak.megerosites(
        tr('confirm_pay_all', 'Mind a(z) {n} nyitott tételt kifizetettnek jelölöd ({amount})? Ezt később nem lehet visszavonni.',
            { n: tetelek.length, amount: formatFt(osszesen) }),
        { gomb: tr('mark_paid', 'Kifizetve') });
    if (!igen) return;
    const gomb = document.getElementById('par-mind-kifizetve');
    gomb.disabled = true;
    let hiba = null;
    for (const t of tetelek) {
        hiba = await tartozasKifizetese(t.id);
        if (hiba) break; // ami addig sikerült, az kifizetve marad
    }
    gomb.disabled = false;
    if (hiba) goatsAblak.toast(hiba.message || tr('err_paid', 'A kifizetés rögzítése nem sikerült.'), 'hiba');
    else goatsAblak.toast(tr('marked_paid_all', 'Kifizetve.'), 'ok');
    loadTartozasok();
}

function zardPart() {
    const panel = document.getElementById('par-reszletek');
    if (!panel || panel.hidden) return;
    nyitottPar = null;
    panel.hidden = true;
    document.getElementById('par-hatter').hidden = true;
    document.body.classList.remove('par-nyitva');
    document.querySelectorAll('.tartozas-cimke.kivalasztva').forEach(c => c.classList.remove('kivalasztva'));
    if (parNyitoElem?.isConnected) parNyitoElem.focus();
    parNyitoElem = null;
}

// Egy kattintás-figyelő az egész elrendezésen (delegálás, mert a címkék minden betöltéskor újraépülnek)
async function kezeldTartozasKattintast(e) {
    const nyito = e.target.closest('.tartozas-cimke, .egyenleg-sor');
    if (nyito) {
        const { ados, hitelezo } = nyito.dataset;
        if (nyitottPar && nyitottPar.ados === ados && nyitottPar.hitelezo === hitelezo) {
            zardPart();
            return;
        }
        parNyitoElem = nyito;
        nyisdPart(ados, hitelezo);
        return;
    }

    if (e.target.closest('#par-bezar') || e.target.closest('#par-hatter')) {
        zardPart();
        return;
    }

    if (e.target.closest('#par-mind-kifizetve')) {
        mindKifizetve();
        return;
    }

    if (e.target.closest('.gomb-egyenlit') && nyitottPar) {
        const { ados: adosId, hitelezo: hitelezoId } = nyitottPar;
        const modul = await import('./tartozasok-egyenlites.js');
        modul.nyitEgyenlitesModal({
            aId: adosId,
            aNev: tagNev(adosId),
            bId: hitelezoId,
            bNev: tagNev(hitelezoId),
            aTartozikBnek: nyitottOsszeg(adosId, hitelezoId),
            bTartozikAnak: nyitottOsszeg(hitelezoId, adosId),
            beszamithato: Math.min(nyitottOsszeg(adosId, hitelezoId), nyitottOsszeg(hitelezoId, adosId)),
        });
    }
}

// Kifizetve: a tétel nyitott része rendezettnek számít (az előzményekben látszik, nem vonható vissza)
async function kifizetTartozas(id) {
    const hiba = await tartozasKifizetese(id);
    if (hiba) {
        goatsAblak.toast(hiba.message || tr('err_paid', 'A kifizetés rögzítése nem sikerült.'), 'hiba');
        return;
    }
    goatsAblak.toast(tr('marked_paid', 'Kifizetve.'), 'ok');
    loadTartozasok();
}

// Törlés: a tétel végleg eltűnik (pl. tévesen felvett tartozás) – ezért előtte megerősítés
async function deleteTartozas(id) {
    const biztos = await goatsAblak.megerosites(
        tr('confirm_delete_debt', 'Biztosan törlöd ezt a tételt? Nem lehet visszavonni. Ha kifizették, inkább a „Kifizetve” gombot használd.'),
        { gomb: tr('delete', 'Törlés'), veszely: true });
    if (!biztos) return;
    if (!await tartozasTorlese(id, aktualisGroupCode())) {
        goatsAblak.toast(tr('err_deleting', 'Nem sikerült törölni. Próbáld újra.'), 'hiba');
        return;
    }

    loadTartozasok();
}

// ---------- Közös költség elosztása ----------

// Ezres tagolás szóközzel ("2 500 Ft"). A hu-HU locale 4 jegyű számoknál nem tagol, ezért kézzel.
function formatFt(szam) {
    const egesz = String(Math.round(szam));
    return `${egesz.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} Ft`;
}

// Kétállású választó: "egyenlo" (alapértelmezett) vagy "egyedi"
function egyenloElosztasE() {
    const valasztott = document.querySelector('input[name="elosztasMod"]:checked');
    return !valasztott || valasztott.value === 'egyenlo';
}

function kijeloltResztvevok() {
    return Array.from(document.querySelectorAll('#dropdownContent input[type="checkbox"]:checked')).map(cb => cb.value);
}

function osszegErtek() {
    const ertek = parseFloat(document.getElementById('mennyiertInput')?.value);
    return Number.isFinite(ertek) && ertek > 0 ? Math.round(ertek) : null;
}

function tagNeve(id) {
    return aktualisTagok().find(m => m.user_id === id)?.display_name || '';
}

// Egyenlő elosztás. A maradék forint a hitelezőnél marad, ha ő is résztvevő,
// különben az első résztvevő kapja. A hitelező saját része nem tartozás, nincs hozzá sor.
function egyenloAdatok(osszeg, resztvevok, hitelezo) {
    const n = resztvevok.length;
    const resz = Math.floor(osszeg / n);
    const maradek = osszeg - resz * n;
    const maradekGazda = resztvevok.includes(hitelezo) ? hitelezo : resztvevok[0];
    return { n, resz, maradek, maradekGazda };
}

function egyenloSorok(osszeg, resztvevok, hitelezo) {
    const { resz, maradek, maradekGazda } = egyenloAdatok(osszeg, resztvevok, hitelezo);
    return resztvevok
        .filter(id => id !== hitelezo)
        .map(id => ({ adosId: id, osszeg: resz + (id === maradekGazda ? maradek : 0) }));
}

// Egyedi összegek résztvevőnként (a mezők a #egyediOsszegek konténerben vannak)
function egyediOsszegekOlvas() {
    const map = {};
    document.querySelectorAll('#egyediOsszegek input').forEach(i => {
        map[i.dataset.id] = Math.round(parseFloat(i.value) || 0);
    });
    return map;
}

function egyediMezok(osszeg, resztvevok) {
    const konténer = document.getElementById('egyediOsszegek');
    if (!konténer) return;
    const elozo = egyediOsszegekOlvas();
    const alap = Math.floor(osszeg / resztvevok.length);

    konténer.replaceChildren(...resztvevok.map(id => {
        // C-sor: balra a név, jobbra az összeg (css/elemek/ablak.css)
        const sor = document.createElement('label');
        sor.className = 'ablak-sor';
        const nev = document.createElement('span');
        nev.className = 'ablak-sor-szoveg';
        nev.textContent = tagNeve(id);
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.inputMode = 'numeric';
        input.className = 'ablak-mezo jobbra egyedi-input';
        input.dataset.id = id;
        input.setAttribute('aria-label', tr('amount_of', '{name} összege', { name: tagNeve(id) }));
        input.value = elozo[id] !== undefined ? elozo[id] : alap;
        sor.append(nev, input);
        return sor;
    }));
}

// Összeg-ellenőrző sor: szöveggel és színnel is jelez (nem csak színnel)
function frissitOsszesen() {
    const elonezet = document.getElementById('elosztasElonezet');
    const osszeg = osszegErtek();
    if (!elonezet || egyenloElosztasE() || !osszeg) return;
    const map = egyediOsszegekOlvas();
    const sum = kijeloltResztvevok().reduce((a, id) => a + (map[id] || 0), 0);
    const kulonbseg = osszeg - sum;
    elonezet.classList.remove('hiba', 'ok');
    if (kulonbseg === 0) {
        elonezet.textContent = ``;
        //elonezet.classList.add('ok');
    } else if (kulonbseg > 0) {
        elonezet.textContent = tr('amount_missing', 'Még {amount} hiányzik', { amount: formatFt(kulonbseg) });
        elonezet.classList.add('hiba');
    } else {
        elonezet.textContent = tr('amount_over', '{amount} többet osztottál be a kelleténél', { amount: formatFt(-kulonbseg) });
        elonezet.classList.add('hiba');
    }
}

// Élő előnézet: egyenlő elosztásnál "4 fő × 2 500 Ft", egyedinél összeg-ellenőrzés
function frissitKozosKoltseg() {
    const konténer = document.getElementById('egyediOsszegek');
    const egyenlo = egyenloElosztasE();
    if (konténer) konténer.classList.toggle('hidden', egyenlo);

    const elonezet = document.getElementById('elosztasElonezet');
    if (!elonezet) return;
    const resztvevok = kijeloltResztvevok();
    const osszeg = osszegErtek();
    elonezet.classList.remove('hiba', 'ok');

    if (!osszeg || resztvevok.length === 0) {
        elonezet.textContent = '';
        if (!egyenlo && konténer) konténer.replaceChildren();
        return;
    }

    if (egyenlo) {
        const { n, resz, maradek } = egyenloAdatok(osszeg, resztvevok, selectedKinek);
        let szoveg = tr('n_people_times', '{n} fő × {amount}', { n, amount: formatFt(resz) });
        if (maradek > 0) szoveg += ` `;
        elonezet.textContent = szoveg;
    } else {
        egyediMezok(osszeg, resztvevok);
        frissitOsszesen();
    }
}

// Sorok a felvitel előtt. Hibaüzenetet ad vissza, ha az elosztás nem helyes.
function tartozasSorok(osszeg, resztvevok, hitelezo) {
    if (egyenloElosztasE()) {
        return { sorok: egyenloSorok(osszeg, resztvevok, hitelezo), mod: null };
    }
    const map = egyediOsszegekOlvas();
    const sum = resztvevok.reduce((a, id) => a + (map[id] || 0), 0);
    if (sum !== osszeg) {
        return { hiba: tr('err_custom_sum', 'Az egyedi összegek összege ({sum}) nem egyezik a teljes összeggel ({total}).', { sum: formatFt(sum), total: formatFt(osszeg) }) };
    }
    const sorok = resztvevok
        .filter(id => id !== hitelezo && (map[id] || 0) > 0)
        .map(id => ({ adosId: id, osszeg: map[id] }));
    return { sorok, mod: 'egyedi összegek' };
}

// Az RLS-hibákat érthető magyar üzenetre fordítjuk (a szabályt maga az adatbázis tartja)
function tartozasHiba(error) {
    const uzenet = error?.message || '';
    if (/row-level security|policy/i.test(uzenet)) {
        return tr('err_debt_no_permission', 'Ehhez nincs jogosultságod: csak a csoport tagjai rögzíthetnek tartozást.');
    }
    if (/foreign key|violates/i.test(uzenet)) {
        return tr('err_member_not_in_group', 'A kiválasztott tag nem tagja ennek a csoportnak.');
    }
    return tr('err_saving', 'Nem sikerült menteni. Próbáld újra.');
}

// ---------- Új tartozás ablak (a fejléc "Új tartozás" gombjára nyílik) ----------

function nyisdUjTartozasModal() {
    if (window.goatsKapcsolok && !window.goatsKapcsolok.funkcioEngedelyezett('funkcio_tartozas_felvetel')) {
        goatsAblak.toast(window.goatsKapcsolok.TILTVA_SZOVEG, 'info');
        return;
    }
    // bezáráskor ide tér vissza a fókusz (a fejléc teljes vagy rövid "+" gombja, amelyik látszik)
    ujTartozasNyito = document.activeElement;
    document.getElementById('uj-tartozas-modal').hidden = false;
    document.getElementById('mennyiertInput')?.focus();
}

let ujTartozasNyito = null;

function zardUjTartozasModal() {
    lenyilokZarasa();
    document.getElementById('uj-tartozas-modal').hidden = true;
    if (ujTartozasNyito?.isConnected) ujTartozasNyito.focus();
    ujTartozasNyito = null;
}

// Bezárás a háttérre kattintva (gépen) és Esc-re
function ujTartozasAblakBekotese() {
    const ablak = document.getElementById('uj-tartozas-modal');
    if (!ablak) return;
    ablak.addEventListener('click', (e) => { if (e.target === ablak) zardUjTartozasModal(); });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || ablak.hidden || e.defaultPrevented) return;
        e.preventDefault();
        // ha egy lenyíló lista nyitva van, az Esc előbb azt csukja be
        const nyitottGomb = ablak.querySelector('.ablak-lenyilo-gomb[aria-expanded="true"]');
        if (nyitottGomb) {
            lenyilokZarasa();
            nyitottGomb.focus();
            return;
        }
        zardUjTartozasModal();
    });
}

async function addTartozas() {
    if (window.goatsKapcsolok && !window.goatsKapcsolok.funkcioEngedelyezett('funkcio_tartozas_felvetel')) {
        goatsAblak.toast(window.goatsKapcsolok.TILTVA_SZOVEG, 'info');
        return;
    }
    const groupCode = aktualisGroupCode();
    const miert = document.getElementById('miertInput').value.trim();
    const kinek = selectedKinek;
    const resztvevok = kijeloltResztvevok();
    const osszeg = osszegErtek();

    if (!miert || !osszeg || !kinek || resztvevok.length === 0) {
        goatsAblak.toast(tr('err_fill_all_debt', 'Tölts ki minden mezőt, és válassz legalább egy résztvevőt.'), 'hiba');
        return;
    }

    const felvevoId = window.goatsAuth?.getState()?.user?.id;
    if (!felvevoId) {
        goatsAblak.toast(tr('err_login_for_debt', 'Tartozás felvételéhez jelentkezz be.'), 'hiba');
        return;
    }

    const { sorok, mod, hiba } = tartozasSorok(osszeg, resztvevok, kinek);
    if (hiba) {
        goatsAblak.toast(hiba, 'hiba');
        return;
    }
    // Egy főre jutó felső határ: egyezik az adatbázis tartozasok_mennyiert_korlat megszorításával
    // (a túl nagy összeg a tartozás-összesítést is elrontaná az egész csoportnak)
    if (sorok.some(s => s.osszeg > MAX_TARTOZAS_FORE)) {
        goatsAblak.toast(tr('err_debt_too_big', 'Túl nagy összeg: egy főre legfeljebb {max} jöhet ki.', { max: formatFt(MAX_TARTOZAS_FORE) }), 'hiba');
        return;
    }
    if (sorok.length === 0) {
        goatsAblak.toast(tr('err_need_debtor', 'Legalább egy adósnak kell lennie a hitelezőn kívül.'), 'hiba');
        return;
    }

    // Leírás a teljes összeggel és a résztvevők számával, pl. "kaja (10 000 Ft / 4 fő)"
    const leirasSzoveg = mod
        ? `${miert} (${formatFt(osszeg)}, ${mod})`
        : `${miert} (${formatFt(osszeg)} / ${resztvevok.length} fő)`;

    const ujTartozasok = sorok.map(({ adosId, osszeg: resz }) => ({
        miert: leirasSzoveg,
        mennyiert: resz,
        hitelezo_id: kinek,
        ados_id: adosId,
        group_code: groupCode
    }));

    // Egyetlen insert: vagy minden sor bekerül, vagy egy sem (nincs részleges mentés)
    const mentesHiba = await tartozasokMentese(ujTartozasok);
    if (mentesHiba) {
        goatsAblak.toast(tartozasHiba(mentesHiba), 'hiba');
        return;
    }

    document.getElementById('miertInput').value = '';
    document.getElementById('mennyiertInput').value = '';

    document.querySelectorAll('#dropdownContent input:checked').forEach(i => { i.checked = false; });
    kinekAlapra();
    frissitKiTartozikFelirat();
    frissitKozosKoltseg();

    zardUjTartozasModal();
    loadTartozasok();
}

// ---------- Globális elérés ----------
// Modulként a függvények nem kerülnek automatikusan a window-ra. Ezeket máshonnan hívják:
// - a HTML data-katt gombjai (js/segedek/html-esemenyek.js a window-on keresi őket),
// - az egyenlítés-modul (tartozasok-egyenlites.js): frissítés, kifizetés, törlés, névformázás.
Object.assign(window, {
    nyisdUjTartozasModal, zardUjTartozasModal, addTartozas,
    loadTartozasok, deleteTartozas, kifizetTartozas, formatFt, tagNev,
});
