// A "Rád vár" két böngészőben tárolt listája (localStorage, csoportonként); a ranglista-gyors.js írja,
// a főoldal kártyája (js/pages/app/fooldal-kartyak.js) is olvassa, hogy ugyanannyit számoljon:
// - Nem ittam: italok, amiket a gyors értékelésben kivettél a sorból (ital id-k: [12, ...])
// - Rejtett: a csoport által besorolt italok, amiket a ranglistán nem látsz (a kategóriaszűrőd elrejti,
//   vagy az ital már nincs a katalógusban); kártya-id-k: ['ital-12', ...]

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

const rejtettKulcs = () => `goats_ranglista_rejtett_${aktualisGroupCode() || 'vendeg'}`;

export function rejtettLista() {
    try {
        const lista = JSON.parse(localStorage.getItem(rejtettKulcs()) || '[]');
        return Array.isArray(lista) ? lista : [];
    } catch { return []; }
}

export function rejtettMentese(lista) {
    try { localStorage.setItem(rejtettKulcs(), JSON.stringify(lista)); } catch { /* privát mód: csak most él */ }
}
