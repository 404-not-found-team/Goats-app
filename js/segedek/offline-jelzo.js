// "Nincs internet" sáv: ha nincs net, vagy a legutóbbi frissítés hálózati hiba miatt nem sikerült,
// az oldal tetején jelezzük, hogy az utoljára látott adatok látszanak, és a módosítások most nem mentődnek.
// Ha visszajön a net, a hitelesites.js frissít, és a sáv magától eltűnik. A main.js tölti be.
import { getState, onChange } from '../hitelesites.js';

const sav = document.createElement('p');
sav.className = 'offline-sav';
sav.setAttribute('role', 'status');
sav.hidden = true;

function frissit() {
    const offline = navigator.onLine === false || !!getState().offline;
    sav.textContent = tr('offline_banner', 'Nincs internet. Az utoljára látott adatokat látod, a módosítások most nem mentődnek.');
    sav.hidden = !offline;
}

// az oldal tartalma fölé (a fejléc elé), ahol nincs ilyen, a body elejére
(document.querySelector('.jobb-sav') || document.body).prepend(sav);
frissit();
onChange(frissit);
window.addEventListener('online', frissit);
window.addEventListener('offline', frissit);
