// A beállítások menü modaljai, modalonként külön sablonban (statikus HTML, felhasználói szöveg nincs
// benne: a neveket, adatokat a modulok textContent-tel írják be). A feliratok tr()-rel a kiválasztott
// nyelven kerülnek be (a nyelvi fájlból, ezért HTML-ként beilleszthetők). Az injectUserNavHTML() fűzi be őket.
// A jogi oldalak linkjei az ut()-tal teljes címek, mert a modal az app minden mappájának oldalain megnyílik.
import { ut } from '../segedek/utvonal.js';

// Kis vonalas ikonok (SVG) a gombokhoz: emoji helyett, a téma szövegszínét veszik fel
const IKON = {
  szem: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.5 0-10-7-10-7a18.4 18.4 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="2" y1="2" x2="22" y2="22"/></svg>',
  szemKi: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  masol: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  pipa: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
};
export { IKON };

// Az al-ablakok (Csoport adatok, Beállítások) fejléce a közös ablak (css/elemek/ablak.css) sávja:
// balra ‹ vissza a profil menübe, középen a cím, jobbra × bezárás
const NYIL_VISSZA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>';
const X_IKON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
const visszaFejlec = (cim, cimId, bezarId) => `
      <div class="ablak-fej">
        <button type="button" class="ablak-bezar" data-vissza-profil aria-label="${tr('back_to_menu', 'Vissza a menübe')}">${NYIL_VISSZA}</button>
        <h2 id="${cimId}" class="ablak-cim">${cim}</h2>
        <button type="button" id="${bezarId}" class="ablak-bezar ablak-bezar-jobbra" aria-label="${tr('close', 'Bezárás')}">${X_IKON}</button>
      </div>`;

const BELEPES_MODAL = `
  <!-- BELÉPÉS / CSOPORT MODAL -->
  <div id="auth-modal" class="sm-overlay" role="dialog" aria-modal="true" aria-labelledby="auth-title" hidden>
    <div class="sm-card auth-kartya">
      <div class="sm-header sm-fejlec-sor">
        <h3 id="auth-title">${tr('login', 'Belépés')}</h3>
        <button type="button" aria-label="${tr('close', 'Bezárás')}" id="close-auth-btn" class="sm-close-btn">&times;</button>
      </div>

      <!-- 1. lépés: Google bejelentkezés (ha nincs session) -->
      <div id="auth-step-login">
        <p class="auth-leiras">
          ${tr('login_intro', 'Jelentkezz be Google-fiókkal, utána csatlakozhatsz egy csoporthoz vagy létrehozhatsz egy újat.')}
        </p>
        <button id="google-login-btn" class="gomb-uj-ital gomb-google">
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google logo" class="ikon-20">
          ${tr('login_google', 'Bejelentkezés Google-fiókkal')}
        </button>
        <p class="mt-15 szoveg-kicsi">
          ${tr('login_agreement_prefix', 'A bejelentkezéssel elfogadod a')}
          <a href="${ut('html/jogi/felhasznalasi-feltetelek.html')}" target="_blank" rel="noopener" class="link-akcent">${tr('the_terms_link', 'Felhasználási feltételeket')}</a>
          ${tr('login_agreement_middle', 'és az')}
          <a href="${ut('html/jogi/privacy.html')}" target="_blank" rel="noopener" class="link-akcent">${tr('the_privacy_link', 'Adatvédelmi tájékoztatót')}</a>${tr('login_agreement_suffix', ', és kijelented, hogy elmúltál 18 éves.')}
        </p>
      </div>

      <!-- 2. lépés: csoport (ha van session, de nincs csoport) -->
      <div id="auth-step-group" hidden>
        <p id="auth-user-line" class="auth-user-line"></p>

        <div id="sign-in-code-section" class="mb-20">
          <div class="floating-group mb-8">
            <input type="text" id="auth-group-code-input" class="floating-input" placeholder=" " autocomplete="off" />
            <label class="floating-label">${tr('existing_group_code', 'Meglévő csoportkód')}</label>
          </div>
          <button id="auth-submit-btn" class="gomb-uj-ital gomb-teljes">${tr('join_group_btn', 'Csatlakozás a csoporthoz')}</button>
        </div>

        <div class="elvalaszto-szoveg">${tr('or_create_new', 'vagy hozz létre egy újat:')}</div>

        <div id="create-group-section">
          <div class="floating-group mb-8">
            <input type="text" id="new-group-name-input" class="floating-input" placeholder=" " maxlength="40" autocomplete="off" />
            <label class="floating-label">${tr('new_group_name', 'Új csoport neve (pl. "Buli Csapat")')}</label>
          </div>
          <button id="create-group-btn" class="gomb-uj-ital gomb-siker">${tr('create_group_btn', 'Új csoport létrehozása')}</button>
        </div>
      </div>

      <div id="auth-status" class="status-blokk"></div>
    </div>
  </div>
`;

