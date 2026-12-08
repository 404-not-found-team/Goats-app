// Developer oldal: italkategóriák (alkategóriák) és az italok besorolása. Csak developernek: az developer.js
// a jogosultság-ellenőrzés után tölti be; az írást a szerver is ellenőrzi (RLS: is_developer()).
// - Alkategória: public.ital_kategoriak, szulo_id = a főkategória; szabály: márka egyezik vagy a név eleje.
// - Italonkénti felülírás: italok.alkategoria_kezi + alkategoria_id (kézi; üresen: egyik sem),
//   energiaitalnál italok.zero (null: automatikus a név alapján).
import * as adat from './developer-adat.js';

const $ = (id) => document.getElementById(id);
const K = () => window.italKategoriak;

let italok = [];
let foId = null;

function ujElem(tag, osztaly = '', szoveg = '') {
    const elem = document.createElement(tag);
    if (osztaly) elem.className = osztaly;
    if (szoveg) elem.textContent = szoveg;
    return elem;
}

function allapot(szoveg, tipus) {
    const elem = $('developerKategoriakAllapot');
    elem.textContent = szoveg;
    elem.className = `developer-allapot ${tipus ? `allapot-${tipus}` : ''}`;
}

function opcio(ertek, felirat, kivalasztva) {
    const o = document.createElement('option');
    o.value = ertek;
    o.textContent = felirat;
    o.selected = !!kivalasztva;
    return o;
}

async function adatokBetoltese() {
    await adat.kategoriakBetoltese();
    const { data, error } = await adat.italokLekerese();
    if (error) throw error;
    italok = data || [];
}

// ---------- Főkategória-választó ----------

function foValaszto() {
    const select = $('developerFoKategoria');
    if (!foId || !K().kategoria(foId)) foId = K().fo.find(f => f.kod === 'energiaital')?.id || K().fo[0]?.id;
    select.replaceChildren(...K().fo.map(f => opcio(f.id, f.nev, f.id === foId)));
}

// ---------- Alkategóriák ----------

const szabalyLeiras = (a) => a.szabaly_marka ? tr('brand_x', 'márka: {brand}', { brand: a.szabaly_marka })
    : a.szabaly_nev ? tr('name_start_x', 'név eleje: {text}', { text: a.szabaly_nev }) : tr('manual_only', 'csak kézi besorolás');

function alkategoriaDarab(alId) {
    return italok.filter(i => i.kategoria_id === foId && K().alkategoria(i)?.id === alId).length;
}

function alkategoriaSor(a, elso, utolso) {
    const li = ujElem('li', 'developer-sor developer-alkategoria');
    const szoveg = ujElem('div', 'developer-sor-szoveg');
    szoveg.append(
        ujElem('span', 'developer-sor-nev', a.nev),
        ujElem('span', 'developer-sor-leiras', `${szabalyLeiras(a)} · ${alkategoriaDarab(a.id)} ital`)
    );

    const gombok = ujElem('div', 'developer-sor-gombok');
    const fel = ujElem('button', 'developer-gomb masodlagos developer-mozgat-gomb', '▲');
    fel.type = 'button';
    fel.disabled = !!elso;
    fel.setAttribute('aria-label', `${a.nev} feljebb`);
    fel.addEventListener('click', () => alkategoriaMozgatasa(a, 'fel'));
    const le = ujElem('button', 'developer-gomb masodlagos developer-mozgat-gomb', '▼');
    le.type = 'button';
    le.disabled = !!utolso;
    le.setAttribute('aria-label', `${a.nev} lejjebb`);
    le.addEventListener('click', () => alkategoriaMozgatasa(a, 'le'));
    const szerkeszt = ujElem('button', 'developer-gomb masodlagos', tr('edit_btn', 'Szerkesztés'));
    szerkeszt.type = 'button';
    szerkeszt.addEventListener('click', () => li.replaceWith(alkategoriaSzerkeszto(a)));
    const torol = ujElem('button', 'developer-gomb veszelyes', tr('delete', 'Törlés'));
    torol.type = 'button';
    torol.addEventListener('click', () => alkategoriaTorles(a));
    gombok.append(fel, le, szerkeszt, torol);

    li.append(szoveg, gombok);
    return li;
}

