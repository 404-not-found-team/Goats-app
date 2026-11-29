// Tartozások: a pár-panel tételei (Kifizetve / Törlés), kölcsönös egyenlítés, előzmények és visszavonás.
// Dinamikusan importálva a tartozasok.js-ből (FELADAT4 teljesítményszabály): csak akkor töltődik be,
// amikor a felhasználó először megnyit egy párt.
// Az adatbázis-hívások a tartozasok-adat.js-ben vannak.
import { reszletekLekerese, tartozasokEgyenlitese, egyenlitesVisszavonasa } from './tartozasok-adat.js';

function sajatId() {
  return window.goatsAuth?.getState()?.user?.id || null;
}

function sajatAdmin() {
  return window.goatsAuth?.getState()?.groupRole === 'admin';
}

function fmt(szam) {
  return window.formatFt ? window.formatFt(szam) : `${szam} Ft`;
}

function nev(id) {
  return window.tagNev ? window.tagNev(id) : tr('deleted_member', 'Törölt tag');
}

// A megadott adós–hitelező pár egyedi tartozás-tételeit és az egyenlítési előzményeket
// tölti be, és a kontener elembe rajzolja. Tételenként: Kifizetve (ha van nyitott része) és Törlés.
export async function toltsReszleteket(kontener, adosId, hitelezoId) {
  // Ha közben másik párt nyitottak meg, a későn érkező válasz ne írja felül az újat
  const jel = `${adosId}|${hitelezoId}|${Date.now()}`;
  kontener.dataset.jel = jel;
  if (!kontener.children.length) kontener.innerHTML = `<p class="empty-msg">${tr('loading', 'Betöltés...')}</p>`;

  const r = await reszletekLekerese(adosId, hitelezoId);
  if (kontener.dataset.jel !== jel) return;
  if (!r) {
    kontener.innerHTML = `<p class="empty-msg">${tr('err_details_load', 'A részletek betöltése nem sikerült.')}</p>`;
    return;
  }

  const tetelek = r.tetelek.filter(t => t.ados_id === adosId && t.hitelezo_id === hitelezoId);
  // Csak az ehhez az irányhoz tartozó előzmények: a kifizetés mindig adós→hitelező irányú,
  // a beszámítás mindkét irányt érinti, így az mindkét panelen látszik
  const elozmenyek = r.elozmenyek.filter(e => e.tipus !== 'kifizetes' || (e.fel_a === adosId && e.fel_b === hitelezoId));

  const lista = document.createElement('div');
  lista.className = 'tartozas-reszlet-lista';

  if (tetelek.length === 0) {
    lista.innerHTML = `<p class="empty-msg">${tr('no_items', 'Nincs megjeleníthető tétel.')}</p>`;
  } else {
    tetelek.forEach(t => {
      const nyitott = Number(t.nyitott_osszeg);
      const eredeti = Number(t.eredeti_osszeg);
      const sor = document.createElement('div');
      sor.className = 'tetel-sor';
      if (nyitott <= 0) sor.classList.add('egyenlitve');

      // A "miert" a közös költség felvételekor kap egy "(3 660 Ft / 2 fő)"-szerű záradékot –
      // itt, a már egyénre bontott összeg mellett ez redundáns, ezért levágjuk.
      const szoveg = document.createElement('span');
      szoveg.className = 'tetel-szoveg';
      const miert = document.createElement('span');
      miert.className = 'tetel-miert';
      miert.textContent = t.miert.replace(/\s*\([^)]*\)\s*$/, '');
      szoveg.appendChild(miert);
      if (t.felvetel_ideje) {
        const datum = document.createElement('span');
        datum.className = 'tetel-datum';
        datum.textContent = new Date(t.felvetel_ideje).toLocaleDateString(goatsNyelv.locale(), { month: 'short', day: 'numeric' });
        szoveg.appendChild(datum);
      }

      // Részben rendezett tételnél az eredeti összeg áthúzva, mellette a még nyitott rész
      const osszeg = document.createElement('span');
      osszeg.className = 'tetel-osszeg';
      if (nyitott > 0 && nyitott < eredeti) {
        const eredetiSpan = document.createElement('s');
        eredetiSpan.className = 'tartozas-reszlet-athuzott';
        eredetiSpan.textContent = fmt(eredeti);
        osszeg.append(eredetiSpan, ' ' + fmt(nyitott));
      } else {
        osszeg.textContent = fmt(eredeti);
      }

      const gombok = document.createElement('span');
      gombok.className = 'tetel-gombok';
      if (nyitott > 0) {
        const fizetve = document.createElement('button');
        fizetve.type = 'button';
        fizetve.className = 'tetel-gomb fizetve';
        fizetve.textContent = tr('mark_paid', 'Kifizetve');
        fizetve.addEventListener('click', async () => {
          fizetve.disabled = true;
          await window.kifizetTartozas?.(t.id);
          fizetve.disabled = false;
        });
        gombok.appendChild(fizetve);
      } else {
        const allapot = document.createElement('span');
        allapot.className = 'tartozas-reszlet-allapot';
        allapot.textContent = tr('settled_short', 'rendezve');
        gombok.appendChild(allapot);
      }
      const torles = document.createElement('button');
      torles.type = 'button';
      torles.className = 'tetel-gomb torles';
      torles.textContent = tr('delete', 'Törlés');
      torles.addEventListener('click', () => window.deleteTartozas?.(t.id));
      gombok.appendChild(torles);

      sor.append(szoveg, osszeg, gombok);
      lista.appendChild(sor);
    });
  }

  kontener.replaceChildren(lista);

  if (elozmenyek.length === 0) return;

  const sajat = sajatId();
  const admin = sajatAdmin();

  // Alapból csukva – csak gombnyomásra épül fel, hogy ne legyen zsúfolt a nézet.
  const elozmenyGomb = document.createElement('button');
  elozmenyGomb.type = 'button';
  elozmenyGomb.className = 'tartozas-egyenlites-elozmenyek-gomb';
  elozmenyGomb.setAttribute('aria-expanded', 'false');
  elozmenyGomb.textContent = `› ${tr('settle_history', 'Egyenlítési előzmények ({n})', { n: elozmenyek.length })}`;

  const elozmenyBlokk = document.createElement('div');
  elozmenyBlokk.className = 'tartozas-egyenlites-elozmenyek';
  elozmenyBlokk.hidden = true;

  elozmenyGomb.addEventListener('click', () => {
    const nyitva = !elozmenyBlokk.hidden;
    elozmenyBlokk.hidden = nyitva;
    elozmenyGomb.setAttribute('aria-expanded', String(!nyitva));
    elozmenyGomb.textContent = `${nyitva ? '›' : '⌄'} ${tr('settle_history', 'Egyenlítési előzmények ({n})', { n: elozmenyek.length })}`;
  });

  elozmenyek.forEach(e => {
    const sor = document.createElement('div');
    sor.className = 'tartozas-egyenlites-elozmeny-sor';
    if (e.visszavonva) sor.classList.add('visszavonva');

    const datum = e.letrehozva ? new Date(e.letrehozva).toLocaleDateString(goatsNyelv.locale()) : '';
    const szoveg = document.createElement('span');
    const adat = { amount: fmt(e.osszeg), date: datum, who: nev(e.letrehozta) };
    if (e.tipus === 'kifizetes') {
      szoveg.textContent = e.visszavonva
        ? tr('settle_entry_paid_reverted', '{amount} kifizetve ({date}, {who}) – visszavonva', adat)
        : tr('settle_entry_paid', '{amount} kifizetve ({date}, {who})', adat);
    } else {
      szoveg.textContent = e.visszavonva
        ? tr('settle_entry_reverted', '{amount} beszámítva ({date}, {who}) – visszavonva', adat)
        : tr('settle_entry', '{amount} beszámítva ({date}, {who})', adat);
    }
    sor.appendChild(szoveg);

    if (!e.visszavonva && (admin || sajat === e.fel_a || sajat === e.fel_b)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tartozas-egyenlites-visszavon-btn';
      btn.textContent = tr('revert', 'Visszavonás');
      btn.addEventListener('click', async () => {
        if (!await goatsAblak.megerosites(tr('confirm_revert_settle', 'Biztosan visszavonod ezt az egyenlítést? Az érintett tartozások nyitott összege visszaáll.'), { gomb: tr('revert', 'Visszavonás'), veszely: true })) return;
        btn.disabled = true;
        const hiba = await egyenlitesVisszavonasa(e.id);
        if (hiba) {
          goatsAblak.toast(hiba.message || tr('err_revert', 'A visszavonás nem sikerült.'), 'hiba');
          btn.disabled = false;
          return;
        }
        window.loadTartozasok?.();
      });
      sor.appendChild(btn);
    }

    elozmenyBlokk.appendChild(sor);
  });

  kontener.appendChild(elozmenyGomb);
  kontener.appendChild(elozmenyBlokk);
}

