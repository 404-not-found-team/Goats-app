# Projekt röviden
- Goats-app: baráti kör PWA (tartozások, ital-ranglista, tervek, játékok, képek, Hány napja). Statikus HTML + CSS + vanilla JS (ES modulok), Supabase (auth, adatbázis, RPC-k), service worker, i18n hu/en/de. Repó: 404-not-found-team/Goats-app (main); helyi mappa: D:\02_Dev\Goats-app.
- `html/pages/` – oldalak (app = Kezdőlap, tartozasok, ranglista, tervek, jatekszabalyok, goatsgame, hanynapja, kepek, admin, tesztelok)
- `js/pages/<oldal>/` – oldalankénti JS (pl. tartozasok.js, tartozasok-adat.js, tartozasok-egyenlites.js; ranglista-szuro.js, ranglista-kartyak.js, ranglista-urlap.js)
- `js/segedek/` – közös segédek: ablakok.js (goatsAblak: toast, megerosites, begepeloMegerosites, pontBekeres, nyit, zar), nyelv.js (tr), html-esemenyek.js (data-katt kötés), funkcio-kapcsolo.js, szin-osztaly.js
- `js/settings/`, `js/beallitasok-modal.js` – profil és beállítások ablakai (beallitasok-sablonok.js: injectUserNavHTML, profilHelyeTelefonon)
- `js/nav-bar.js` – menü (NAV_IKON, img/nav/*.webp, „Több” fiók)
- `css/elemek/` – közös stílusok: ablak.css (új ablak-alap + görgetés-tiltás), ablakok.css, oldal-fejlec.css, navbar.css; `css/base/valtozok.css` – témák
- `nyelvek/*.json` – fordítások; `sw.js` – gyorsítótár (CACHE_NEV, ALAP lista); `js/pages/tesztelok/tesztelok-ujdonsagok.js` – Újdonságok

# Kész
- Tartozások új nézet: saját egyenleg + csoport-címkék („+3 000 Ákostól”), pár-panel (Kifizetve – RPC tartozas_kifizetese, Törlés megerősítéssel, Egyenlítés közös megerősítővel).
- Új tartozás ablak: lenyíló „Kinek?” (alapból a bejelentkezett tag) és „Ki tartozik?” (+ „Mindenki”).
- Közös ablak-alap (ablak.css, „C terv”), görgetés-tiltás minden nyitott ablakra, kis megerősítő ablak (.app-ablak-kerdes), kék érintési kiemelés kikapcsolva.
- Mobil fejléc egy sorban: cím balra, kerek ikon-gombok + profil jobbra; teljes/rövid gombpár (csak-teljes / csak-rovid) minden oldalon.
- Saját menüikonok (webp maszk, aktív oldalon a _filled változat).
- Zolcs commitjai: Tervek, Goats Game, Ranglista (ital értékelés, szűrők) új ablak-kinézet; Ranglistán a csoportszűrő felülete törölve.
- 2026-12-01 (Claude, main): a munka.md és a NOTES teljes listája:
  - Csoportszűrés minden maradéka törölve (JS, admin kapcsoló, fordítások, CSS, dokumentáció); csak saját szűrő van, alapból minden látszik. (Előtte a mentett szűrő nélküli csoportoknál egy ital sem látszott.)
  - Ranglista JS egyszerűsítve (kartyaAdatokBeallit, egy mentési út, valtsModot), hibajavítás: a szerkesztés gomb nem létező modalBezár()-t hívott; ital-kep.js-ből a halott kep_url / img/koktelok lánc törölve.
  - modal.js törölve; helyette goatsAblak.nyit(id, { bezaras, fokusz }) / zar(id) a js/segedek/ablakok.js-ben (háttérkattintás, Esc, fókusz vissza).
  - Új alapra költözött: Kezdőlap esemény-ablakai, Hány napja (telefonon), Képek (kivágó + jelentés, natív dialog marad), Csoport adatok, Beállítások, értesítés-felajánlás (kis kérdésablak), „Több” menü (alsó lap). Az Újdonságok és a Feltételek újraelfogadása már eddig is teljes képernyős volt.
  - Új CSS: .ablak-veszely-gomb (Törlés a törzs alján), .ablak-bezar-jobbra (‹ · cím · ×). Új fordítások: filter_categories, when_short, send.
  - Hibás aria-labelledby-k és lezáratlan divek javítva (Tervek, Goats Game, Ranglista). Újdonságok bejegyzés 2026-12-01. CACHE_NEV goats-v139.

  - Ranglista ital-adatlap a látványterv szerint (gép: középső kártya; telefon: nagy kép, alul rögzített „Hova kerüljön?” sáv; koktélnál tömör fej). A „Több” menühöz, az Újdonságokhoz és a Feltételekhez Zolcs kérésére nem nyúltunk tovább.

# Folyamatban
- Semmi félbehagyott munka.

# Következő lépések
1. Élesben kipróbálni (bejelentkezve, telefonon és gépen): az összes átköltöztetett ablak, a Ranglista szűrő, az ital szerkesztése (superadmin), a Kifizetve.
2. Adatbázis (csak jóváhagyással, pontos SQL-lel): groups.filter_settings oszlop, save_filter_settings RPC, a csoportszuro_csak_admin kapcsoló sora – már semmi nem használja, akkor törölhető, ha az új verzió élesben fut.
3. Még régi kinézetű ablakok: Belépés / csoport-csatlakozás (auth-modal), Ranglista „Új ital” ablak (modal-hatter-ui, nagy űrlap). (A régi .goatsgame-modal-overlay és több sm-overlay szabály a CSS-ben már csak maradvány, átnézés után törölhető.)
4. Lehetőség: a többi oldal saját nyit/zár kódját (Tartozások, Tervek, Goats Game) is goatsAblak.nyit/zar-ra cserélni.

# Döntések és szabályok
- Supabase-műveletek előtt kérdezni, a pontos SQL-lel együtt; csak kifejezett jóváhagyás után.
- 30 percnél hosszabb szünet után kérdezni: helyi mappa (ő commitol) vagy GitHub main; GitHubra tétel előtt mindig kérdezni.
- Tanár mód: magyarázat + tipp (fájl/sor), kódot csak kifejezett kérésre; kért változtatást kérdés nélkül a helyi mappába írni.
- Helyi fájlok CRLF, repó LF. A VS Code nyitva hagyott fájljai felülírhatják a változtatást.
- CSP: semmi inline stílus vagy szkript; dinamikus szín: szinOsztaly(); gombok: data-katt.
- Minden változásnál emelni a sw.js CACHE_NEV-et; új fájl az ALAP listába.
- Minden új szöveg hu/en/de-ben; névragozás: getNakNek / getTolTol.
- Ablakok („C terv”): telefonon teljes képernyő (× · cím · fő gomb), gépen középső kártya; igen/nem kérdés → kis középső ablak; választás lenyíló sorral (.ablak-lenyilo), NEM chipekkel; „Több” menü alsó lap, Profil menü lenyíló, Játékmód marad.
- Fejlécgomb rejtéséhez 3 osztályos szabály kell (specificitás).
- Magyar elnevezések és kommentek.

# Ismert hibák / nyitott kérdések
- Live Server az injektált inline szkript miatt CSP-hibát ír a konzolba (élesben nincs ilyen). Válasz: ártalmatlan, csak az automatikus újratöltés nem megy; ha zavar, egyszerű szerver újratöltés nélkül (pl. `npx serve .` vagy `python -m http.server`), vagy csak fejlesztéskor a Live Server szkriptjének sha256-hash-e a CSP script-src-be (élesbe nem kell).
- A repó átköltözött (404-not-found-team/Goats-app): a régi remote címet át kell írni.
- Élesben még nincs kipróbálva: Kifizetve, az új ablakok bejelentkezve (a 12-01-es változások csak szkriptek nélküli képernyőképeken és böngészős modulteszten voltak ellenőrizve, Supabase nélkül).
- Az „Egyedi összegek” sok tagnál hosszú lista.
- Látványtervek: claude.ai/artifact/2cXuupaGh7qxopURTWPidM (ablakok), claude.ai/artifact/2bRfoLhEnXtBegdnnhVtj8 (Tartozások).
