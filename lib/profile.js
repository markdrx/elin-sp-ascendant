'use strict';
// elin-sp 1.3.6

function profile(p) {
    return Object.freeze(Object.assign({
        predictors: [], speedOfBase: false, fixedTypes: [], attackSpeedTypes: [], paceTypes: [], plainConnect: [], lockOn: false, teleports: {}, shown: [], peace: [], needs: {}, coolAfter: {}, coolShared: [], again: [], locks: {}, left: [], holds: {}, buffChain: false, closed: [], blocks: [], dashes: [], dashAhead: false, dashReach: 0, glyphConnect: {}, charges: null, glyphSpeeds: [], staGlyphs: {}, staGear: [], boosts: [], oneBoost: false, statBuffs: [], endBuffs: [],
        status: () => [],
    }, p, { defaults: Object.assign({}, p.defaults), blockRules: Object.assign({ release: 10, counter: 3, guards: [], guard: 3, proof: false, walk: false, chain: false, early: 0 }, p.blockRules) }));
}

module.exports = { profile };
