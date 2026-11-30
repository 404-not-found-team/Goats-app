function nyisdModal() {
    if (window.goatsKapcsolok && !window.goatsKapcsolok.funkcioEngedelyezett('funkcio_tartozas_felvetel')) {
        goatsAblak.toast(window.goatsKapcsolok.TILTVA_SZOVEG, 'info');
        return;
    }
    // bezáráskor ide tér vissza a fókusz (a fejléc teljes vagy rövid "+" gombja, amelyik látszik)
    ujTartozasNyito = document.activeElement;
    document.getElementById('uj-tartozas-modal').hidden = false;
    document.getElementById('mennyiertInput')?.focus();
}

let ujTartozasNyito = null;

function zardModal() {
    lenyilokZarasa();
    document.getElementById('uj-tartozas-modal').hidden = true;
    if (ujTartozasNyito?.isConnected) ujTartozasNyito.focus();
    ujTartozasNyito = null;
}

// Bezárás a háttérre kattintva (gépen) és Esc-re
function AblakBekotese() {
    const ablak = document.getElementById('uj-tartozas-modal');
    if (!ablak) return;
    ablak.addEventListener('click', (e) => { if (e.target === ablak) zardUjTartozasModal(); });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || ablak.hidden || e.defaultPrevented) return;
        e.preventDefault();
        // ha egy lenyíló lista nyitva van, az Esc előbb azt csukja be
        const nyitottGomb = ablak.querySelector('.ablak-lenyilo-gomb[aria-expanded="true"]');
        if (nyitottGomb) {
            lenyilokZarasa();
            nyitottGomb.focus();
            return;
        }
        zardUjTartozasModal();
    });
}