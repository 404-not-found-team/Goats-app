// Nevek magyar ragozása (Ferinek, Ákostól). Más nyelven a név változatlan, a mondatot ott a fordítás adja.
// A tartozasok.js és a főoldal egyenleg-kártyája (js/pages/app/fooldal-kartyak.js) használja.

const MELY = ['a', 'á', 'o', 'ó', 'u', 'ú'];
const magyar = () => !window.goatsNyelv || goatsNyelv.aktualis() === 'hu';
const vanMely = (nev) => nev.toLowerCase().split('').some(c => MELY.includes(c));

// részeshatározó (-nak/-nek): "Zalánnak", "Ferinek"
export function nakNek(nev) {
    if (!nev) return '';
    if (!magyar()) return nev;
    return nev + (vanMely(nev.trim()) ? 'nak' : 'nek');
}

// ablativusz (-tól/-től): "Ákostól", "Feritől"
export function tolTol(nev) {
    if (!nev) return '';
    if (!magyar()) return nev;
    return nev + (vanMely(nev) ? 'tól' : 'től');
}
