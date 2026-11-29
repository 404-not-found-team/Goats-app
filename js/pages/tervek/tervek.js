import { betolt } from "../../segedek/adat-gyorsitotar.js";
import { tervekLekerese, tervHozzaadasa, tervTorlese, tervAllapotMentese } from './tervek-adat.js';
import { listaKirajzolasa } from './tervek-megjelenites.js';

window.addEventListener('load', async function () {
    document.getElementById('hozzaadTervBtn').addEventListener('click', add);
    ujTervAblakBekotese();
    if (window.goatsAuth) await window.goatsAuth.ready;
    loadTervek(true);
});

// aktualisGroupCode(): lásd js/segedek/csoport-kod.js (közös, minden klasszikus oldalscript használja)

// Oldalbetöltéskor (elsoBetoltes) előbb az utoljára látott lista jelenik meg azonnal, a friss a háttérben
// érkezik (js/segedek/adat-gyorsitotar.js); módosítás utáni újratöltésnél csak a friss
async function loadTervek(elsoBetoltes = false) {
    const lekero = () => tervekLekerese(aktualisGroupCode());
    const megjelenito = (data) => listaKirajzolasa(data, { torleskor: deleteTerv, pipalaskor: pipaMentese });
    await betolt('tervek', lekero, megjelenito, { taroltElobb: elsoBetoltes });
};

// ---------- Új terv ablak (a fejléc "Új terv" / "+" gombjára nyílik) ----------

// Az a gomb, amelyik megnyitotta: bezáráskor oda tér vissza a fókusz (a "+" és a teljes gomb közül a látható)
let ablakNyito = null;

function nyisdUjTervAblak(e) {
    ablakNyito = e?.currentTarget || null;
    document.getElementById('uj-terv-modal').hidden = false;
    document.getElementById('tervInput').focus();
}

function zardUjTervAblak() {
    const ablak = document.getElementById('uj-terv-modal');
    if (ablak.hidden) return;
    ablak.hidden = true;
    ablakNyito?.focus();
}

function ujTervAblakBekotese() {
    const ablak = document.getElementById('uj-terv-modal');
    document.getElementById('uj-terv-gomb').addEventListener('click', nyisdUjTervAblak);
    document.getElementById('uj-terv-gomb-rovid').addEventListener('click', nyisdUjTervAblak);
    document.getElementById('uj-terv-bezar').addEventListener('click', zardUjTervAblak);
    // bezárás a háttérre kattintva és Esc-re; Enter a mezőben = Hozzáad
    ablak.addEventListener('click', (e) => { if (e.target === ablak) zardUjTervAblak(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') zardUjTervAblak(); });
    document.getElementById('tervInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); add(); }
    });
}

async function add() {
    const inputField = document.getElementById('tervInput');
    const szoveg = inputField.value.trim();

    if (szoveg === '') return;
    if (!await tervHozzaadasa(aktualisGroupCode(), szoveg)) return;

    inputField.value = '';
    zardUjTervAblak();
    loadTervek();
}

// Terv törlése Supabase-ből
async function deleteTerv(id) {
    if (!await tervTorlese(id, aktualisGroupCode())) {
        goatsAblak.toast(tr('err_deleting', 'Hiba történt a törlés során!'), 'hiba');
        return;
    }
    loadTervek();
}

async function pipaMentese(id, kesz) {
    if (!await tervAllapotMentese(id, aktualisGroupCode(), kesz)) {
        return false;
    }
    loadTervek();
    return true;
}

