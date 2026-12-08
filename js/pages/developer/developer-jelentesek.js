// Developer oldal: beérkezett jelentések (képjelentések) elbírálása. Csak developernek: az developer.js a
// jogosultság-ellenőrzés után tölti be; az developer_jelentesek / developer_jelentes_lezarasa RPC a szerveren is ellenőriz.
// - A jelentett képet a privát "jelentett" bucketben lévő másolatból mutatja (a kep-jelentes Edge Function
//   készíti), így akkor is látszik, ha az eredetit közben törölték; ha nincs másolat, az eredetiből.
// - "Lezárás": nincs teendő. "Kép törlése és lezárás": az eredeti kép törlődik a csoport galériájából
//   (kepek sor + tárhely-fájl), és az ugyanerre a képre vonatkozó többi nyitott jelentés is lezárul.
import * as adat from './developer-adat.js';

const $ = (id) => document.getElementById(id);
const MASOLAT_BUCKET = 'jelentett';
const KEP_BUCKET = 'kepek';

const okNev = (ok) => ({
    gyermekbiztonsag: tr('child_safety', 'Gyermekbiztonság'),
    jogellenes: tr('illegal_content', 'Jogellenes tartalom'),
    zaklatas: tr('harassment', 'Zaklatás, bántó tartalom'),
    egyeb: tr('other', 'Egyéb'),
}[ok] || ok);

const statuszNev = (s) => ({
    uj: tr('report_status_new', 'Új'),
    folyamatban: tr('report_status_progress', 'Folyamatban'),
    lezarva: tr('report_status_closed', 'Lezárva'),
}[s] || s);

let csakNyitott = true;

function ujElem(tag, osztaly = '', szoveg = '') {
    const elem = document.createElement(tag);
    if (osztaly) elem.className = osztaly;
    if (szoveg) elem.textContent = szoveg;
    return elem;
}

function allapot(szoveg, tipus) {
    const elem = $('developerJelentesekAllapot');
    elem.textContent = szoveg;
    elem.className = `developer-allapot ${tipus ? `allapot-${tipus}` : ''}`;
}

function darab(db) {
    const jelveny = $('developerJelentesekDb');
    jelveny.hidden = !db;
    jelveny.textContent = db ? String(db) : '';
}

// A kép aláírt linkje: a másolatból ("jelentett/<id>.<kit>"), ha nincs, az eredetiből
async function kepLink(j) {
    if (j.masolat_utvonal?.startsWith(`${MASOLAT_BUCKET}/`)) {
        const link = await adat.alairtLink(MASOLAT_BUCKET, j.masolat_utvonal.slice(MASOLAT_BUCKET.length + 1));
        if (link) return link;
    }
    if (j.cel_tipus === 'kep' && j.eredeti_megvan && j.cel_azonosito) {
        const link = await adat.alairtLink(KEP_BUCKET, j.cel_azonosito);
        if (link) return link;
    }
    return null;
}

function sor(j) {
    const li = ujElem('li', 'developer-sor developer-jelentes');

    const kepHely = ujElem('div', 'developer-jelentes-kep');
    kepHely.textContent = '…';
    kepLink(j).then(url => {
        if (!url) { kepHely.textContent = tr('report_no_image', 'nincs kép'); return; }
        const img = ujElem('img');
        img.src = url;
        img.alt = tr('reported_picture', 'Jelentett kép');
        img.loading = 'lazy';
        // koppintásra teljes méretben, új lapon
        const link = ujElem('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.setAttribute('aria-label', tr('open_full_size', 'Megnyitás teljes méretben'));
        link.append(img);
        kepHely.replaceChildren(link);
    });

    const szoveg = ujElem('div', 'developer-sor-szoveg');
    const datum = j.letrehozva ? new Date(j.letrehozva).toLocaleString(goatsNyelv.locale(), { dateStyle: 'medium', timeStyle: 'short' }) : '';
    szoveg.append(
        ujElem('span', 'developer-sor-nev', `${okNev(j.ok)} · ${statuszNev(j.statusz)}`),
        ujElem('span', 'developer-sor-leiras', tr('report_meta', 'Csoport: {group} · jelentette: {who} · {date}', {
            group: j.csoport_nev || '–', who: j.jelento_nev || tr('unknown', 'ismeretlen'), date: datum,
        })),
        ujElem('span', 'developer-sor-leiras', j.eredeti_megvan
            ? tr('report_uploader', 'Feltöltötte: {name}', { name: j.feltolto_nev || tr('unknown', 'ismeretlen') })
            : tr('report_original_gone', 'Az eredeti kép már nincs a galériában.')),
    );
    if (j.leiras) szoveg.append(ujElem('span', 'developer-jelentes-leiras', `„${j.leiras}”`));

    const gombok = ujElem('div', 'developer-sor-gombok');
    if (j.statusz !== 'lezarva') {
        const lezar = ujElem('button', 'developer-gomb masodlagos', tr('report_close', 'Lezárás'));
        lezar.type = 'button';
        lezar.addEventListener('click', () => lezaras(j, false, gombok));
        gombok.append(lezar);
        if (j.cel_tipus === 'kep' && j.eredeti_megvan) {
            const torol = ujElem('button', 'developer-gomb veszelyes', tr('report_delete_close', 'Kép törlése és lezárás'));
            torol.type = 'button';
            torol.addEventListener('click', async () => {
                if (!await goatsAblak.megerosites(tr('confirm_report_delete', 'Biztosan törlöd ezt a képet a csoport galériájából? A jelentett másolat megmarad.'), { gomb: tr('delete', 'Törlés'), veszely: true })) return;
                lezaras(j, true, gombok);
            });
            gombok.append(torol);
        }
    }

    li.append(kepHely, szoveg, gombok);
    return li;
}

async function lezaras(j, kepTorlese, gombok) {
    gombok.querySelectorAll('button').forEach(g => { g.disabled = true; });
    const { data: utvonal, error } = await adat.jelentesLezarasa(j.id, kepTorlese);
    if (error) {
        allapot(error.message || tr('err_operation', 'Hiba a művelet során.'), 'hiba');
        gombok.querySelectorAll('button').forEach(g => { g.disabled = false; });
        return;
    }
    if (kepTorlese && utvonal) {
        const { error: tarHiba } = await adat.kepfajlTorlese(KEP_BUCKET, utvonal);
        if (tarHiba) {
            allapot(tr('err_report_file_delete', 'A jelentés lezárva, de a képfájl törlése nem sikerült: {msg}', { msg: tarHiba.message }), 'hiba');
            await betoltes();
            return;
        }
    }
    allapot(kepTorlese ? tr('report_closed_deleted', 'A kép törölve, a jelentés lezárva.') : tr('report_closed', 'A jelentés lezárva.'), 'ok');
    await betoltes();
}

async function betoltes() {
    const { data, error } = await adat.jelentesekLekerese(csakNyitott);
    if (error) {
        allapot(error.message || tr('err_reports_load', 'A jelentések betöltése nem sikerült.'), 'hiba');
        return;
    }
    const lista = data || [];
    if (csakNyitott) darab(lista.length);
    $('developerJelentesek').replaceChildren(...(lista.length
        ? lista.map(sor)
        : [ujElem('li', 'developer-sor developer-ures', csakNyitott ? tr('no_open_reports', 'Nincs megoldatlan jelentés.') : tr('no_reports', 'Még nem érkezett jelentés.'))]));
}

export function indit() {
    const szuro = $('developerJelentesekSzuro');
    szuro?.addEventListener('change', () => {
        csakNyitott = szuro.value === 'nyitott';
        betoltes();
    });
    betoltes();
}