// Két szomszédos alkategória sorrendjét cseréli fel (a megjelenítési sorrend az ital_kategoriak.sorrend
// szerint van, lásd js/segedek/ital-kategoriak.js: rendez)
async function alkategoriaMozgatasa(a, irany) {
    const lista = K().alkategoriai(foId);
    const idx = lista.findIndex(x => x.id === a.id);
    const masik = lista[irany === 'fel' ? idx - 1 : idx + 1];
    if (!masik) return;

    if (!await adat.sorrendCsere(a, masik)) {
        return allapot(tr('err_order_save', 'A sorrend mentése nem sikerült.'), 'hiba');
    }
    await ujratoltes();
}

function szabalyMezok(tipus, ertek) {
    const select = ujElem('select', 'developer-bemenet');
    select.setAttribute('aria-label', tr('rule_type', 'A szabály típusa'));
    select.append(
        opcio('marka', tr('brand_matches', 'Márka egyezik'), tipus === 'marka'),
        opcio('nev', tr('name_starts_with', 'Név eleje'), tipus === 'nev'),
        opcio('nincs', tr('no_rule', 'Nincs szabály (csak kézi)'), tipus === 'nincs')
    );
    const input = ujElem('input', 'developer-bemenet');
    input.maxLength = 40;
    input.value = ertek || '';
    input.setAttribute('aria-label', tr('rule_value', 'A szabály értéke'));
    const frissit = () => { input.hidden = select.value === 'nincs'; };
    select.addEventListener('change', frissit);
    frissit();
    return { select, input };
}

function alkategoriaSzerkeszto(a) {
    const li = ujElem('li', 'developer-sor developer-alkategoria szerkesztes');
    const nev = ujElem('input', 'developer-bemenet');
    nev.value = a.nev;
    nev.maxLength = 40;
    nev.setAttribute('aria-label', tr('subcat_name', 'Az alkategória neve'));
    const tipus = a.szabaly_marka ? 'marka' : a.szabaly_nev ? 'nev' : 'nincs';
    const { select, input } = szabalyMezok(tipus, a.szabaly_marka || a.szabaly_nev);
    const sorrend = ujElem('input', 'developer-bemenet developer-szam');
    sorrend.type = 'number';
    sorrend.value = String(a.sorrend);
    sorrend.setAttribute('aria-label', 'Sorrend');

    const ment = ujElem('button', 'developer-gomb', tr('save', 'Mentés'));
    ment.type = 'button';
    ment.addEventListener('click', () => alkategoriaMentes(a, { nev: nev.value, tipus: select.value, ertek: input.value, sorrend: sorrend.value }));
    const megse = ujElem('button', 'developer-gomb masodlagos', tr('cancel', 'Mégse'));
    megse.type = 'button';
    megse.addEventListener('click', kirajzolas);

    const sor = ujElem('div', 'developer-urlap-sor');
    sor.append(nev, select, input, sorrend, ment, megse);
    li.appendChild(sor);
    return li;
}

function szabalyOszlopok(tipus, ertek) {
    const e = String(ertek || '').trim();
    if (tipus === 'marka') return { szabaly_marka: K().szlug(e) || null, szabaly_nev: null };
    if (tipus === 'nev') return { szabaly_marka: null, szabaly_nev: e || null };
    return { szabaly_marka: null, szabaly_nev: null };
}

async function alkategoriaMentes(a, { nev, tipus, ertek, sorrend }) {
    const tisztaNev = String(nev || '').trim();
    if (!tisztaNev) return allapot(tr('err_subcat_name', 'Add meg az alkategória nevét.'), 'hiba');
    if (tipus !== 'nincs' && !String(ertek || '').trim()) return allapot(tr('err_rule_value', 'Add meg a szabály értékét.'), 'hiba');
    const { error } = await adat.alkategoriaModositasa(a.id, { nev: tisztaNev, sorrend: Number(sorrend) || 0, ...szabalyOszlopok(tipus, ertek) });
    if (error) {
        return allapot(tr('err_save_msg', 'A mentés nem sikerült: {msg}', { msg: error.message }), 'hiba');
    }
    allapot(`${tisztaNev}: elmentve.`, 'ok');
    await ujratoltes();
}

