# Projekt röviden
- Goats-app: baráti kör PWA (tartozások, ital-ranglista, tervek, játékok, képek, Hány napja). Statikus HTML + CSS + vanilla JS (ES modulok), Supabase (auth, adatbázis, RPC-k), service worker, i18n hu/en/de. Repó: 404-not-found-team/Goats-app (main); helyi mappa: D:\02_Dev\Goats-app.
- `html/pages/` – oldalak (app = Kezdőlap, tartozasok, ranglista, tervek, jatekszabalyok, goatsgame, hanynapja, kepek, admin, tesztelok)
- `js/pages/<oldal>/` – oldalankénti JS (pl. tartozasok.js, tartozasok-adat.js, tartozasok-egyenlites.js; ranglista-szuro.js, ranglista-kartyak.js, ranglista-urlap.js)
- `js/segedek/` – közös segédek: ablakok.js (goatsAblak: toast, megerosites, begepeloMegerosites, pontBekeres), nyelv.js (tr), html-esemenyek.js (data-katt kötés), funkcio-kapcsolo.js, szin-osztaly.js, modal.js (félkész)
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

# Folyamatban
- A munka.md feladatlistája: Claude-nak ELŐBB írásos tervet kell adnia (hol, mit, mire változtatna), kódot csak utána. Az átnézés elkezdődött, változtatás még nincs.
- Ablakok átköltöztetése az új alapra. Hátra van: Kezdőlap (app.html esemény-ablakok), Hány napja (hanynapja.js), Képek (dialog), beállítások (js/settings, beallitasok-modal.js, ertesites-felajanlas.js), Újdonságok és Feltételek teljes képernyőn, „Több” menü alsó lapként.

# Következő lépések
1. Írásos terv a munka.md-hez: csoportszűrés maradékai – ranglista-szuro.js (alkalmazCsoportSzurot, csoportSzuroModosithato, renderCsoportSzuro, csoport-szuro-allapotElem), admin.js csoportszuro_csak_admin kapcsoló, filter_group_* fordítások, adatbázis-beállítás (Supabase előtt kérdezni!). NEM ide tartozik: hanynapja lathato_csoportnak, jatekszabalyok group_only.
2. Ranglista JS egyszerűsítése a felhasználó szintjéhez, kommentek javítása.
3. modal.js: döntés egy közös nyit/zár segédről (most sehol nincs betöltve, és a Tartozások kódjának hibás másolata).
4. Válasz: Live Server + CSP.
5. A maradék ablakok átköltöztetése, utána Újdonságok bejegyzés.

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
- Live Server az injektált inline szkript miatt CSP-hibát ír a konzolba (élesben nincs ilyen).
- A repó átköltözött (404-not-found-team/Goats-app): a régi remote címet át kell írni.
- Élesben még nincs kipróbálva: Kifizetve, az új ablakok bejelentkezve.
- Az „Egyedi összegek” sok tagnál hosszú lista.
- Látványtervek: claude.ai/artifact/2cXuupaGh7qxopURTWPidM (ablakok), claude.ai/artifact/2bRfoLhEnXtBegdnnhVtj8 (Tartozások).