const PROFIL_MODAL = `
  <!-- PROFIL MENÜ: lenyíló menü a profilgomb alatt (gépen az oldalsáv profilkártyája, telefonon a jobb
       felső kör alatt; a helyét a profil-modal.js állítja be). Kívülre kattintva vagy Esc-re bezárul. -->
  <div id="profile-modal" class="sm-overlay profil-lenyilo" role="dialog" aria-modal="true" aria-labelledby="profile-display-name" hidden>
    <div class="google-profile-card">
      <div class="google-user-header">
        <div id="group-avatar-badge" class="google-avatar-circle large"></div>
        <div class="google-user-info">
          <h3 id="profile-display-name">${tr('no_name', 'Nincs név')}</h3>
          <span id="profile-group-name" class="profil-csoportnev"></span>
        </div>
      </div>

      <div class="profil-menu-lista">
        <button id="open-group-details-btn" class="profil-menu-sor"><span>${tr('group_details', 'Csoport adatok')}</span><span class="arrow-icon">›</span></button>
        <button id="open-join-group-btn" class="profil-menu-sor" hidden><span>${tr('join_or_new_group', 'Csatlakozás / új csoport')}</span><span class="arrow-icon">›</span></button>
        <button id="open-settings-btn" class="profil-menu-sor"><span>${tr('settings', 'Beállítások')}</span><span class="arrow-icon">›</span></button>
        <span class="profil-menu-elvalaszto" aria-hidden="true"></span>
        <button id="logout-btn" class="profil-menu-sor veszely"><span>${tr('logout', 'Kijelentkezés')}</span></button>
      </div>
      <p id="profile-status" class="sm-status sm-status-small"></p>
    </div>
  </div>
`;

