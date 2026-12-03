// Csatlakozás vagy új csoport után: "Üdv a csoportban!" ablak, ahol beállíthatod a neved és a színed.
// A szín csoportonként a goatgame_szinek táblába kerül (ugyanoda, ahova a Tabella is menti), és a Tabella
// mellett a Tartozások monogramjai is ezt használják.
// A csatlakozás / létrehozás után az oldal újratölt, ezért a belepes-modal.js csak megjelöli
// (ujTagProfilJelol), és az újratöltés után a beallitasok-modal.js nyitja meg (ujTagProfilFelajanlas).
import { getState, refresh } from '../hitelesites.js';
import { client } from '../supabase-client.js';
import { hibaVan } from '../supabase_hibakezeles.js';
import { updateMyDisplayName } from '../admin-muveletek.js';
import { fokuszAllit } from '../segedek/modal-fokusz.js';

const JELOLO = 'goats_uj_tag_profil';
const SZINEK = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#78716c'];

export function ujTagProfilJelol() {
    try { localStorage.setItem(JELOLO, '1'); } catch { /* nem kritikus */ }
}

const jelolve = () => { try { return localStorage.getItem(JELOLO) === '1'; } catch { return false; } };
const jelolesTorles = () => { try { localStorage.removeItem(JELOLO); } catch { /* nem kritikus */ } };

// Egész oldalas: felül a monogram a választott színnel (élő előnézet), alatta a név és a színek,
// alul a Mentés és a Később (css/elemek/ablakok.css, .utp-oldal)
const SABLON = () => `
  <div id="uj-tag-profil" class="utp-oldal" role="dialog" aria-modal="true" aria-labelledby="uj-tag-cim" hidden>
    <div class="utp-tartalom">
      <span id="uj-tag-monogram" class="utp-monogram" aria-hidden="true"></span>
      <h2 id="uj-tag-cim" class="utp-cim">${tr('welcome_group', 'Üdv a csoportban!')}</h2>
      <p class="utp-szoveg">${tr('welcome_group_text', 'Így fognak látni a többiek. A színed a Tabellán és a Tartozásoknál jelenik meg.')}</p>
      <label class="utp-cimke" for="uj-tag-nev">${tr('your_name', 'A neved')}</label>
      <input id="uj-tag-nev" type="text" class="utp-mezo" maxlength="30" autocomplete="off">
      <p id="uj-tag-szin-cim" class="utp-cimke">${tr('your_color', 'A színed')}</p>
      <div id="uj-tag-szinek" class="uj-tag-szinek" role="radiogroup" aria-labelledby="uj-tag-szin-cim"></div>
      <p id="uj-tag-allapot" class="sm-status sm-status-small" role="status" aria-live="polite"></p>
    </div>
    <div class="utp-also">
      <button id="uj-tag-mentes" type="button" class="utp-fo">${tr('save', 'Mentés')}</button>
      <button id="uj-tag-kesobb" type="button" class="utp-kesobb">${tr('later', 'Később')}</button>
    </div>
  </div>
`;

// Szín CSS-osztályként (CSP: nincs style attribútum); a szin-osztaly.js-t nem minden oldal tölti be,
// ezért itt is van egy kicsi
let lap = null;
function szinOsztaly(szin) {
    const nev = `utpsz-${szin.slice(1)}`;
    if (!lap) {
        lap = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, lap];
    }
    if (![...lap.cssRules].some(r => r.selectorText === `.${nev}`)) lap.insertRule(`.${nev} { --utp: ${szin}; }`, lap.cssRules.length);
    return nev;
}

