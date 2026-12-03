// Meghívó link: alltimegreats.me/?meghivo=KÓD (a KÓD a csoport mostani csatlakozási kódja).
// A kód a linkből a localStorage-ba kerül (a gyors-atiranyitas.js már a legelején elmenti), és belépés után
// a belepes-modal.js ajánlja fel a csatlakozást. A csoport nevét belépés nélkül a meghivo_csoportnev RPC adja
// (csak a nevet, semmi mást). Ha egy admin új kódot generál, a régi link érvénytelen lesz.
import { client } from '../supabase-client.js';
import { ut } from './utvonal.js';

const KULCS = 'goats_meghivo';
const ERVENYES_MS = 24 * 60 * 60 * 1000; // egy napig emlékszünk rá (pl. ha belépés közben bezárja)
const KOD_MINTA = /^[A-Za-z0-9-]{1,32}$/;

// Ha a cím ?meghivo=KÓD, elmentjük, és a címből kivesszük (ne maradjon a böngésző előzményeiben / megosztáskor)
export function meghivoLinkbol() {
    const parameterek = new URLSearchParams(location.search);
    const kod = parameterek.get('meghivo');
    if (!kod) return;
    if (KOD_MINTA.test(kod)) {
        try { localStorage.setItem(KULCS, JSON.stringify({ kod, ido: Date.now() })); } catch { /* nem kritikus */ }
    }
    parameterek.delete('meghivo');
    const tobbi = parameterek.toString();
    history.replaceState(null, '', location.pathname + (tobbi ? `?${tobbi}` : '') + location.hash);
}

export function taroltMeghivo() {
    try {
        const m = JSON.parse(localStorage.getItem(KULCS) || 'null');
        if (!m?.kod || !KOD_MINTA.test(m.kod) || Date.now() - (m.ido || 0) > ERVENYES_MS) {
            localStorage.removeItem(KULCS);
            return null;
        }
        return m;
    } catch {
        return null;
    }
}

export function meghivoTorles() {
    try { localStorage.removeItem(KULCS); } catch { /* nem kritikus */ }
}

// A csoport neve a kódból; null, ha nincs ilyen kód (lejárt / új kódot generáltak). Hálózati hibánál kivételt dob.
export async function csoportnevKodbol(kod) {
    const { data, error } = await client.rpc('meghivo_csoportnev', { kod });
    if (error) throw new Error(error.message);
    return data || null;
}

export function meghivoLink(kod) {
    const cim = new URL(ut(''));
    cim.searchParams.set('meghivo', kod);
    return cim.href;
}

// Megosztás: telefonon a rendszer megosztó menüje (Messenger, WhatsApp...), máshol vágólapra másolás.
// Visszaad: 'megosztva' | 'masolva' | 'megse' | 'hiba'
export async function meghivoMegosztasa(kod, csoportnev) {
    const url = meghivoLink(kod);
    const szoveg = tr('invite_share_text', 'Gyere a(z) {group} csoportba az All-Time Greatsben:', { group: csoportnev || '' });
    if (navigator.share) {
        try {
            await navigator.share({ title: 'All-Time Greats', text: szoveg, url });
            return 'megosztva';
        } catch (err) {
            if (err?.name === 'AbortError') return 'megse';
            // más hibánál (pl. nem engedélyezett) marad a másolás
        }
    }
    try {
        await navigator.clipboard.writeText(`${szoveg} ${url}`);
        return 'masolva';
    } catch {
        return 'hiba';
    }
}