const CSOPORT_ADATOK_MODAL = `
  <!-- CSOPORT ADATOK (a közös ablak alapján: telefonon teljes képernyő, gépen középső kártya) -->
  <div id="group-details-modal" class="sm-overlay ablak-hatter beall-ablak" hidden>
    <div class="ablak" role="dialog" aria-modal="true" aria-labelledby="group-details-cim">${visszaFejlec(tr('group_details', 'Csoport adatok'), 'group-details-cim', 'close-group-details-btn')}
      <div class="ablak-torzs beall-torzs">
        <p id="group-no-group" class="csoport-nelkul" hidden>${tr('no_group_yet', 'Még nem tartozol csoporthoz.')}</p>

        <div id="group-content">
          <label class="sm-label" for="group-name-display">${tr('group_name', 'Csoport neve')}</label>
          <div class="beall-doboz beall-mezo-sor">
            <input type="text" id="group-name-display" class="beall-input" maxlength="40" readonly />
            <span id="group-name-status" class="beall-mezo-allapot" role="status" aria-live="polite"></span>
          </div>

          <label class="sm-label valaszto-kovetkezo" for="group-code-display">${tr('group_code_label', 'Csoportkód (ezzel tudnak csatlakozni)')}</label>
          <div class="beall-doboz beall-mezo-sor">
            <input type="password" id="group-code-display" class="beall-input beall-kod" readonly />
            <button id="toggle-group-code-visibility" type="button" class="beall-ikon-gomb" aria-label="${tr('show_code', 'Kód mutatása')}">${IKON.szem}</button>
            <button id="copy-group-code-btn" type="button" class="beall-ikon-gomb" aria-label="${tr('copy_code', 'Kód másolása')}">${IKON.masol}</button>
          </div>

          <p id="tagok-cim" class="sm-label valaszto-kovetkezo">${tr('members', 'Tagok')}</p>
          <div id="group-members-list" class="beall-doboz beall-tagok"></div>
          <div class="beall-linkek">
            <button id="indit-eltavolitas-btn" type="button" class="beall-link" hidden>${tr('remove_members', 'Tagok eltávolítása')}</button>
            <button id="indit-atadas-btn" type="button" class="beall-link" hidden>${tr('transfer_admin', 'Admin jog átadása')}</button>
          </div>
          <p id="muveletek-sugo" class="szoveg-kicsi beall-leiras" hidden></p>
          <div class="beall-gombsor">
            <button id="muveletek-megse-btn" type="button" class="sm-btn" hidden>${tr('cancel', 'Mégse')}</button>
            <button id="muveletek-vegrehajt-btn" type="button" class="sm-btn sm-btn-save" hidden>${tr('execute', 'Végrehajtás')}</button>
          </div>

          <!-- Veszélyes műveletek: a Kilépés mindenkinek látszik, a többi csak adminnak -->
          <div id="csoport-muveletek-blokk">
            <p class="sm-label valaszto-kovetkezo">${tr('danger_zone', 'Veszélyes műveletek')}</p>
            <div class="beall-veszely">
              <button id="regenerate-code-btn" type="button" class="beall-veszely-gomb" hidden>${tr('regenerate_code', 'Új csoportkód generálása')}</button>
              <button id="leave-group-btn" type="button" class="beall-veszely-gomb">${tr('leave_group', 'Kilépés a csoportból')}</button>
              <button id="delete-group-btn" type="button" class="beall-veszely-gomb" hidden>${tr('delete_group', 'Csoport törlése')}</button>
            </div>
            <p id="group-details-status" class="sm-status sm-status-small"></p>
          </div>
        </div>
      </div>
    </div>
  </div>
`;

const TOS_UJRAELFOGADAS_MODAL = `
  <!-- FELTÉTELEK ÚJRAELFOGADÁSA: csak akkor jelenik meg, ha a TOS_VERSION változott azóta,
       hogy a felhasználó utoljára elfogadta. Szándékosan nincs bezáró (X) gombja (blokkoló). -->
  <div id="tos-ujraelfogadas-modal" class="tos-ujra" role="dialog" aria-modal="true" aria-labelledby="tos-ujra-cim" hidden>
    <div class="tos-ujra-panel">
      <span class="tos-ujra-ikon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"></path><path d="M9 12l2 2 4-4"></path></svg></span>
      <h1 id="tos-ujra-cim" class="tos-ujra-cim">${tr('tos_updated_title', 'Frissültek a feltételeink')}</h1>
      <p class="tos-ujra-szoveg">${tr('tos_updated_text', 'A Felhasználási feltételeket azóta frissítettük, hogy utoljára elfogadtad. A továbbhasználathoz el kell fogadnod az új verziót.')}</p>
      <a href="${ut('html/jogi/felhasznalasi-feltetelek.html')}" target="_blank" rel="noopener" class="tos-ujra-link">${tr('open_full_text', 'A teljes szöveg megnyitása')}</a>
      <button id="ujraelfogad-btn" type="button" class="tos-ujra-fo">${tr('i_accept', 'Elfogadom')}</button>
      <p id="ujraelfogadas-status" class="sm-status sm-status-small"></p>
    </div>
  </div>
`;

