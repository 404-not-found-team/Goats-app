// A gyors értékelés "Nem ittam" listája: italok, amiket a "Rád vár" sorból kivettél. Csak a böngészőben,
// csoportonként (localStorage). A ranglista-gyors.js és a főoldal kártyája (js/pages/app/fooldal-kartyak.js) olvassa.

const kulcs = () => `goats_ranglista_nem_ittam_${aktualisGroupCode() || 'vendeg'}`;

export function nemIttamLista() {
    try {
        const lista = JSON.parse(localStorage.getItem(kulcs()) || '[]');
        return Array.isArray(lista) ? lista : [];
    } catch { return []; }
}

export function nemIttamHozzaad(italId) {
    const lista = nemIttamLista();
    if (lista.includes(italId)) return;
    try { localStorage.setItem(kulcs(), JSON.stringify([...lista, italId])); } catch { /* privát mód: csak most él */ }
}
