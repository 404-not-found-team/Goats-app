// Útvonalak az app gyökeréhez (ahol az index.html van) viszonyítva.
// Minden oldal a saját mappájában van (kepek/index.html, jogi/privacy/index.html), így a címük rövid
// (alltimegreats.me/kepek/). A JS-ből írt relatív cím (location.replace, link.href, fetch) viszont mindig
// az éppen megnyitott oldalhoz képest oldódik fel, ezért a JS mindig ezen keresztül hivatkozik oldalra
// vagy fájlra: ut('kepek/'). Oldalra mindig a mappájával hivatkozz, perjellel a végén.
// A gyökeret ennek a fájlnak a helyéből számoljuk (js/segedek/ -> két szinttel feljebb), így
// élesben és helyi szerveren is jó.
// A klasszikus (nem modul) scriptek ugyanezt a document.currentScript.src-ből számolják.

export const GYOKER = new URL('../../', import.meta.url);

// Gyökérhez viszonyított útvonalból teljes cím, pl. ut('kepek/')
export function ut(utvonal) {
    return new URL(utvonal, GYOKER).href;
}

// A megnyitott oldal gyökérhez viszonyított útvonala, ugyanabban az alakban, ahogy az oldalak.js-ben
// szerepel: pl. 'kepek/', 'jogi/privacy/'. A kezdőlap 'index.html' (a nav-bar.js így ismeri fel).
export function aktualisOldal() {
    let utvonal = location.pathname.slice(GYOKER.pathname.length);
    if (utvonal.endsWith('index.html')) utvonal = utvonal.slice(0, -'index.html'.length);
    return utvonal || 'index.html';
}