const BEALLITASOK_MODAL = `
  <!-- BEÁLLÍTÁSOK (fiók, téma, nyelv, értesítések; a közös ablak alapján) -->
  <div id="settings-modal" class="sm-overlay ablak-hatter beall-ablak" hidden>
    <div class="ablak" role="dialog" aria-modal="true" aria-labelledby="settings-cim">${visszaFejlec(tr('settings', 'Beállítások'), 'settings-cim', 'close-settings-btn')}
      <div class="ablak-torzs beall-torzs">
        <label class="sm-label" for="own-name-input">${tr('account', 'Fiók')}</label>
        <div class="beall-doboz beall-mezo-sor">
          <input type="text" id="own-name-input" class="beall-input" maxlength="30" autocomplete="off" aria-describedby="fiok-leiras" />
          <span id="own-name-status" class="beall-mezo-allapot" role="status" aria-live="polite"></span>
        </div>
        <p id="fiok-leiras" class="szoveg-kicsi beall-leiras">${tr('name_seen_hint', 'Így látnak a csoportod tagjai')}<!-- · <span id="profile-display-email"></span>--></p>

        <p id="tema-cimke" class="sm-label valaszto-kovetkezo">${tr('choose_theme', 'Téma kiválasztása:')}</p>
        <div id="tema-kartyak" class="valaszto-racs" role="radiogroup" aria-labelledby="tema-cimke"></div>

        <p id="nyelv-cimke" class="sm-label valaszto-kovetkezo">${tr('choose_language', 'Nyelv kiválasztása:')}</p>
        <div id="nyelv-kartyak" class="valaszto-racs" role="radiogroup" aria-labelledby="nyelv-cimke"></div>

        <div id="ertesites-szakasz" hidden>
          <p id="ertesites-cimke" class="sm-label valaszto-kovetkezo">${tr('notifications', 'Értesítések:')}</p>
          <button id="ertesites-kapcsolo" type="button" class="ertesites-kapcsolo" role="switch" aria-checked="false" aria-labelledby="ertesites-cimke">
            <span class="ertesites-kapcsolo-sav" aria-hidden="true"><span class="ertesites-kapcsolo-gomb"></span></span>
            <span class="ertesites-kapcsolo-szoveg">${tr('push_off', 'Kikapcsolva')}</span>
          </button>
          <p class="szoveg-kicsi ertesites-leiras">${tr('push_desc', 'Értesítést kapsz, ha valaki tartozást ír fel neked, vagy új eseményt vesz fel a naptárba. Eszközönként külön kell bekapcsolni.')}</p>
          <p id="ertesites-allapot" class="sm-status sm-status-small" role="status" aria-live="polite"></p>
        </div>

        <div id="gnaptar-szakasz" hidden>
          <p id="gnaptar-cimke" class="sm-label valaszto-kovetkezo">${tr('gcal_title', 'Google Naptár:')}</p>
          <button id="gnaptar-kapcsolo" type="button" class="ertesites-kapcsolo" role="switch" aria-checked="false" aria-labelledby="gnaptar-cimke">
            <span class="ertesites-kapcsolo-sav" aria-hidden="true"><span class="ertesites-kapcsolo-gomb"></span></span>
            <span class="ertesites-kapcsolo-szoveg">${tr('push_off', 'Kikapcsolva')}</span>
          </button>
          <p class="szoveg-kicsi ertesites-leiras">${tr('gcal_desc', 'A csoport eseményei megjelennek a Google Naptáradban, egy külön „ATG” naptárban. Ehhez a naptárt megosztjuk az e-mail címeddel.')}</p>
          <p id="gnaptar-allapot" class="sm-status sm-status-small" role="status" aria-live="polite"></p>
        </div>

        <p class="sm-label valaszto-kovetkezo">${tr('other', 'Egyéb')}</p>
        <a href="${ut('html/jogi/')}" class="beall-doboz beall-link-sor"><span>${tr('legal_information', 'Jogi információk')}</span><span class="arrow-icon">›</span></a>

        <p class="sm-label valaszto-kovetkezo">${tr('danger_zone', 'Veszélyes műveletek')}</p>
        <div class="beall-veszely">
          <button id="delete-account-btn" type="button" class="beall-veszely-gomb">${tr('delete_profile', 'Fiók törlése')}</button>
        </div>
        <p id="profile-details-status" class="sm-status sm-status-small"></p>
      </div>
    </div>
  </div>
`;

