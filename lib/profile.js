'use strict';
// elin-sp 1.1.0

function profile(p) {
    return Object.freeze(Object.assign({
        predictors: [], speedOfBase: false, fixedTypes: [], attackSpeedTypes: [], paceTypes: [], plainConnect: [], lockOn: false, teleports: {}, shown: [], peace: [], holds: {}, buffChain: false, blocks: [], dashes: [], charges: null, glyphSpeeds: [], staGlyphs: {}, staGear: [], boosts: [], oneBoost: false, statBuffs: [], endBuffs: [],
        status: () => [],
    }, p, { defaults: Object.assign({}, p.defaults), blockRules: Object.assign({ release: 10, counter: 3, guards: [], guard: 3, proof: false, walk: false }, p.blockRules) }));
}

module.exports = { profile };
