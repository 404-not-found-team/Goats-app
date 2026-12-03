// Játékszabályok: szövegsegédek (keresés, a lépések tárolt szövegének felbontása és visszaépítése, HTML-be írása).
// Tiszta függvények, DOM nélkül; a jatekszabalyok.js importálja.
import { esc } from '../../segedek/esc.js';

// kereséshez: kisbetű, ékezet nélkül
export function egyszerusit(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Egy lépés szövegét (a tárolt sortördelt formátumot) értelmezi: a "-"-tal kezdődő sorok
// elágazások, a többi a felvezető szöveg. Egy elágazás: "-feltétel → következmény". A régebbi
// mentésekben nincs nyíl, ott az első "?" választja el őket ("-Ha nem iszik? Dupla adag").
// Ugyanezt a formátumot építi vissza a szerkesztő (lásd lepesSzovegEpit).
export function lepesSzovegFelbont(szoveg) {
    const sorok = String(szoveg || '').split('\n').map(s => s.trim()).filter(Boolean);
    const bekezdes = [];
    const kimenetek = [];
    sorok.forEach(sor => {
        if (!sor.startsWith('-')) { bekezdes.push(sor); return; }
        const tartalom = sor.slice(1).trim();
        const nyil = tartalom.indexOf('→');
        if (nyil !== -1) {
            kimenetek.push({ feltetel: tartalom.slice(0, nyil).trim(), kovetkezmeny: tartalom.slice(nyil + 1).trim() });
            return;
        }
        const i = tartalom.indexOf('?');
        kimenetek.push(i === -1
            ? { feltetel: '', kovetkezmeny: tartalom }
            : { feltetel: tartalom.slice(0, i + 1), kovetkezmeny: tartalom.slice(i + 1).trim() });
    });
    return { bekezdes: bekezdes.join('\n'), kimenetek };
}

// A szerkesztő mezőiből (felvezető szöveg + feltétel/következmény párok) visszaépíti a tárolt
// sortördelt szöveget - ugyanazt a formátumot, amit a lepesSzovegFelbont vár.
export function lepesSzovegEpit(bekezdes, kimenetek) {
    const sorok = String(bekezdes || '').split('\n').map(s => s.trim()).filter(Boolean);
    kimenetek.forEach(({ feltetel, kovetkezmeny }) => {
        const f = (feltetel || '').trim();
        const k = (kovetkezmeny || '').trim();
        // feltétellel nyíl választja el (így a kérdőjel nélküli feltétel sem csúszik át a következménybe)
        if (f) sorok.push(`-${f} → ${k}`.trimEnd());
        else if (k) sorok.push(`-${k}`);
    });
    return sorok.join('\n');
}

export function lepesSzovegHTML(szoveg) {
    const { bekezdes, kimenetek } = lepesSzovegFelbont(szoveg);
    let html = '';
    if (bekezdes) html += `<p>${esc(bekezdes).replace(/\n/g, '<br>')}</p>`;
    html += kimenetek.map(({ feltetel, kovetkezmeny }) =>
        `<p class="jsz-elagazas">${feltetel ? `<b>${esc(feltetel)}</b> ` : ''}${esc(kovetkezmeny)}</p>`).join('');
    return html || `<p>${esc(szoveg)}</p>`;
}