async function alkategoriaTorles(a) {
    if (!await goatsAblak.megerosites(tr('confirm_delete_subcat', 'Biztosan törlöd a(z) „{name}” alkategóriát? Az italai alkategória nélkül maradnak.', { name: a.nev }), { gomb: tr('delete', 'Törlés'), veszely: true })) return;
    // A kézzel ide sorolt italok visszakerülnek a szabály szerinti besorolásra
    const { error } = await adat.alkategoriaTorlese(a.id);
    if (error) {
        return allapot(tr('err_delete_msg2', 'A törlés nem sikerült: {msg}', { msg: error.message }), 'hiba');
    }
    allapot(tr('x_deleted', '{name}: törölve.', { name: a.nev }), 'ok');
    await ujratoltes();
}

async function ujAlkategoria(e) {
    e.preventDefault();
    const fo = K().kategoria(foId);
    const nev = $('developerUjAlNev').value.trim();
    const tipus = $('developerUjAlSzabaly').value;
    const ertek = $('developerUjAlErtek').value;
    if (!fo || !nev) return allapot(tr('err_subcat_name', 'Add meg az alkategória nevét.'), 'hiba');
    if (tipus !== 'nincs' && !ertek.trim()) return allapot(tr('err_rule_value', 'Add meg a szabály értékét.'), 'hiba');
    const kod = `${fo.kod}-${K().szlug(nev)}`.slice(0, 40);
    const sorrend = Math.max(0, ...K().alkategoriai(fo.id).map(a => a.sorrend)) + 1;
    const { error } = await adat.alkategoriaLetrehozasa({ kod, nev, szulo_id: fo.id, sorrend, ...szabalyOszlopok(tipus, ertek) });
    if (error) {
        return allapot(error.code === '23505'
            ? tr('err_subcat_exists', 'Ilyen nevű alkategória már van ebben a főkategóriában.')
            : tr('err_create_msg', 'A létrehozás nem sikerült: {msg}', { msg: error.message }), 'hiba');
    }
    $('developerUjAlkategoria').reset();
    $('developerUjAlErtek').hidden = false;
    allapot(tr('x_created', '{name}: létrehozva.', { name: nev }), 'ok');
    await ujratoltes();
}

// ---------- Italok besorolása ----------