// A beillesztés sorrendje (a DOM-ban egymás után)
const MODALOK = [
  BELEPES_MODAL,
  PROFIL_MODAL,
  CSOPORT_ADATOK_MODAL,
  TOS_UJRAELFOGADAS_MODAL,
  BEALLITASOK_MODAL,
];

// Telefonon (≤600px) a profil a lap fejlécének sorába költözik: balra a cím, jobbra a gombok, a sor végén
// a profil – így a gombokkal egy sorban és egy magasságban van (nem lebeg a sarokban). Szélesebb nézetben
// visszakerül az oldalsávba, a menü fölé. A matchMedia figyeli az átméretezést / elforgatást is.
function profilHelyeTelefonon(profil, oldalsav) {
  const fejlec = document.querySelector('.fejlec-gombok-tarolo');
  if (!fejlec) return;
  const telefon = window.matchMedia('(max-width: 600px)');
  const igazit = () => {
    if (telefon.matches) {
      if (profil.parentElement !== fejlec) fejlec.appendChild(profil);
    } else if (profil.parentElement !== oldalsav) {
      oldalsav.prepend(profil);
    }
    profil.classList.toggle('fejlec-profil', telefon.matches);
  };
  igazit();
  telefon.addEventListener('change', igazit);
}

export function injectUserNavHTML(state) {
  const isLogged = !!state?.user;

  const headerContainer = document.createElement('div');
  headerContainer.className = 'top-user-nav';

  if (!isLogged) {
    headerContainer.innerHTML = `
      <button id="open-auth-modal-btn" class="nav-auth-btn">${tr('login', 'Belépés')}</button>
    `;
  } else {
    headerContainer.innerHTML = `
      <button id="open-profile-modal-btn" class="nav-profile-btn" title="${tr('profile', 'Profil')}">
        <div id="header-user-avatar" class="google-avatar-circle"></div>
        <span class="profil-szoveg">
          <span id="header-user-name" class="profil-nev"></span>
          <span id="header-group-name" class="profil-csoport"></span>
        </span>
      </button>
    `;
    const emoji = localStorage.getItem('goats_group_emoji');
    const sign = emoji || (state.group?.group_name || state.displayName || '🐐').charAt(0).toUpperCase();
    headerContainer.querySelector('#header-user-avatar').textContent = sign;
    // a nevek felhasználói adatok: textContent-tel, nem HTML-ként
    headerContainer.querySelector('#header-user-name').textContent = state.displayName || '';
    headerContainer.querySelector('#header-group-name').textContent = state.group?.group_name || '';
  }

  // Asztali nézetben a profil a navbar fölé kerül (a .jobb-kontenet oldalsávba, a menü fölé);
  // ahol nincs oldalsáv (pl. a belépési oldal), ott a régi helyén marad, a jobb felső sarokban
  const oldalsav = document.querySelector('.jobb-kontenet');
  if (oldalsav) {
    headerContainer.classList.add('sav-profil');
    oldalsav.prepend(headerContainer);
    profilHelyeTelefonon(headerContainer, oldalsav);
  } else {
    document.body.appendChild(headerContainer);
  }

  document.body.insertAdjacentHTML('beforeend', MODALOK.join('\n'));
}
