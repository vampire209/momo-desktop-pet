# Third-Party Notices & Asset Attribution

This project's original source code (`src/`, `renderer/`, `scripts/`, launchers) is licensed under the **MIT License** (see `LICENSE`). Third-party libraries and character assets are governed by their own licenses and terms below.

---

## 1. Bundled Open-Source Libraries

### PixiJS (`assets/live2d/vendor/pixi.min.js`)
- **Version:** 6.5.10
- **Source:** https://github.com/pixijs/pixijs
- **License:** MIT License (`Copyright (c) 2013-2017 Mathew Groves, Chad Engler`)

### pixi-live2d-display (`assets/live2d/vendor/cubism4.min.js`)
- **Version:** 0.4.0 (Cubism 4 bundle)
- **Source:** https://github.com/guansss/pixi-live2d-display
- **License:** MIT License (`Copyright (c) 2020 guansss`)

### Electron (`package.json` devDependency)
- **Source:** https://github.com/electron/electron
- **License:** MIT License

---

## 2. Project Chibi Sprites (`assets/sprites/momo_*.png`)

- Files: `momo_chibi.png`, `momo_happy.png`, `momo_sleep.png`, `momo_pout.png`
- **Origin:** AI-generated & chroma-key processed specifically for this project ("Momo / 粉毛桃桃").
- **Usage:** Provided for personal & non-commercial desktop pet use within this repository; please verify applicable AI-art / platform terms before commercial redistribution.

---

## 3. Optional Live2D Cubism Components (NOT Covered by MIT)

The following files are **proprietary / separately licensed by Live2D Inc.** and are **excluded from this public Git repository** so downstream users do not accidentally redistribute proprietary Live2D files under MIT. They can be installed locally by running `npm run setup:live2d` **only after reviewing and agreeing to Live2D's official terms**.

### Live2D Cubism Core (`assets/live2d/vendor/live2dcubismcore.min.js`)
- **Copyright:** `© Live2D Inc.`
- **License:** Live2D Proprietary Software License Agreement (NOT MIT)
- **Terms:** https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html
- **SDK Distribution Info:** https://www.live2d.com/en/sdk/license/

### Live2D Official Sample Models (`assets/live2d/Rice/` & `assets/live2d/Mao/`)
- **Rice Glassfield** (used for character "雪乃 Yuki") — `© Live2D Inc.`
- **Niziiro Mao** (used for character "魔法少女 Mao") — `© Live2D Inc.`
- **Official Sample Page & Attribution Requirements:** https://www.live2d.com/en/learn/sample/model-terms/
- **License:** Live2D Free Material License Agreement — https://www.live2d.com/eula/live2d-free-material-license-agreement_en.html
- Redistribution of raw Live2D sample model files is restricted under the Live2D Free Material License Agreement; please download them directly from Live2D's official sample repository for your own local use.