function italSor(ital) {
    const fo = K().kategoria(ital.kategoria_id);
    const alok = K().alkategoriai(ital.kategoria_id);
    const li = ujElem('li', 'developer-sor developer-ital');
    li.dataset.nev = (ital.nev || '').toLowerCase();

    const szoveg = ujElem('div', 'developer-sor-szoveg');
    szoveg.append(
        ujElem('span', 'developer-sor-nev', ital.nev),
        ujElem('span', 'developer-sor-leiras', [ital.marka ? tr('brand_x', 'márka: {brand}', { brand: ital.marka }) : tr('no_brand', 'márka nélkül'), ital.jovahagyva ? '' : tr('pending_approval_lc', 'jóváhagyásra vár')].filter(Boolean).join(' · '))
    );
    const vezerlok = ujElem('div', 'developer-sor-gombok');

    if (alok.length > 0) {
        const szabaly = K().szabalySzerint(ital);
        const select = ujElem('select', 'developer-bemenet');
        select.setAttribute('aria-label', tr('x_subcategory', '{name}: alkategória', { name: ital.nev }));
        select.append(opcio('auto', szabaly ? tr('by_rule_x', 'Szabály szerint ({name})', { name: szabaly.nev }) : tr('by_rule_none', 'Szabály szerint (nincs egyezés)'), !ital.alkategoria_kezi));
        alok.forEach(a => select.append(opcio(String(a.id), a.nev, ital.alkategoria_kezi && ital.alkategoria_id === a.id)));
        select.append(opcio('nincs', tr('no_subcategory', 'Nincs alkategória'), ital.alkategoria_kezi && !ital.alkategoria_id));
        select.addEventListener('change', () => {
            const v = select.value;
            italMentes(ital, v === 'auto'
                ? { alkategoria_kezi: false, alkategoria_id: null }
                : { alkategoria_kezi: true, alkategoria_id: v === 'nincs' ? null : Number(v) });
        });
        vezerlok.appendChild(select);
    }

    if (fo?.zero_szuro) {
        const auto = K().zeroAutomatikus(ital);
        const select = ujElem('select', 'developer-bemenet');
        select.setAttribute('aria-label', `${ital.nev}: zero`);
        select.append(
            opcio('auto', tr('automatic_x', 'Automatikus ({value})', { value: auto ? 'zero' : tr('not_zero_lc', 'nem zero') }), ital.zero === null),
            opcio('igen', 'Zero', ital.zero === true),
            opcio('nem', tr('not_zero', 'Nem zero'), ital.zero === false)
        );
        select.addEventListener('change', () => {
            italMentes(ital, { zero: select.value === 'auto' ? null : select.value === 'igen' });
        });
        vezerlok.appendChild(select);
    }

    li.append(szoveg, vezerlok);
    return li;
}

async function italMentes(ital, valtozas) {
    const { error } = await adat.italBesorolasMentese(ital.id, valtozas);
    if (error) {
        allapot(tr('err_save_item_msg', '{name}: a mentés nem sikerült ({msg}).', { name: ital.nev, msg: error.message }), 'hiba');
        kirajzolas(); // visszaáll a korábbi értékre
        return;
    }
    Object.assign(ital, valtozas);
    allapot(`${ital.nev}: elmentve.`, 'ok');
    kirajzolas();
}

function italLista() {
    const kereses = $('developerItalKereso').value.trim().toLowerCase();
    const lista = italok
        .filter(i => i.kategoria_id === foId)
        .filter(i => !kereses || (i.nev || '').toLowerCase().includes(kereses));
    const fo = K().kategoria(foId);
    const vanMit = K().alkategoriai(foId).length > 0 || fo?.zero_szuro;
    if (!vanMit) {
        $('developerItalok').replaceChildren(ujElem('li', 'developer-sor developer-ures', tr('no_subcat_in_main', 'Ebben a főkategóriában még nincs alkategória: előbb hozz létre egyet.')));
        return;
    }
    $('developerItalok').replaceChildren(...(lista.length ? lista.map(italSor) : [ujElem('li', 'developer-sor developer-ures', tr('no_results', 'Nincs találat.'))]));
}

// ---------- Kirajzolás ----------

function kirajzolas() {
    foValaszto();
    const alok = K().alkategoriai(foId);
    $('developerAlkategoriak').replaceChildren(...(alok.length
        ? alok.map((a, i) => alkategoriaSor(a, i === 0, i === alok.length - 1))
        : [ujElem('li', 'developer-sor developer-ures', tr('no_subcats_yet', 'Nincs még alkategória.'))]));
    italLista();
}

async function ujratoltes() {
    try {
        await adatokBetoltese();
    } catch (err) {
        console.error('Az italkategóriák betöltése nem sikerült:', err);
        allapot(tr('err_categories_load', 'Az italkategóriák betöltése nem sikerült.'), 'hiba');
        return;
    }
    kirajzolas();
}

export async function indit() {
    $('developerFoKategoria').addEventListener('change', (e) => { foId = Number(e.target.value); kirajzolas(); });
    $('developerUjAlkategoria').addEventListener('submit', ujAlkategoria);
    $('developerUjAlSzabaly').addEventListener('change', () => { $('developerUjAlErtek').hidden = $('developerUjAlSzabaly').value === 'nincs'; });
    $('developerItalKereso').addEventListener('input', italLista);
    await ujratoltes();
}
