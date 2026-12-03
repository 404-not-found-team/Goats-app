// Saját ESLint szabály (XSS ellen): ami innerHTML-be / outerHTML-be / insertAdjacentHTML-be kerül, abban
// minden ${...} beillesztés legyen biztonságos. Megengedett:
//   esc(...)              felhasználói szöveg escape-elve (js/segedek/esc.js)
//   tr(...), ut(...)      saját fordítás / útvonal
//   ...HTML(...)          olyan függvény, ami maga is escape-el (névkonvenció: a neve HTML-re végződik)
//   NAGYBETŰS_KONSTANS    saját, statikus SVG/HTML (KONSTANS[kulcs] és KONSTANS() is)
//   ...Svg paraméter      függvény, ami csak statikus ikont kap (a paraméter neve Svg/svg-re végződik)
//   szám, literál, i + 1, feltételes kifejezés megengedett ágakkal, tömb.map(...).join(...)
// Minden más (pl. jatek.cim, nev) hibának számít: tedd esc()-be, vagy használj textContent-et.
const BIZTONSAGOS_FV = new Set(['esc', 'tr', 'ut', 'encodeURIComponent', 'String', 'Number']);

function biztonsagos(n) {
    if (!n) return true;
    switch (n.type) {
        case 'Literal': return true;
        case 'TemplateLiteral': return n.expressions.every(biztonsagos);
        case 'Identifier': return /^[A-Z][A-Z0-9_]*$/.test(n.name) || /(^svg|Svg)$/.test(n.name);
        // KONSTANS.valami vagy KONSTANS[kulcs]: saját, statikus tartalom (pl. IKONOK[ikon])
        case 'MemberExpression': return n.object.type === 'Identifier' && /^[A-Z][A-Z0-9_]*$/.test(n.object.name);
        case 'BinaryExpression': {
            // számolás (pl. i + 1): csak számliterál és egyszerű ciklusváltozó/számláló
            const szamszeru = (x) => (x.type === 'Literal' && typeof x.value === 'number')
                || (x.type === 'Identifier' && /^(i|j|n|db|szam)$|[iI]ndex$/.test(x.name))
                || (x.type === 'BinaryExpression' && biztonsagos(x));
            return ['+', '-', '*', '/', '%'].includes(n.operator) && szamszeru(n.left) && szamszeru(n.right);
        }
        case 'ConditionalExpression': return biztonsagos(n.consequent) && biztonsagos(n.alternate);
        case 'LogicalExpression': return biztonsagos(n.right) && (n.operator !== '||' && n.operator !== '??' ? true : biztonsagos(n.left));
        case 'CallExpression': {
            const c = n.callee;
            // saját sablonfüggvény: NAGYBETŰS (pl. SABLON()) vagy ...HTML végű (pl. kartyaHTML) – ezek maguk escape-elnek
            // tr(kulcs, alap, { n: ... }): a paraméterek is HTML-be kerülnek, azoknak is biztonságosnak kell lenniük
            if (c.type === 'Identifier' && c.name === 'tr') {
                const p = n.arguments[2];
                return !p || (p.type === 'ObjectExpression' && p.properties.every(pr => pr.type === 'Property' && biztonsagos(pr.value)));
            }
            if (c.type === 'Identifier') return BIZTONSAGOS_FV.has(c.name) || /HTML$/.test(c.name) || /^[A-Z][A-Z0-9_]*$/.test(c.name);
            if (c.type === 'MemberExpression' && !c.computed) {
                const m = c.property.name;
                if (m === 'join') {
                    // tömb.map(cb).join(...): a cb visszatérési értékét is ellenőrizzük
                    const o = c.object;
                    if (o.type === 'CallExpression' && o.callee.type === 'MemberExpression' && o.callee.property.name === 'map') {
                        const cb = o.arguments[0];
                        if (cb && (cb.type === 'ArrowFunctionExpression' || cb.type === 'FunctionExpression')) {
                            return cb.body.type === 'BlockStatement' ? true : biztonsagos(cb.body);
                        }
                    }
                    return o.type === 'Identifier'; // helyben épített tömb (pl. chipek.join(''))
                }
                if (m === 'toFixed' || m === 'toLocaleString') return true;
            }
            return false;
        }
        default: return false;
    }
}

export default {
    meta: { type: 'problem', messages: { nem: 'Lehet, hogy felhasználói adat kerül HTML-be escape nélkül: tedd esc()-be (js/segedek/esc.js), vagy használj textContent-et.' } },
    create(context) {
        const ellenoriz = (kif) => { if (!biztonsagos(kif)) context.report({ node: kif, messageId: 'nem' }); };
        return {
            AssignmentExpression(n) {
                const l = n.left;
                if (l.type === 'MemberExpression' && !l.computed && ['innerHTML', 'outerHTML'].includes(l.property.name)) ellenoriz(n.right);
            },
            CallExpression(n) {
                const c = n.callee;
                if (c.type === 'MemberExpression' && !c.computed && c.property.name === 'insertAdjacentHTML') ellenoriz(n.arguments[1]);
            },
        };
    },
};
