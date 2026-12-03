// HTML-escape: felhasználói szöveg (név, cím, csoportnév...) biztonságos beillesztése HTML-sablonba.
// Ahol lehet, inkább textContent; ahol sablon-string kell (innerHTML), ott minden külső adat ezen menjen át.
export function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
