// Tartozások oldal: ki kinek tartozik (összevont kártyák), új tartozás felvétele közös költség-elosztással.
// Modul: az adatréteg (tartozasok-adat.js) végzi a Supabase-hívásokat; a lenyíló részletek és az egyenlítés
// a tartozasok-egyenlites.js-ben vannak, csak első használatkor töltődnek be.
import { betolt } from '../../segedek/adat-gyorsitotar.js';
import { tartozasokLekerese, tartozasokMentese, tartozasTorlese } from './tartozasok-adat.js';

// Egy tartozás-sor (egy főre jutó rész) felső határa Ft-ban – az adatbázis is ezt kényszeríti ki
const MAX_TARTOZAS_FORE = 100000000;

window.onload = async function () {
    if (window.goatsAuth) await window.goatsAuth.ready;
    // Globálisan kikapcsolt tartozás-felvétel (FELADAT15): a gomb letiltva, a szerver is elutasítaná
    window.goatsKapcsolok?.funkcioGombTiltas(document.getElementById('tartozasHozzaadGomb'), 'funkcio_tartozas_felvetel');
    window.goatsKapcsolok?.funkcioGombTiltas(document.getElementById('uj-tartozas-gomb'), 'funkcio_tartozas_felvetel');
    ujTartozasAblakBekotese();
    initMembersAndContainers();
    loadTartozasok(true);

    // Közös költség: előnézet és egyedi összegek élő frissítése
    document.getElementById('mennyiertInput')?.addEventListener('input', frissitKozosKoltseg);
    document.querySelectorAll('input[name="elosztasMod"]').forEach(r => r.addEventListener('change', frissitKozosKoltseg));
    document.getElementById('dropdownContent')?.addEventListener('change', frissitKozosKoltseg);
    document.getElementById('egyediOsszegek')?.addEventListener('input', frissitOsszesen);

    // Összevont sorok nyila / egyenlítés gomb – egyszer felkötve, a kártyák újrarajzolásakor is működik
    document.querySelector('.tartozasok-grid')?.addEventListener('click', kezeldTartozasKattintast);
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

function toggleDropdown() {
    const content = document.getElementById('dropdownContent');
    const isShowing = content ? content.classList.contains('show') : false;
    closeAllDropdowns();
    if (content && !isShowing) content.classList.add('show');
}

function toggleKinekDropdown() {
    const content = document.getElementById('kinekDropdownContent');
    const isShowing = content ? content.classList.contains('show') : false;
    closeAllDropdowns();
    if (content && !isShowing) content.classList.add('show');
}

function closeAllDropdowns() {
    const c1 = document.getElementById('dropdownContent');
    const c2 = document.getElementById('kinekDropdownContent');
    if (c1) c1.classList.remove('show');
    if (c2) c2.classList.remove('show');
}

window.addEventListener('click', function (e) {
    const d1 = document.getElementById('kiTartozikDropdown');
    const d2 = document.getElementById('kinekDropdown');

    if ((!d1 || !d1.contains(e.target)) && (!d2 || !d2.contains(e.target))) {
        closeAllDropdowns();
    }
});

function selectKinek(member, ragozottNev) {
    selectedKinek = member;
    const label = document.getElementById('kinekDropdownLabel');
    if (label) {
        label.textContent = ragozottNev;
    }

    const items = document.querySelectorAll('#kinekDropdownContent .dropdown-item');
    items.forEach(item => {
        if (item.dataset.value === member) {
            item.classList.add('selected');
        } else {
            item.classList.remove('selected');
        }
    });

    frissitKozosKoltseg();
    closeAllDropdowns();
}

function updateDropdownLabel() {
    const checkedBoxes = document.querySelectorAll('#dropdownContent input[type="checkbox"]:checked');
    const label = document.getElementById('dropdownBtnLabel');
    if (!label) return;

    if (checkedBoxes.length === 0) {
        label.textContent = tr('who_owes', 'Ki tartozik?');
    } else if (checkedBoxes.length === 1) {
        label.textContent = checkedBoxes[0].parentElement.querySelector('span')?.textContent || tr('who_owes', 'Ki tartozik?');
    } else {
        label.textContent = tr('n_people_selected', '{n} ember kiválasztva', { n: checkedBoxes.length });
    }
}

async function initMembersAndContainers() {
    const members = aktualisTagok();

    const kinekContent = document.getElementById('kinekDropdownContent');
    const dropdownContent = document.getElementById('dropdownContent');

    if (kinekContent) {
        kinekContent.innerHTML = '';
        members.forEach(member => {
            const ragozottNev = getNakNek(member.display_name);
            const itemDiv = document.createElement('div');
            itemDiv.className = 'dropdown-item';
            itemDiv.dataset.value = member.user_id;
            itemDiv.textContent = ragozottNev;

            itemDiv.addEventListener('click', () => selectKinek(member.user_id, ragozottNev));
            kinekContent.appendChild(itemDiv);
        });
    }

    if (dropdownContent) {
        dropdownContent.innerHTML = '';
        members.forEach(member => {
            const itemDiv = document.createElement('label');
            itemDiv.className = 'dropdown-item';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = member.user_id;
            checkbox.addEventListener('change', updateDropdownLabel);

            const span = document.createElement('span');
            span.textContent = member.display_name;

            itemDiv.appendChild(checkbox);
            itemDiv.appendChild(span);
            dropdownContent.appendChild(itemDiv);
        });
    }

    // A saját doboz kerül előre (a szín a tag eredeti sorszámából jön, így nem változik).
    // Telefonon a dobozok összecsukott sorok (név, összeg); a sajátunk nyitva indul.
    const gridContainer = document.querySelector('.tartozasok-grid');
    if (gridContainer) {
        gridContainer.innerHTML = '';
        const sajatId = sajatAzonosito();
        const sorrend = members.map((member, index) => ({ member, index }))
            .sort((a, b) => (b.member.user_id === sajatId) - (a.member.user_id === sajatId));
        sorrend.forEach(({ member, index }) => {
            const sajat = member.user_id === sajatId;
            const boxDiv = document.createElement('div');
            boxDiv.className = 'box';
            boxDiv.classList.add('tagdoboz', szinOsztaly(getMemberColor(index)));
            boxDiv.classList.toggle('nyitva', sajat);
            boxDiv.classList.toggle('sajat', sajat);

            const h3 = document.createElement('h3');
            const fejlec = document.createElement('button');
            fejlec.type = 'button';
            fejlec.className = 'tagdoboz-fejlec';
            fejlec.setAttribute('aria-expanded', String(sajat));

            const nevBlokk = document.createElement('span');
            nevBlokk.className = 'tagdoboz-nevblokk';
            const nev = document.createElement('span');
            nev.className = 'tagdoboz-nev';
            nev.textContent = member.display_name;
            const info = document.createElement('span');
            info.className = 'tagdoboz-info';
            nevBlokk.append(nev, info);

            const osszeg = document.createElement('span');
            osszeg.className = 'tagdoboz-osszeg';

            const nyil = document.createElement('span');
            nyil.className = 'tagdoboz-nyil';
            nyil.setAttribute('aria-hidden', 'true');
            nyil.textContent = '›';

            fejlec.append(nevBlokk, osszeg, nyil);
            h3.appendChild(fejlec);

            const listDiv = document.createElement('div');
            listDiv.className = 'tagdoboz-lista';
            listDiv.dataset.memberId = member.user_id;

            boxDiv.appendChild(h3);
            boxDiv.appendChild(listDiv);
            gridContainer.appendChild(boxDiv);
        });
    }
}

function sajatAzonosito() {
    return window.goatsAuth?.getState()?.user?.id || null;
}

// Az utolsó betöltött összesítés ([{ados_id, hitelezo_id, nyitott_osszeg}]) – az egyenlítés-modal
// "előtte" összegeit ebből olvassuk ki, nem kell külön RPC-hívás a gomb megnyitásakor.
let osszesitesAdatok = [];

function nyitottOsszeg(adosId, hitelezoId) {
    const sor = osszesitesAdatok.find(s => s.ados_id === adosId && s.hitelezo_id === hitelezoId);
    return sor ? sor.nyitott_osszeg : 0;
}

// Oldalbetöltéskor (elsoBetoltes) előbb az utoljára látott tartozások jelennek meg azonnal, a friss
// adat a háttérben érkezik (js/segedek/adat-gyorsitotar.js); módosítás utáni újratöltésnél csak a friss
async function loadTartozasok(elsoBetoltes = false) {
    const groupCode = aktualisGroupCode();

    await betolt('tartozasok', () => tartozasokLekerese(groupCode), megjelenitTartozasok, { taroltElobb: elsoBetoltes === true });
}

function megjelenitTartozasok(adat) {
    const members = aktualisTagok();
    const tagById = id => members.find(m => m.user_id === id);
    // A migráció előtti, nem párosított sorokhoz: név alapú tartalék
    const tagByName = nev => members.find(m => m.display_name === nev);

    osszesitesAdatok = adat.osszesites || [];

    members.forEach(member => {
        const targetDiv = document.querySelector(`[data-member-id="${CSS.escape(member.user_id)}"]`);
        if (targetDiv) targetDiv.innerHTML = '';
    });

    members.forEach((ados, memberIndex) => {
        const targetDiv = document.querySelector(`[data-member-id="${CSS.escape(ados.user_id)}"]`);
        if (!targetDiv) return;

        const sajatSorok = osszesitesAdatok.filter(s => s.ados_id === ados.user_id && s.nyitott_osszeg > 0);
        sajatSorok.forEach(sor => {
            targetDiv.appendChild(epitsOsszevontKartyat(sor, ados, memberIndex, members));
        });
    });

    // Régi, azonosító nélküli sorok (a jelenlegi kód nem tud párba állítani se egyenlítéshez,
    // se összevonáshoz) – ugyanúgy, flat kártyaként jelenítjük meg, mint korábban.
    (adat.legacy || []).forEach(item => {
        const ados = tagById(item.ados_id) || tagByName(item.kitartozik);
        if (!ados) return; // törölt vagy ismeretlen adós – nincs doboza

        const targetDiv = document.querySelector(`[data-member-id="${CSS.escape(ados.user_id)}"]`);
        if (!targetDiv) return;

        const hitelezo = tagById(item.hitelezo_id) || tagByName(item.kinek);
        const hitelezoNev = hitelezo ? hitelezo.display_name : (item.kinek || tr('deleted_member', 'Törölt tag'));
        const felvette = tagById(item.felvette_id);
        const memberIndex = members.indexOf(ados);

        const card = document.createElement('div');
        card.className = 'tartozas-kartya';
        if (memberIndex !== -1) card.classList.add('tagkartya', szinOsztaly(getMemberColor(memberIndex)));

        const row = document.createElement('div');
        row.className = 'tartozas-sor';

        const textSpan = document.createElement('span');
        textSpan.textContent = tr('debt_row', '{name} {amount} Ft-tal - {why}', { name: getNakNek(hitelezoNev), amount: item.mennyiert, why: item.miert });

        const deleteSpan = document.createElement('span');
        deleteSpan.textContent = '🗑️';
        deleteSpan.title = tr('delete', 'Törlés');
        deleteSpan.className = 'torles-jel';
        deleteSpan.addEventListener('click', () => deleteTartozas(item.id));

        row.appendChild(textSpan);
        row.appendChild(deleteSpan);
        card.appendChild(row);

        if (item.felvette_id) {
            const meta = document.createElement('div');
            meta.className = 'meta-szoveg';
            const mikor = item.felvetel_ideje
                ? ' · ' + new Date(item.felvetel_ideje).toLocaleDateString(goatsNyelv.locale())
                : '';
            meta.textContent = tr('added_by', 'Felvette: {who}', { who: felvette ? felvette.display_name : tr('deleted_member', 'Törölt tag') }) + mikor;
            card.appendChild(meta);
        }

        targetDiv.appendChild(card);
    });

    frissitDobozOsszesitoket(members, adat.legacy || []);
    frissitSajatEgyenleget(members);

    // Üres üzenetek kirakása, ha nincs tartozás
    members.forEach(member => {
        const targetDiv = document.querySelector(`[data-member-id="${CSS.escape(member.user_id)}"]`);
        if (targetDiv && targetDiv.children.length === 0) {
            const emptyMsg = document.createElement('p');
            emptyMsg.className = 'empty-msg ures-tartozas';
            emptyMsg.textContent = tr('no_debts_yet', 'Még nincs tartozás');
            targetDiv.appendChild(emptyMsg);
        }
    });
}

// Az összecsukott dobozfejléc (telefonon látszik): mennyivel tartozik összesen és hány tételben
function frissitDobozOsszesitoket(members, legacy) {
    members.forEach(member => {
        const lista = document.querySelector(`[data-member-id="${CSS.escape(member.user_id)}"]`);
        const doboz = lista?.closest('.tagdoboz');
        if (!doboz) return;
        const nyitottak = osszesitesAdatok.filter(s => s.ados_id === member.user_id && s.nyitott_osszeg > 0);
        const regiek = legacy.filter(l => l.ados_id === member.user_id || (!l.ados_id && l.kitartozik === member.display_name));
        const db = nyitottak.length + regiek.length;
        const osszeg = nyitottak.reduce((a, s) => a + Number(s.nyitott_osszeg), 0)
            + regiek.reduce((a, l) => a + (Number(l.mennyiert) || 0), 0);
        doboz.querySelector('.tagdoboz-info').textContent = db > 0
            ? tr('n_debts', '{n} tartozás', { n: db })
            : tr('no_debts_yet', 'Még nincs tartozás');
        doboz.querySelector('.tagdoboz-osszeg').textContent = formatFt(osszeg);
    });
}

// "Az én egyenlegem": kinek tartozom és ki tartozik nekem (az összevont, nyitott összegekből)
function frissitSajatEgyenleget(members) {
    const doboz = document.getElementById('sajat-egyenleg');
    const sajatId = sajatAzonosito();
    if (!doboz || !sajatId || !members.some(m => m.user_id === sajatId)) {
        if (doboz) doboz.hidden = true;
        return;
    }

    const tartozom = osszesitesAdatok.filter(s => s.ados_id === sajatId && s.nyitott_osszeg > 0);
    const nekem = osszesitesAdatok.filter(s => s.hitelezo_id === sajatId && s.nyitott_osszeg > 0);
    const osszesen = sorok => sorok.reduce((a, s) => a + Number(s.nyitott_osszeg), 0);
    document.getElementById('egyenleg-tartozom').textContent = formatFt(osszesen(tartozom));
    document.getElementById('egyenleg-nekem').textContent = formatFt(osszesen(nekem));

    const sor = (masikId, szoveg, osszeg, irany) => {
        const index = members.findIndex(m => m.user_id === masikId);
        const elem = document.createElement('div');
        elem.className = 'egyenleg-sor';
        const pont = document.createElement('span');
        pont.className = 'egyenleg-pont';
        if (index !== -1) pont.classList.add(szinOsztaly(getMemberColor(index)));
        const szovegElem = document.createElement('span');
        szovegElem.className = 'egyenleg-sor-szoveg';
        szovegElem.textContent = szoveg;
        const osszegElem = document.createElement('b');
        osszegElem.className = irany;
        osszegElem.textContent = formatFt(osszeg);
        elem.append(pont, szovegElem, osszegElem);
        return elem;
    };

    const elemek = [
        ...tartozom.map(s => sor(s.hitelezo_id,
            tr('you_owe_name', '{name} tartozol', { name: getNakNek(tagNev(s.hitelezo_id)) }),
            s.nyitott_osszeg, 'egyenleg-tartozom')),
        ...nekem.map(s => sor(s.ados_id,
            tr('owes_you', '{name} tartozik neked', { name: tagNev(s.ados_id) }),
            s.nyitott_osszeg, 'egyenleg-nekem')),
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

// Egy összevont (ados → hitelező) sor kártyája: fejléc (összeg + nyíl + esetleg egyenlítés gomb)
// és egy üres, lazán betöltött részletek-konténer.
function epitsOsszevontKartyat(sor, ados, memberIndex, members) {
    const hitelezo = members.find(m => m.user_id === sor.hitelezo_id);
    const hitelezoNev = hitelezo ? hitelezo.display_name : tr('deleted_member', 'Törölt tag');

    const card = document.createElement('div');
    card.className = 'tartozas-osszevont tagkartya';
    card.classList.add(szinOsztaly(getMemberColor(memberIndex)));
    card.dataset.ados = ados.user_id;
    card.dataset.hitelezo = sor.hitelezo_id;

    const fejlec = document.createElement('div');
    fejlec.className = 'tartozas-osszevont-fejlec';

    const nyilBtn = document.createElement('button');
    nyilBtn.type = 'button';
    nyilBtn.className = 'nyil-toggle';
    nyilBtn.setAttribute('aria-expanded', 'false');
    nyilBtn.textContent = '›';

    const osszegSpan = document.createElement('span');
    osszegSpan.className = 'tartozas-osszevont-osszeg';
    osszegSpan.textContent = tr('owes_to', 'Tartozik {name}: {amount}', { name: getNakNek(hitelezoNev), amount: formatFt(sor.nyitott_osszeg) });

    fejlec.appendChild(nyilBtn);
    fejlec.appendChild(osszegSpan);

    // Kölcsönös tartozás esetén bárki csoporttag indíthat egyenlítést (mint a törlésnél is)
    const masikIranyu = nyitottOsszeg(sor.hitelezo_id, ados.user_id);
    if (masikIranyu > 0) {
        const egyenlitBtn = document.createElement('button');
        egyenlitBtn.type = 'button';
        egyenlitBtn.className = 'gomb-egyenlit';
        egyenlitBtn.textContent = tr('settle_debts', 'Tartozások egyenlítése');
        fejlec.appendChild(egyenlitBtn);
    }

    const reszletek = document.createElement('div');
    reszletek.className = 'tartozas-reszletek-kontener';
    reszletek.hidden = true;

    card.appendChild(fejlec);
    card.appendChild(reszletek);
    return card;
}

// Egy kattintás-figyelő a teljes rácson (delegálás, mert a kártyák minden betöltéskor újraépülnek)
async function kezeldTartozasKattintast(e) {
    // Telefonon a doboz fejléce nyitja/csukja a tag tartozásait (asztalin a CSS mindig mutatja őket)
    const dobozFejlec = e.target.closest('.tagdoboz-fejlec');
    if (dobozFejlec) {
        const nyitva = dobozFejlec.closest('.tagdoboz').classList.toggle('nyitva');
        dobozFejlec.setAttribute('aria-expanded', String(nyitva));
        return;
    }

    const kartya = e.target.closest('.tartozas-osszevont');
    if (!kartya) return;

    const adosId = kartya.dataset.ados;
    const hitelezoId = kartya.dataset.hitelezo;

    if (e.target.closest('.nyil-toggle')) {
        const nyilBtn = e.target.closest('.nyil-toggle');
        const reszletek = kartya.querySelector('.tartozas-reszletek-kontener');
        const nyitva = !reszletek.hidden;
        reszletek.hidden = nyitva;
        nyilBtn.setAttribute('aria-expanded', String(!nyitva));
        nyilBtn.textContent = nyitva ? '›' : '⌄';

        if (!nyitva && !reszletek.dataset.betoltve) {
            reszletek.dataset.betoltve = '1';
            const modul = await import('./tartozasok-egyenlites.js');
            modul.toltsReszleteket(reszletek, adosId, hitelezoId);
        }
        return;
    }

    if (e.target.closest('.gomb-egyenlit')) {
        const members = aktualisTagok();
        const ados = members.find(m => m.user_id === adosId);
        const hitelezo = members.find(m => m.user_id === hitelezoId);

        const modul = await import('./tartozasok-egyenlites.js');
        modul.nyitEgyenlitesModal({
            aId: adosId,
            aNev: ados ? ados.display_name : tr('deleted_member', 'Törölt tag'),
            bId: hitelezoId,
            bNev: hitelezo ? hitelezo.display_name : tr('deleted_member', 'Törölt tag'),
            aTartozikBnek: nyitottOsszeg(adosId, hitelezoId),
            bTartozikAnak: nyitottOsszeg(hitelezoId, adosId),
            beszamithato: Math.min(nyitottOsszeg(adosId, hitelezoId), nyitottOsszeg(hitelezoId, adosId)),
        });
    }
}

async function deleteTartozas(id) {
    if (!await tartozasTorlese(id, aktualisGroupCode())) {
        goatsAblak.toast(tr('err_deleting', 'Hiba történt a törlés során!'), 'hiba');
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
        const sor = document.createElement('div');
        sor.className = 'egyedi-sor';
        const nev = document.createElement('span');
        nev.textContent = tagNeve(id);
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.className = 'egyedi-input';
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
    return tr('err_saving', 'Hiba történt a mentéskor!');
}

// ---------- Új tartozás ablak (a fejléc "Új tartozás" gombjára nyílik) ----------

function nyisdUjTartozasModal() {
    if (window.goatsKapcsolok && !window.goatsKapcsolok.funkcioEngedelyezett('funkcio_tartozas_felvetel')) {
        goatsAblak.toast(window.goatsKapcsolok.TILTVA_SZOVEG, 'info');
        return;
    }
    document.getElementById('uj-tartozas-modal').hidden = false;
    document.getElementById('miertInput')?.focus();
}

function zardUjTartozasModal() {
    closeAllDropdowns();
    document.getElementById('uj-tartozas-modal').hidden = true;
    document.getElementById('uj-tartozas-gomb')?.focus();
}

// Bezárás a háttérre kattintva és Esc-re (ha egy lenyíló nyitva van, az Esc előbb azt csukja be)
function ujTartozasAblakBekotese() {
    const ablak = document.getElementById('uj-tartozas-modal');
    if (!ablak) return;
    ablak.addEventListener('click', (e) => { if (e.target === ablak) zardUjTartozasModal(); });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || ablak.hidden) return;
        if (document.querySelector('#uj-tartozas-modal .dropdown-content.show')) closeAllDropdowns();
        else zardUjTartozasModal();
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
        goatsAblak.toast(tr('err_fill_all_debt', 'Kérlek töltsd ki az összes mezőt és válassz ki legalább egy résztvevőt!'), 'hiba');
        return;
    }

    const felvevoId = window.goatsAuth?.getState()?.user?.id;
    if (!felvevoId) {
        goatsAblak.toast(tr('err_login_for_debt', 'A tartozás felvételéhez be kell jelentkezned!'), 'hiba');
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

    selectedKinek = '';
    document.getElementById('kinekDropdownLabel').textContent = tr('who_owes_whom', 'Kinek tartozik?');
    document.querySelectorAll('#kinekDropdownContent .dropdown-item').forEach(i => i.classList.remove('selected'));

    document.querySelectorAll('#dropdownContent input[type="checkbox"]:checked').forEach(cb => cb.checked = false);
    updateDropdownLabel();
    frissitKozosKoltseg();

    zardUjTartozasModal();
    loadTartozasok();
}

// ---------- Globális elérés ----------
// Modulként a függvények nem kerülnek automatikusan a window-ra. Ezeket máshonnan hívják:
// - a HTML data-katt gombjai (js/segedek/html-esemenyek.js a window-on keresi őket),
// - az egyenlítés-modul (tartozasok-egyenlites.js): frissítés, törlés, névformázás.
Object.assign(window, {
    nyisdUjTartozasModal, zardUjTartozasModal, toggleDropdown, toggleKinekDropdown, addTartozas,
    loadTartozasok, deleteTartozas, formatFt, tagNev,
});
