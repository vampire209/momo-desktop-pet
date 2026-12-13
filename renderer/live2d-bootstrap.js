/*
 * tiny compatibility shim: PixiJS 6 publishes a classic global, while the
 * pixi-live2d-display Cubism 4 bundle expects window.PIXI to exist before it
 * evaluates. This file is loaded between pixi.min.js and cubism4.min.js.
 */
(function () {
  'use strict';
  try {
    // eslint-disable-next-line no-undef
    if (typeof PIXI !== 'undefined') window.PIXI = PIXI;
  } catch (_error) {
    // The UMD build will report a useful error if PIXI is truly absent.
  }
})();
