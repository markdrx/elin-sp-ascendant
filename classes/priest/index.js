'use strict';
// elin-sp 1.3.6

const { profile } = require('../../lib/profile');

module.exports = profile({
    key: 'priest',
    name: 'Elin Priest',
    templateId: 11007,
    speedOfBase: true,
    fixedTypes: ['movingSkill'],
    paceTypes: ['movingSkill'],
    attackSpeedTypes: ['movingCharge'],
    rearOnly: { 26: -1, 38: -1 },
    plainConnect: [134],
    lockOn: true,
    shown: [12, 31, 32, 43, 902, 903, 910, 410110, 410210],
    peace: [901, 902, 903],
    charges: { glyphs: [{ group: 28, glyphs: { 28031: 1.25, 28103: 1.4 } }], buffs: {} },
    glyphSpeeds: [{ group: 8, glyphs: { 28044: 1.25, 28077: 1.25 } }],
    status(core) {
        const f = core.book.glyphF[8], c = core.book.chargeF[28] || 0;
        return ['cast speed glyphs: ' + (f === null || f === undefined ? 'not known yet (the glyph list comes at login)' : [f > 1 ? 'Mana Infusion x ' + f : '', c > 0 ? 'Mana Charge +' + Math.round(c * 100) + ' %' : ''].filter(Boolean).join(', ') || 'none on')];
    },
});
