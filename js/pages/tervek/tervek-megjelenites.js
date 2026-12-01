// A tervek listája: egy csoportban (mint az ablakok sorai), soronként pipa, szöveg + ki vette fel,
// jobbra törlés. A kész tervek áthúzva, halványan a lista aljára kerülnek.

const PIPA = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L19 7"></path></svg>';
const KUKA = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"></path><path d="M10 11v6M14 11v6"></path><path d="M6 7l1 13h10l1-13"></path><path d="M9 7V4h6v3"></path></svg>';

function tagNevId(userId) {
    const tag = window.goatsAuth?.getState()?.members?.find(m => m.user_id === userId);
    return tag ? tag.display_name : tr('deleted_member', 'Törölt tag');
}

function tervSor(terv, muveletek) {
    const sor = document.createElement('div');
    sor.className = 'terv-item';
    sor.setAttribute('role', 'listitem');
    sor.classList.toggle('completed', !!terv.completed);

    // pipa: a jelölőnégyzet maga láthatatlan, a kerek pipa-jel látszik (mint az ablakok választó-sorain)
    const pipaHely = document.createElement('label');
    pipaHely.className = 'terv-pipa';
    const pipa = document.createElement('input');
    pipa.type = 'checkbox';
    pipa.checked = !!terv.completed;
    pipa.setAttribute('aria-label', `${tr('plan_done', 'Kész')}: ${terv.text}`);
    const jel = document.createElement('span');
    jel.className = 'ablak-pipa';
    jel.innerHTML = PIPA;
    pipaHely.append(pipa, jel);
    pipa.addEventListener('change', async () => {
        if (!await muveletek.pipalaskor(terv.id, pipa.checked)) pipa.checked = !pipa.checked;
    });

    const szoveg = document.createElement('div');
    szoveg.className = 'terv-szoveg-sor';
    const cim = document.createElement('span');
    cim.className = 'terv-szoveg';
    cim.textContent = terv.text;
    szoveg.appendChild(cim);
    if (terv.felvette_id) {
        const meta = document.createElement('span');
        meta.className = 'meta-szoveg';
        const mikor = terv.created_at ? ' · ' + new Date(terv.created_at).toLocaleDateString(goatsNyelv.locale()) : '';
        meta.textContent = tr('added_by', 'Felvette: {who}', { who: tagNevId(terv.felvette_id) }) + mikor;
        szoveg.appendChild(meta);
    }

    const torles = document.createElement('button');
    torles.type = 'button';
    torles.className = 'terv-torles';
    torles.setAttribute('aria-label', `${tr('delete_plan', 'Terv törlése')}: ${terv.text}`);
    torles.title = tr('delete', 'Törlés');
    torles.innerHTML = KUKA;
    torles.addEventListener('click', () => muveletek.torleskor(terv.id));

    sor.append(pipaHely, szoveg, torles);
    return sor;
}

export function listaKirajzolasa(tervek, muveletek) {
    const lista = document.querySelector('.tervek');
    // előbb a nyitott tervek (a legújabb felül), alul a készek
    const nyitott = tervek.filter(t => !t.completed).reverse();
    const kesz = tervek.filter(t => t.completed);
    lista.replaceChildren(...[...nyitott, ...kesz].map(t => tervSor(t, muveletek)));
    lista.hidden = tervek.length === 0;
    const ures = document.querySelector('.tervek-ures');
    if (ures) ures.hidden = tervek.length > 0;
}
