// "Kezdő lépések": aki most csatlakozott vagy most hozott létre csoportot, annak a Főoldalon egy rövid
// teendőlista jelenik meg (js/pages/app/kezdo-lepesek-kartya.js). A régi tagok nem látják: a listát
// a csatlakozás / létrehozás kapcsolja be (belepes-modal.js). Eszközönként tároljuk (localStorage).
// Egy lépés akkor lesz kész, amikor a felhasználó először megcsinálja: kezdoLepesKesz('tartozas').
// Klasszikus scriptből (pl. naptar.js): window.goatsKezdoLepesKesz('program').

const KULCS = 'goats_kezdo_lepesek';
export const LEPESEK = ['meghivo', 'tartozas', 'ital', 'program'];

function olvas() {
    try { return JSON.parse(localStorage.getItem(KULCS) || 'null'); } catch { return null; }
}
function ir(adat) {
    try { localStorage.setItem(KULCS, JSON.stringify(adat)); } catch { /* nem kritikus */ }
    window.dispatchEvent(new CustomEvent('goats:kezdo-lepesek'));
}

export function kezdoLepesekIndit() {
    ir({ aktiv: true, kesz: {} });
}

export function kezdoLepesek() {
    const adat = olvas();
    return adat?.aktiv ? adat : null;
}

export function kezdoLepesKesz(lepes) {
    const adat = olvas();
    if (!adat?.aktiv || adat.kesz?.[lepes]) return;
    adat.kesz = { ...adat.kesz, [lepes]: true };
    // ha minden kész, a lista magától eltűnik
    if (LEPESEK.every(l => adat.kesz[l])) adat.aktiv = false;
    ir(adat);
}

export function kezdoLepesekBezaras() {
    const adat = olvas() || {};
    ir({ ...adat, aktiv: false });
}

window.goatsKezdoLepesKesz = kezdoLepesKesz;