// ---------- Egyenlítés megerősítő modal ----------

function bizonyosodjModalRol() {
  if (document.getElementById('tartozas-egyenlites-modal')) return;

  document.body.insertAdjacentHTML('beforeend', `
    <div id="tartozas-egyenlites-modal" class="sm-overlay" role="dialog" aria-modal="true" aria-labelledby="tartozas-egyenlites-title" hidden>
      <div class="sm-card tartozas-egyenlites-kartya">
        <div class="sm-header">
          <h3 id="tartozas-egyenlites-title">${tr('settle_debts', 'Tartozások egyenlítése')}</h3>
          <button aria-label="${tr('close', 'Bezárás')}" id="tartozas-egyenlites-close-btn" class="sm-close-btn" type="button">&times;</button>
        </div>
        <div class="sm-body">
          <p id="tartozas-egyenlites-elotte" class="tartozas-egyenlites-sor"></p>
          <p id="tartozas-egyenlites-utana" class="tartozas-egyenlites-sor"></p>
        </div>
        <div class="sm-footer">
          <button id="tartozas-egyenlites-ok-btn" class="sm-btn sm-btn-save sm-btn-lg" type="button">${tr('settle', 'Egyenlítés')}</button>
        </div>
      </div>
    </div>
  `);

  const modal = document.getElementById('tartozas-egyenlites-modal');
  const zar = () => { modal.hidden = true; };
  document.getElementById('tartozas-egyenlites-close-btn').addEventListener('click', zar);
  modal.addEventListener('click', (e) => { if (e.target === modal) zar(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) zar();
  });
}

