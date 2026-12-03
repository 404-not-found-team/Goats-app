import { ujTagProfilJelol } from './uj-tag-profil.js';
import { ready, signInWithGoogle, joinGroup, createGroup, getState, onChange, funkcioEngedelyezett } from '../hitelesites.js';
import { funkcioGombTiltas, TILTVA_SZOVEG } from '../segedek/funkcio-kapcsolo.js';
import { taroltMeghivo, meghivoTorles, csoportnevKodbol, meghivoMegosztasa } from '../segedek/meghivo.js';
import { kezdoLepesekIndit } from '../segedek/kezdo-lepesek.js';

export function initAuthModal() {
  const get = id => document.getElementById(id);

  const el = {
    title: get('auth-title'),
    stepLogin: get('auth-step-login'),
    stepGroup: get('auth-step-group'),
    stepKesz: get('auth-step-kesz'),
    keszKod: get('auth-kesz-kod'),
    masolBtn: get('auth-kod-masol-btn'),
    tovabbBtn: get('auth-tovabb-btn'),
    userLine: get('auth-user-line'),
    status: get('auth-status'),
    googleBtn: get('google-login-btn'),
    codeInput: get('auth-group-code-input'),
    joinBtn: get('auth-submit-btn'),
    nameInput: get('new-group-name-input'),
    createBtn: get('create-group-btn'),
    meghivo: get('auth-meghivo'),
    meghivoNev: get('auth-meghivo-nev'),
    meghivoBetu: get('auth-meghivo-betu'),
    meghivoBtn: get('auth-meghivo-csatlakozas'),
    meghivoElvetes: get('auth-meghivo-elvetes'),
    urlap: get('auth-csoport-urlap'),
  };

  const STATUS_OSZTALY = { error: 'status-hiba', info: 'status-info', ok: 'status-ok' };
  const setStatus = (msg, kind) => {
    if (!el.status) return;
    el.status.textContent = msg || '';
    el.status.className = `auth-allapot ${STATUS_OSZTALY[kind] || ''}`;
  };
  const setBusy = (btn, on) => { if (btn) btn.disabled = on; };

  // A felület a valós állapotot tükrözi: nincs session -> belépés, van session -> csoport lépés
  // A "kész" lépés (új csoport kódja) addig marad, amíg a felhasználó a Tovább gombbal be nem zárja
  let keszKod = null;
  let meghivo = null; // { kod, nev } ha meghívó linkkel érkezett és még nincs csoportja
  function renderStep() {
    const { user } = getState();
    if (el.meghivo) el.meghivo.hidden = !meghivo;
    if (el.urlap) el.urlap.hidden = !!meghivo;
    if (el.stepLogin) el.stepLogin.hidden = !!user;
    if (el.stepGroup) el.stepGroup.hidden = !user || !!keszKod;
    if (el.stepKesz) el.stepKesz.hidden = !keszKod;
    if (el.title) el.title.textContent = user ? tr('group', 'Csoport') : tr('login', 'Belépés');
    if (el.userLine) el.userLine.textContent = user ? tr('logged_in_as', 'Bejelentkezve: {email}', { email: user.email }) : '';
    // Globálisan kikapcsolt csatlakozás / csoportlétrehozás (FELADAT15); a szerver is elutasítaná
    funkcioGombTiltas(el.joinBtn, 'funkcio_csoportcsatlakozas');
    funkcioGombTiltas(el.createBtn, 'funkcio_uj_csoport');
  }
  renderStep();
  onChange(renderStep);
  ready.then(renderStep); // pillanatképből betöltött állapotnál nincs onChange: a kapcsolókat így is alkalmazzuk

  // ---- 1. Google bejelentkezés ----
  // Nincs külön elfogadó checkbox: a bejelentkezési képernyőn lévő szöveg mondja ki, hogy a
  // bejelentkezés egyben elfogadás is. A tényleges rögzítés változatlanul az accept_tos RPC-vel
  // történik (lásd hitelesites.js signInWithGoogle / applyPendingTos).
  el.googleBtn?.addEventListener('click', async () => {
    setBusy(el.googleBtn, true);
    setStatus(tr('redirect_google', 'Átirányítás a Google bejelentkezéshez...'), 'info');
    try {
      await signInWithGoogle(); // az oldal elnavigál, ha sikeres
    } catch (err) {
      setStatus(err.message || tr('err_login_start', 'Nem sikerült elindítani a bejelentkezést.'), 'error');
      setBusy(el.googleBtn, false);
    }
  });

  // ---- 2. Csatlakozás meglévő csoporthoz ----
  async function doJoin() {
    const code = (el.codeInput?.value || '').trim();
    if (!code) return setStatus(tr('enter_group_code', 'Írd be a csoportkódot.'), 'error');
    if (!funkcioEngedelyezett('funkcio_csoportcsatlakozas')) return setStatus(TILTVA_SZOVEG, 'error');

    setBusy(el.joinBtn, true);
    setStatus(tr('joining', 'Csatlakozás...'), 'info');
    try {
      await joinGroup(code);
      ujTagProfilJelol(); // az újratöltés után: név és szín beállítása
      meghivoTorles();
      kezdoLepesekIndit();
      setStatus(tr('joined_ok', 'Csatlakoztál a csoporthoz.'), 'ok');
      setTimeout(() => location.reload(), 600);
    } catch (err) {
      setStatus(err.message || tr('err_invalid_code', 'Érvénytelen csoportkód.'), 'error');
      setBusy(el.joinBtn, false);
      funkcioGombTiltas(el.joinBtn, 'funkcio_csoportcsatlakozas');
    }
  }
  el.joinBtn?.addEventListener('click', doJoin);
  el.codeInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });

  // ---- 3. Új csoport létrehozása ----
  async function doCreate() {
    const name = (el.nameInput?.value || '').trim();
    if (name.length < 2 || name.length > 40) {
      return setStatus(tr('err_group_name_2_40', 'A csoport neve 2–40 karakter lehet.'), 'error');
    }
    if (!funkcioEngedelyezett('funkcio_uj_csoport')) return setStatus(TILTVA_SZOVEG, 'error');

    setBusy(el.createBtn, true);
    setStatus(tr('creating_group', 'Új csoport létrehozása...'), 'info');
    try {
      const data = await createGroup(name);
      ujTagProfilJelol(); // a "Tovább" utáni újratöltéskor: név és szín beállítása
      meghivoTorles();
      kezdoLepesekIndit();
      keszKod = data.join_code;
      keszCsoportnev = data.group_name;
      if (el.keszKod) el.keszKod.textContent = keszKod;
      setStatus('', '');
      renderStep();
      el.tovabbBtn?.focus();
    } catch (err) {
      setStatus(err.message || tr('err_group_create', 'Nem sikerült létrehozni a csoportot. Próbáld újra.'), 'error');
      setBusy(el.createBtn, false);
      funkcioGombTiltas(el.createBtn, 'funkcio_uj_csoport');
    }
  }
  el.createBtn?.addEventListener('click', doCreate);

  // ---- 4. Kész: meghívó küldése (megosztás / link másolása), majd tovább az appba ----
  let keszCsoportnev = '';
  el.masolBtn?.addEventListener('click', async () => {
    const eredmeny = await meghivoMegosztasa(keszKod, keszCsoportnev);
    if (eredmeny === 'masolva') setStatus(tr('invite_link_copied', 'A meghívó link a vágólapra került.'), 'ok');
    else if (eredmeny === 'hiba') setStatus(tr('copy_failed', 'Nem sikerült másolni, írd le a kódot.'), 'error');
    else setStatus('', '');
  });

  // ---- Meghívó linkkel érkezett: egy koppintásos csatlakozás ----
  el.meghivoBtn?.addEventListener('click', () => {
    if (!meghivo) return;
    if (el.codeInput) el.codeInput.value = meghivo.kod;
    setBusy(el.meghivoBtn, true);
    doJoin().finally(() => setBusy(el.meghivoBtn, false));
  });
  el.meghivoElvetes?.addEventListener('click', () => {
    meghivo = null;
    meghivoTorles();
    setStatus('', '');
    renderStep();
    el.codeInput?.focus();
  });

  // Bejelentkezve, csoport nélkül, tárolt meghívóval: az ablak a meghívóval nyílik.
  // Ha már van csoportja, csak jelezzük (egy ember egy csoportban lehet), és a meghívót elfelejtjük.
  ready.then(async (allapot) => {
    const m = taroltMeghivo();
    if (!m || !allapot?.user || allapot.allapotHiba) return;
    if (allapot.group) {
      meghivoTorles();
      window.goatsAblak?.toast(tr('invite_already_member', 'Már tagja vagy egy csoportnak ({group}), ezért a meghívót nem tudod használni. Ha át szeretnél lépni, előbb lépj ki a Csoport adatoknál.', { group: allapot.group.group_name }), 'info');
      return;
    }
    let nev;
    try { nev = await csoportnevKodbol(m.kod); } catch { nev = undefined; }
    if (nev === null) {
      meghivoTorles();
      setStatus(tr('invite_invalid_short', 'A meghívó link már nem érvényes. Add meg a csoportkódot, vagy hozz létre új csoportot.'), 'error');
      return;
    }
    meghivo = { kod: m.kod, nev };
    if (el.meghivoNev) el.meghivoNev.textContent = nev || tr('invite_a_group', 'egy csoportba');
    if (el.meghivoBetu) el.meghivoBetu.textContent = (nev || '+').charAt(0).toUpperCase();
    renderStep();
    get('auth-modal').hidden = false;
    el.meghivoBtn?.focus();
  });
  el.tovabbBtn?.addEventListener('click', () => location.reload());
  // ha a kész lépésnél az X-szel zárja be, akkor is újratöltünk (a fejléc, menü az új csoportot mutassa)
  get('close-auth-btn')?.addEventListener('click', () => { if (keszKod) location.reload(); });
  el.nameInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') doCreate(); });
}
