// A kezdőlap (index.html) legelső, szinkron scriptje: ha a supabase-js munkamenet-tokenje
// ("sb-<projekt>-auth-token") megvan a localStorage-ban, a felhasználó szinte biztosan be van
// jelentkezve, ezért még a kirajzolás ELŐTT a html/pages/app.html-re irányítunk (a bejelentkező oldal így
// nem villan fel). Ha a token hiányzik, a js/pages/bejelentkezes/bejelentkezes-oldal.js teljes ellenőrzése dönt.
// Klasszikus, nem halasztott script: a <head>-ben, minden más előtt kell betölteni.
(function () {
    // Meghívó link (?meghivo=KÓD): a kódot MÉG az átirányítás előtt elmentjük, hogy belépés után
    // (vagy ha már be van jelentkezve) az app felajánlhassa a csatlakozást. Lásd js/segedek/meghivo.js.
    try {
        const kod = new URLSearchParams(location.search).get('meghivo');
        if (kod && /^[A-Za-z0-9-]{1,32}$/.test(kod)) {
            localStorage.setItem('goats_meghivo', JSON.stringify({ kod: kod, ido: Date.now() }));
        }
    } catch { /* nem elérhető tárhely */ }
    try {
        if (Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))) {
            location.replace(new URL('../../html/pages/app.html', document.currentScript.src));
        }
    } catch { /* nem elérhető tárhely: a teljes ellenőrzés dönt */ }
})();