// a és b: a két érintett fél (nem kell, hogy a megnyitó felhasználó valamelyikük legyen –
// a tartozások ma is mindenki-mindenkiét-kezeli modellt követnek, bárki csoporttag egyenlíthet).
export function nyitEgyenlitesModal({ aId, aNev, bId, bNev, aTartozikBnek, bTartozikAnak, beszamithato }) {
  bizonyosodjModalRol();
  const modal = document.getElementById('tartozas-egyenlites-modal');

  const utanaA = Math.max(aTartozikBnek - beszamithato, 0);
  const utanaB = Math.max(bTartozikAnak - beszamithato, 0);

  document.getElementById('tartozas-egyenlites-elotte').textContent =
    tr('debt_of_change', '{name} tartozása: {from} => {to}.', { name: aNev, from: fmt(aTartozikBnek), to: fmt(utanaA) });
  document.getElementById('tartozas-egyenlites-utana').textContent =
    tr('debt_of_change', '{name} tartozása: {from} => {to}.', { name: bNev, from: fmt(bTartozikAnak), to: fmt(utanaB) });

  const okBtn = document.getElementById('tartozas-egyenlites-ok-btn');
  const ujOkBtn = okBtn.cloneNode(true); // az előző megnyitás kattintás-figyelőjének eltávolítása
  okBtn.replaceWith(ujOkBtn);
  ujOkBtn.addEventListener('click', async () => {
    ujOkBtn.disabled = true;
    const hiba = await tartozasokEgyenlitese(aId, bId);
    ujOkBtn.disabled = false;
    if (hiba) {
      goatsAblak.toast(hiba.message || tr('err_settle', 'Az egyenlítés nem sikerült.'), 'hiba');
      return;
    }
    modal.hidden = true;
    window.loadTartozasok?.();
  });

  modal.hidden = false;
}