// Megnyitja az ablakot, ha csatlakozás / létrehozás után vagyunk. true, ha megnyitotta (ilyenkor a
// többi felugró ablak várjon).
export function ujTagProfilFelajanlas(state) {
    if (!jelolve()) return false;
    if (!state?.user || !state.group) { if (!state?.allapotHiba) jelolesTorles(); return false; }

    document.body.insertAdjacentHTML('beforeend', SABLON());
    const ablak = document.getElementById('uj-tag-profil');
    const nevMezo = document.getElementById('uj-tag-nev');
    const szinDoboz = document.getElementById('uj-tag-szinek');
    const allapot = document.getElementById('uj-tag-allapot');
    nevMezo.value = state.displayName || '';
    let valasztott = SZINEK[0];

    // az "Egyéni" egy színmező: a saját színválasztó nyílik rá (js/segedek/szinvalaszto.js)
    const egyeni = document.createElement('input');
    egyeni.type = 'color';
    egyeni.className = 'uj-tag-egyeni';
    egyeni.value = '#7c3aed';
    egyeni.setAttribute('aria-label', tr('custom_color', 'Egyéni szín'));

    const monogram = document.getElementById('uj-tag-monogram');
    const elonezet = () => {
        monogram.textContent = (nevMezo.value.trim() || '?').charAt(0).toUpperCase();
        [...monogram.classList].filter(o => o.startsWith('utpsz-')).forEach(o => monogram.classList.remove(o));
        monogram.classList.add(szinOsztaly(valasztott));
    };
    nevMezo.addEventListener('input', elonezet);
    const jelol = () => {
        elonezet();
        szinDoboz.querySelectorAll('.uj-tag-potty').forEach(p => p.setAttribute('aria-checked', String(p.dataset.szin === valasztott)));
        egyeni.classList.toggle('kivalasztva', !SZINEK.includes(valasztott));
    };
    szinDoboz.append(...SZINEK.map(szin => {
        const p = document.createElement('button');
        p.type = 'button';
        p.className = `uj-tag-potty ${szinOsztaly(szin)}`;
        p.dataset.szin = szin;
        p.setAttribute('role', 'radio');
        p.setAttribute('aria-label', szin.toUpperCase());
        p.addEventListener('click', () => { valasztott = szin; jelol(); });
        return p;
    }), egyeni);
    egyeni.addEventListener('change', () => { valasztott = egyeni.value; jelol(); });

    // alapból az első szín, amit a csoportban még senki nem választott
    client.from('goatgame_szinek').select('szin').eq('group_id', state.group.id).then(({ data }) => {
        const foglalt = new Set((data || []).map(s => String(s.szin).toLowerCase()));
        valasztott = SZINEK.find(s => !foglalt.has(s)) || SZINEK[0];
        jelol();
    });
    jelol();

    const zar = () => { jelolesTorles(); document.body.classList.remove('utp-nyitva'); ablak.remove(); };
    document.getElementById('uj-tag-kesobb').addEventListener('click', zar);
    document.getElementById('uj-tag-mentes').addEventListener('click', async (e) => {
        const gomb = e.currentTarget;
        const nev = nevMezo.value.trim();
        gomb.disabled = true;
        allapot.classList.remove('status-hiba');
        allapot.textContent = tr('saving', 'Mentés...');
        // név: csak ha változott (a hosszt és az ütközést az updateMyDisplayName jelzi)
        if (nev !== (getState().displayName || '')) {
            const ok = await updateMyDisplayName(nev);
            if (!ok) { allapot.textContent = ''; gomb.disabled = false; return; }
        }
        const { user, group } = getState();
        const { error } = await client.from('goatgame_szinek')
            .upsert({ group_id: group.id, user_id: user.id, szin: valasztott }, { onConflict: 'group_id,user_id' });
        if (hibaVan(error, 'a szín mentésekor')) {
            allapot.textContent = tr('err_save_retry', 'A mentés nem sikerült, próbáld újra.');
            allapot.classList.add('status-hiba');
            gomb.disabled = false;
            return;
        }
        await refresh();
        zar();
    });

    setTimeout(() => {
        if (document.getElementById('tos-ujraelfogadas-modal')?.hidden === false) return;
        jelolesTorles(); // egyszer jelenik meg; a nevet és a színt később a Beállításokban / a Tabellán is állíthatja
        ablak.hidden = false;
        document.body.classList.add('utp-nyitva');
        fokuszAllit(ablak);
        nevMezo.focus();
    }, 600);
    return true;
}
