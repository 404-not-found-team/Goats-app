// Ranglista-napló az ital adatlapján: ki tette ide és mikor, és a lenyitható előzmények.
// A naplót a szerver írja (public.ital_ranglista_naplo, az ital_ranglista triggere), a kliens csak olvassa.

import { naploLekerese } from './ranglista-adat.js';
import { allapot } from './ranglista-allapot.js';
import { ujElem } from './ranglista-seged.js';

// Egy hely neve a naplóban: tier betűje, vagy "lista" (a forrásdoboz)
function helyNev(kod) {
    if (kod === 'forras') return tr('log_list', 'lista');
    return kod || '';
}

// Egy változás röviden: "A → S", "lista → A", "új → A" (előtte nem volt rangsorolva),
// "A → eltávolítva" (a sort az adatbázisból törölték, nem az appból)
function valtozas(sor) {
    const regi = sor.regi_kategoria ? helyNev(sor.regi_kategoria) : tr('log_new', 'új');
    const uj = sor.uj_kategoria ? helyNev(sor.uj_kategoria) : tr('log_removed', 'eltávolítva');
    return `${regi} → ${uj}`;
}

// Rövid dátum a választott nyelven (pl. "nov. 26.")
function naploDatum(iso) {
    try {
        return new Date(iso).toLocaleDateString(goatsNyelv.locale(), { month: 'short', day: 'numeric' });
    } catch {
        return '';
    }
}

// Felhasználó nélküli bejegyzés: nem az appból, hanem adminisztrátori hozzáféréssel (adatbázisból) történt
function naploNev(userId) {
    if (!userId) return tr('log_admin_db', 'Adminisztrátor (adatbázis)');
    const tag = (window.goatsAuth?.getState()?.members || []).find(m => m.user_id === userId);
    return tag?.display_name || tr('unknown_cap', 'Ismeretlen');
}

// Az első sor címkéje a legutóbbi változás szerint: Ide tette / Kivette / Eltávolította
function utolsoCimke(sor) {
    if (!sor.uj_kategoria) return tr('removed_it', 'Eltávolította');
    if (sor.uj_kategoria === 'forras') return tr('returned_it', 'Kivette');
    return tr('placed_here', 'Ide tette');
}

// Az "Előzmények" sorra koppintva a teljes lista lenyílik alatta, újra koppintva felcsukódik
function elozmenyekValtasa() {
    const gomb = document.getElementById('modal-naplo-gomb');
    const nyitva = gomb.getAttribute('aria-expanded') !== 'true';
    gomb.setAttribute('aria-expanded', String(nyitva));
    document.getElementById('modal-naplo-resz').hidden = !nyitva;
}
document.getElementById('modal-naplo-gomb')?.addEventListener('click', elozmenyekValtasa);

export async function betoltNaplo(ital) {
    const doboz = document.getElementById('modal-naplo-doboz');
    const resz = document.getElementById('modal-naplo-resz');
    const lista = document.getElementById('modal-naplo-lista');
    if (!doboz || !resz || !lista) return;
    doboz.hidden = true;
    resz.hidden = true;
    lista.replaceChildren();
    document.getElementById('modal-naplo-gomb').setAttribute('aria-expanded', 'false');

    const groupId = window.goatsAuth?.getState()?.group?.id;
    if (!groupId || !ital?.id) return;

    const keresettId = ital.id;
    const data = await naploLekerese(groupId, ital.id);
    // közben másik italt nyitottak meg, vagy bezárták az ablakot
    if (allapot.aktivItalAdat?.id !== keresettId) return;
    if (!data || data.length === 0) return;

    const elso = data[0];
    document.getElementById('modal-naplo-cimke').textContent = utolsoCimke(elso);
    document.getElementById('modal-naplo-utolso').textContent = `${naploNev(elso.user_id)} · ${naploDatum(elso.created_at)}`;
    document.getElementById('modal-naplo-db').textContent = String(data.length);

    // soronként: változás · ki · mikor
    lista.replaceChildren(...data.map(sor => {
        const elem = ujElem('div', 'ablak-sor adatlap-naplo-sor');
        elem.append(
            ujElem('b', 'adatlap-naplo-valtozas', valtozas(sor)),
            ujElem('span', 'ablak-sor-szoveg', naploNev(sor.user_id)),
            ujElem('span', 'adatlap-ertek', naploDatum(sor.created_at)),
        );
        return elem;
    }));
    doboz.hidden = false;
}
