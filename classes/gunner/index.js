'use strict';
// elin-sp 1.6.4

const { profile } = require('../../lib/profile');

const BURST = 91005;
const LASER = 10152340;
const CHEAP = 30046;
const SWIFT = { 30020: 'Swift Blast', 30021: 'Swift Blast', 30050: 'Swift Arcane Barrage' };

module.exports = profile({
    key: 'gunner',
    name: 'Elin Gunner',
    templateId: 11010,
    speedOfBase: false,
    fixedTypes: ['movingSkill'],
    paceTypes: ['movingSkill', 'shootingmovingskill'],
    attackSpeedTypes: ['movingCharge'],
    lockOn: true,
    plainConnect: [134],
    shown: [902, 903, 910],
    peace: [901, 902, 903],
    needs: { 47: 10152342 },
    walkConnect: [7, 18],
    hitBuffs: { 43: 10152331 },
    ownCool: [4],
    opens: { 11201: 235, 420101: 128 },
    asks: { 10: [30], 13: [30], 43: [30, 50], 44: [30], 47: [30] },
    secondStarts: true,
    instant: { 9: 201 },
    early: { 9: { ms: 200, way: [[0, 0], [90, 5], [135, 8], [150, 13], [180, 23], [210, 33], [240, 48], [255, 55], [270, 64], [285, 72], [300, 81], [330, 99], [360, 116], [390, 132], [420, 147]] } },
    charges: { glyphs: [], buffs: {} },
    endBuffs: [10152000],
    staGlyphs: { [CHEAP]: [BURST, -10] },
    staGear: [[BURST, -5], [BURST, 5]],
    glyphSpeeds: [{ group: 2, glyphs: { 30004: 1.25 } }],
    status: core => Object.keys(SWIFT).filter(b => core.abn.has(Number(b))).map(b => SWIFT[b] + ' buff on').concat(
        'Modular Weapon System ' + (core.abn.has(LASER) ? 'out' : 'off') + ', Burst Fire cost: glyph ' + (core.glyphs.get(CHEAP) ? '-10' : 'off') + ', gear ' + (core.gear[0] === undefined ? 'not known until the first shot' : core.gear[0] ? '-5' : core.gear[1] ? '+5' : 'no change')),
});
