'use strict';
// elin-sp 1.6.1

const { profile } = require('../../lib/profile');

const BOOST = { 500100: 'I', 500150: 'II', 503061: 'II' };
const FUSION = { 502020: 'Prime Flame', 502030: 'Arcane Storm', 502040: 'Iceberg', 502050: 'Elemental Fusion' };
const ZERO = 502052;
const BLAZES = [
    [25060, 5020, 1.25, 'Flaming Barrage'],
    [25070, 5008, 1.25, 'Flame Pillar'],
    [25090, 5003, 1.4, 'Lightning Trap'],
    [25100, 5006, 1.25, 'Meteor Strike'],
    [25110, 5013, 1.4, 'Mindblast'],
];
const CHARGING = 25140;
const METEOR = { 25003: 1.17, 25069: 1.25 };
const HASTENED = [[20, 'Flaming Barrage'], [6, 'Meteor Strike'], [13, 'Mindblast'], [30, 'Nova']];

module.exports = profile({
    key: 'sorcerer',
    name: 'Elin Sorcerer',
    templateId: 11005,
    speedOfBase: true,
    fixedTypes: ['movingSkill'],
    paceTypes: ['movingSkill'],
    attackSpeedTypes: ['movingCharge'],
    lockOn: true,
    plainConnect: [134],
    teleports: { 26: { stage: 218, move: 30, back: 16, up: 15 } },
    shown: [902, 903, 910],
    peace: [901, 902, 903],
    needs: { 39: ZERO },
    coolShared: [36],
    coolBy: { 11: 500 },
    rearOnly: { 1: 80 },
    instances: [1, 19],
    left: [360120],
    charges: { glyphs: [], buffs: { [CHARGING]: [1.3, 4] } },
    glyphSpeeds: [
        { group: 20, glyphs: { 25001: 1.3, 25096: 1.4 } },
        { group: 6, glyphs: METEOR },
        { group: 32, glyphs: METEOR },
        { group: 13, glyphs: { 25048: 1.3 } },
        { group: 30, glyphs: { 25092: 1.3 } },
    ],
    boosts: BLAZES.map(b => ({ buff: b[0], cat: b[1], mul: b[2], start: false })),
    status(core) {
        const f = g => core.book.glyphF[g], known = HASTENED.every(h => f(h[0]) !== null), on = o => Object.keys(o).find(b => core.abn.has(Number(b)));
        return ['Mana Boost ' + (BOOST[on(BOOST)] || 'off') + ', Fusion: ' + (FUSION[on(FUSION)] || 'none ready') + (core.abn.has(ZERO) ? ', Implosion ready' : ''),
            'cast speed glyphs: ' + (known ? HASTENED.filter(h => f(h[0]) > 1).map(h => h[1] + ' x ' + f(h[0])).join(', ') || 'none on' : 'not known yet (the glyph list comes at login)')]
            .concat(BLAZES.filter(b => core.abn.has(b[0])).map(b => 'Blazing buff on (' + b[3] + ' x ' + b[2] + ')'), core.abn.has(CHARGING) ? ['Blazing buff on (Arcane Pulse charges faster)'] : []);
    },
});
