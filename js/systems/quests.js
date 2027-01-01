/* =========================================================
   BINTANG FAJAR — akses tahap quest berbasis data
   Definisi tahap ada di BF.QUESTS; modul ini hanya membaca,
   membatasi, dan mengubah indeks tahap pada state.quests.
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var U = BF.Util;

  function def(id) {
    return BF.QUESTS && BF.QUESTS[id];
  }

  function maxStage(id) {
    var q = def(id);
    return q && q.stages && q.stages.length ? q.stages.length - 1 : 0;
  }

  function getStage(state, id) {
    if (!def(id)) return 0;
    var v = state && state.quests ? state.quests[id] : 0;
    v = U.isFiniteNum(v) ? Math.floor(v) : 0;
    return U.clamp(v, 0, maxStage(id));
  }

  function setStage(state, id, stage) {
    if (!state || !def(id)) return false;
    if (!U.isObject(state.quests)) state.quests = {};
    state.quests[id] = U.clamp(Math.floor(Number(stage) || 0), 0, maxStage(id));
    return state.quests[id];
  }

  BF.Quests = {
    getStage: getStage,
    setStage: setStage,
    maxStage: maxStage
  };
})();
