/*
 * Mini-games: rock-paper-scissors, strawberry catch and bubble popping.
 * Canvas art is drawn procedurally with no external assets.
 */
(function () {
  'use strict';

  const THEMES = window.ChibiThemes;
  const Games = window.PetGames;

  class Minigames {
    constructor(root, options) {
      this.root = root;
      this.opts = options || {};
      this.sound = this.opts.sound || null;
      this.getState = this.opts.getState || (() => ({ highScore: 0, character: 'yuki' }));
      this.onExpression = this.opts.onExpression || (() => {});
      this.onAffection = this.opts.onAffection || (() => {});
      this.onHighScore = this.opts.onHighScore || (() => {});
      this.onClose = this.opts.onClose || (() => {});
      this.onSpeak = this.opts.onSpeak || (() => {});
      this.onEffect = this.opts.onEffect || (() => {});
      this.character = (this.getState() || {}).character || 'yuki';
      this.highScore = Number((this.getState() || {}).highScore) || 0;
      this.activeTab = 'rps';
      this.rpsBusy = false;
      this.streak = 0;
      this.catchGame = null;
      this.bubbleGame = null;
      this.render();
      this.bind();
    }

    characterLabel() {
      return this.character === 'yuki' ? '雪乃' : this.character === 'mao' ? 'Mao' : '桃桃';
    }

    render() {
      const petName = this.characterLabel();
      this.root.innerHTML = `
        <div class="mg-head">
          <div class="mg-title"><span class="mg-title-icon">✨</span><span>和${petName}玩一会儿</span></div>
          <button class="mg-close interactive" type="button" aria-label="关闭小游戏">×</button>
        </div>
        <div class="mg-tabs">
          <button class="mg-tab interactive is-active" data-mg-tab="rps" type="button">和她猜拳</button>
          <button class="mg-tab interactive" data-mg-tab="catch" type="button">接草莓雨</button>
          <button class="mg-tab interactive" data-mg-tab="bubble" type="button">戳泡泡</button>
        </div>
        <div class="mg-panels">
          <section class="mg-panel" data-mg-panel="rps">
            <div class="rps-stage">
              <div class="rps-side"><span class="rps-label">你</span><div class="rps-hand interactive" id="rps-player-hand">✊</div></div>
              <div class="rps-vs">VS</div>
              <div class="rps-side"><span class="rps-label">${petName}</span><div class="rps-hand rps-pet-hand interactive" id="rps-pet-hand">✊</div></div>
            </div>
            <p class="mg-result" id="rps-result">石头剪刀布，输的人要接受一个抱抱！</p>
            <div class="mg-stats"><span>连胜 <b id="rps-streak">0</b></span><span>出战 <b id="rps-rounds">0</b></span></div>
            <div class="rps-buttons">
              <button class="mg-pill interactive" type="button" data-rps="rock">✊ 石头</button>
              <button class="mg-pill interactive" type="button" data-rps="scissors">✌️ 剪刀</button>
              <button class="mg-pill interactive" type="button" data-rps="paper">🖐️ 布</button>
            </div>
          </section>

          <section class="mg-panel" data-mg-panel="catch" hidden>
            <div class="mg-scorebar">
              <span>🍓 <b id="catch-score">0</b></span>
              <span>连击 <b id="catch-combo">0</b></span>
              <span>最高 <b id="catch-best">${this.highScore}</b></span>
            </div>
            <div class="catch-stage">
              <canvas id="catch-canvas" width="260" height="200" aria-label="接草莓雨游戏画面"></canvas>
              <div class="catch-overlay" id="catch-overlay">
                <strong id="catch-overlay-title">草莓雨来啦</strong>
                <span id="catch-overlay-text">移动鼠标，接住草莓和星星，躲开闹钟！</span>
              </div>
            </div>
            <div class="mg-progress"><i id="catch-timebar"></i></div>
            <div class="mg-bottom-row">
              <span class="mg-hint">⏱ 15 秒 · 鼠标移动小可爱</span>
              <button class="mg-pill mg-start interactive" id="catch-start" type="button">开始接草莓</button>
            </div>
          </section>

          <section class="mg-panel" data-mg-panel="bubble" hidden>
            <div class="mg-scorebar">
              <span>🫧 已戳破 <b id="bubble-score">0</b></span>
              <span>治愈值 <b id="bubble-relax">100%</b></span>
            </div>
            <div class="bubble-stage">
              <canvas id="bubble-canvas" width="260" height="200" aria-label="戳泡泡解压游戏画面"></canvas>
              <div class="bubble-tip" id="bubble-tip">点击泡泡，听 pentatonic 小音符</div>
            </div>
            <div class="mg-bottom-row">
              <span class="mg-hint">♫ 越戳越放松，没有失败</span>
              <button class="mg-pill mg-start interactive" id="bubble-start" type="button">开始戳泡泡</button>
            </div>
          </section>
        </div>`;
      this.playerHand = this.root.querySelector('#rps-player-hand');
      this.petHand = this.root.querySelector('#rps-pet-hand');
      this.rpsResult = this.root.querySelector('#rps-result');
      this.rpsStreak = this.root.querySelector('#rps-streak');
      this.rpsRounds = this.root.querySelector('#rps-rounds');
      this.catchScoreEl = this.root.querySelector('#catch-score');
      this.catchComboEl = this.root.querySelector('#catch-combo');
      this.catchBestEl = this.root.querySelector('#catch-best');
      this.catchCanvas = this.root.querySelector('#catch-canvas');
      this.catchOverlay = this.root.querySelector('#catch-overlay');
      this.catchOverlayTitle = this.root.querySelector('#catch-overlay-title');
      this.catchOverlayText = this.root.querySelector('#catch-overlay-text');
      this.catchTimebar = this.root.querySelector('#catch-timebar');
      this.catchStartBtn = this.root.querySelector('#catch-start');
      this.bubbleCanvas = this.root.querySelector('#bubble-canvas');
      this.bubbleScoreEl = this.root.querySelector('#bubble-score');
      this.bubbleRelaxEl = this.root.querySelector('#bubble-relax');
      this.bubbleStartBtn = this.root.querySelector('#bubble-start');
      this.bubbleTip = this.root.querySelector('#bubble-tip');
      this.rpsRoundsCount = 0;
    }

    bind() {
      this.root.querySelector('.mg-close').addEventListener('click', () => {
        if (this.sound) this.sound.click();
        this.close();
      });
      this.root.querySelectorAll('[data-mg-tab]').forEach((button) => {
        button.addEventListener('click', () => {
          if (this.sound) this.sound.click();
          this.switchTab(button.dataset.mgTab);
        });
      });
      this.root.querySelectorAll('[data-rps]').forEach((button) => {
        button.addEventListener('click', () => this.playRps(button.dataset.rps));
      });
      this.catchStartBtn.addEventListener('click', () => this.startCatch());
      this.bubbleStartBtn.addEventListener('click', () => this.startBubbles());
      this.catchCanvas.addEventListener('pointermove', (event) => this.moveCatchPlayer(event));
      this.catchCanvas.addEventListener('pointerdown', (event) => this.moveCatchPlayer(event));
      this.catchCanvas.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') event.preventDefault();
      });
      this.bubbleCanvas.addEventListener('pointerdown', (event) => this.popBubbleAt(event));
      this.bubbleCanvas.addEventListener('pointermove', (event) => this.hoverBubble(event));
      window.addEventListener('resize', () => this.resizeCanvases());
      this.resizeCanvases();
    }

    resizeCanvases() {
      [this.catchCanvas, this.bubbleCanvas].forEach((canvas) => {
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const width = Math.max(260, Math.round(rect.width || 260));
        const height = Math.max(200, Math.round(rect.height || 200));
        if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
          const ctx = canvas.getContext('2d');
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          this.canvasWidth = width;
          this.canvasHeight = height;
        }
      });
    }

    setCharacter(character) {
      if (!['yuki', 'momo', 'mao'].includes(character)) return;
      this.character = character;
      const label = this.characterLabel();
      const title = this.root.querySelector('.mg-title span:last-child');
      if (title) title.textContent = `和${label}玩一会儿`;
      const petLabel = this.root.querySelector('.rps-side:last-child .rps-label');
      if (petLabel) petLabel.textContent = label;
    }

    open(tab) {
      this.root.hidden = false;
      this.root.classList.remove('is-closing');
      this.switchTab(tab || this.activeTab || 'rps');
    }

    close() {
      this.stopCatch();
      this.stopBubbles();
      this.root.hidden = true;
      this.onClose();
    }

    switchTab(tab) {
      if (!['rps', 'catch', 'bubble'].includes(tab)) tab = 'rps';
      if (tab !== 'catch') this.stopCatch();
      if (tab !== 'bubble') this.stopBubbles();
      this.activeTab = tab;
      this.root.querySelectorAll('[data-mg-tab]').forEach((button) => {
        button.classList.toggle('is-active', button.dataset.mgTab === tab);
      });
      this.root.querySelectorAll('[data-mg-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.mgPanel !== tab;
      });
      if (tab === 'catch') {
        requestAnimationFrame(() => {
          this.resizeCanvases();
          this.drawCatchIdle();
        });
      } else if (tab === 'bubble') {
        requestAnimationFrame(() => {
          this.resizeCanvases();
          this.drawBubbleIdle();
        });
      }
    }

    // -----------------------------------------------------------------------
    // 1. Rock-paper-scissors
    // -----------------------------------------------------------------------

    playRps(playerChoice) {
      if (this.rpsBusy) return;
      this.rpsBusy = true;
      const petChoice = Games.pickRpsPetChoice();
      this.rpsRoundsCount += 1;
      this.rpsRounds.textContent = String(this.rpsRoundsCount);
      if (this.sound) this.sound.click();
      this.playerHand.textContent = '✊';
      this.petHand.textContent = '✊';
      const shake = this.root.querySelectorAll('.rps-hand');
      shake.forEach((hand) => hand.classList.add('is-shaking'));
      this.rpsResult.textContent = '石头…剪刀…布！';
      this.root.querySelectorAll('[data-rps]').forEach((button) => { button.disabled = true; });

      window.setTimeout(() => {
        shake.forEach((hand) => hand.classList.remove('is-shaking'));
        this.playerHand.textContent = Games.RPS_EMOJI[playerChoice];
        this.petHand.textContent = Games.RPS_EMOJI[petChoice];
        const result = Games.rpsWinner(playerChoice, petChoice);
        const response = Games.rpsResponse(result);
        if (result === 'win') {
          this.streak += 1;
          if (this.sound) this.sound.win();
          this.onEffect({ type: 'hearts', count: 6 });
          this.onEffect({ type: 'sparkle', count: 8 });
          this.root.classList.add('mg-celebrate');
          window.setTimeout(() => this.root.classList.remove('mg-celebrate'), 700);
        } else if (result === 'lose') {
          this.streak = 0;
          if (this.sound) this.sound.lose();
        } else {
          if (this.sound) this.sound.chime(2);
        }
        this.rpsStreak.textContent = String(this.streak);
        const hitStreakBonus = result === 'win' && this.streak > 0 && this.streak % 3 === 0;
        const streakBonus = hitStreakBonus ? 2 : 0;
        const petName = this.characterLabel();
        const responseText = response.text.replace(/桃桃/g, petName);
        this.rpsResult.textContent = `你出${Games.RPS_LABELS[playerChoice]}，${petName}出${Games.RPS_LABELS[petChoice]} · ${result === 'win' ? '你赢啦！' : result === 'lose' ? `${petName}赢了～` : '平局！'} ${responseText}`;
        this.onExpression(response.expression, 1800);
        this.onAffection(response.reward + streakBonus, result === 'win' ? 3 : 1);
        if (hitStreakBonus) {
          this.rpsResult.textContent += ' 三连胜奖励抱抱+2！';
        }
        this.rpsBusy = false;
        this.root.querySelectorAll('[data-rps]').forEach((button) => { button.disabled = false; });
      }, 450);
    }

    // -----------------------------------------------------------------------
    // 2. Catch the strawberry rain
    // -----------------------------------------------------------------------

    setupCatchCanvas() {
      this.resizeCanvases();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.catchCtx = this.catchCanvas.getContext('2d');
      this.catchCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.catchW = this.catchCanvas.width / dpr;
      this.catchH = this.catchCanvas.height / dpr;
    }

    startCatch() {
      this.setupCatchCanvas();
      this.stopCatch();
      this.catchGame = {
        running: true,
        score: 0,
        combo: 0,
        elapsed: 0,
        timeLeft: 15,
        items: [],
        particles: [],
        playerX: this.catchW / 2,
        lastTime: performance.now(),
        spawnClock: 0,
        flash: 0,
        caught: 0
      };
      this.catchOverlay.classList.remove('is-visible');
      this.catchStartBtn.textContent = '重新开始';
      this.catchScoreEl.textContent = '0';
      this.catchComboEl.textContent = '0';
      this.catchBestEl.textContent = String(this.highScore);
      if (this.sound) this.sound.chime(1);
      this.onExpression('happy', 1200);
      this.catchGame.raf = requestAnimationFrame((time) => this.catchFrame(time));
    }

    stopCatch() {
      if (this.catchGame && this.catchGame.raf) cancelAnimationFrame(this.catchGame.raf);
      if (this.catchGame) this.catchGame.running = false;
      this.catchGame = null;
    }

    moveCatchPlayer(event) {
      if (!this.catchGame || !this.catchGame.running) return;
      const rect = this.catchCanvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / Math.max(1, rect.width) * this.catchW;
      this.catchGame.playerX = Math.max(28, Math.min(this.catchW - 28, x));
    }

    catchFrame(time) {
      const game = this.catchGame;
      if (!game || !game.running) return;
      const dt = Math.min(0.05, (time - game.lastTime) / 1000);
      game.lastTime = time;
      game.elapsed += dt;
      game.timeLeft = Math.max(0, 15 - game.elapsed);
      game.spawnClock -= dt;

      if (game.spawnClock <= 0 && game.timeLeft > 0) {
        game.spawnClock = Math.max(0.26, 0.7 - game.elapsed * 0.027);
        this.spawnCatchItem(game);
      }

      const gravity = 78 + game.elapsed * 8.5;
      for (let i = game.items.length - 1; i >= 0; i--) {
        const item = game.items[i];
        item.vy += gravity * dt * 0.09;
        item.y += item.vy * dt;
        item.x += Math.sin(game.elapsed * 1.8 + item.phase) * 10 * dt;
        if (item.y > this.catchH + 30) {
          game.items.splice(i, 1);
          if (item.kind === 'strawberry') game.combo = 0;
          continue;
        }
        const dx = item.x - game.playerX;
        const dy = item.y - (this.catchH - 42);
        if (Math.hypot(dx, dy) < 27 + item.r) {
          this.collectCatchItem(game, item);
          game.items.splice(i, 1);
        }
      }

      for (let i = game.particles.length - 1; i >= 0; i--) {
        const p = game.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 90 * dt;
        p.life -= dt;
        if (p.life <= 0) game.particles.splice(i, 1);
      }
      game.flash = Math.max(0, game.flash - dt * 2.8);

      this.catchTimebar.style.width = `${(game.timeLeft / 15) * 100}%`;
      this.drawCatch(game);

      if (game.timeLeft <= 0) {
        this.finishCatch(game);
        return;
      }
      game.raf = requestAnimationFrame((nextTime) => this.catchFrame(nextTime));
    }

    spawnCatchItem(game) {
      const roll = Math.random();
      let kind = 'strawberry';
      if (roll > 0.82) kind = 'clock';
      else if (roll > 0.66) kind = 'star';
      const r = kind === 'clock' ? 13 : kind === 'star' ? 11 : 12;
      game.items.push({
        kind,
        x: 20 + Math.random() * (this.catchW - 40),
        y: -24 - Math.random() * 30,
        r,
        vy: 42 + Math.random() * 30,
        phase: Math.random() * 6.28
      });
    }

    collectCatchItem(game, item) {
      const result = Games.catchItem(item.kind, game.combo);
      game.score = Math.max(0, game.score + result.points);
      game.combo = result.combo;
      if (item.kind === 'strawberry' || item.kind === 'star') game.caught += 1;
      if (item.kind === 'clock') {
        game.flash = 1;
        if (this.sound) this.sound.clock();
        this.onExpression('surprised', 700);
      } else {
        if (this.sound) {
          if (item.kind === 'star') this.sound.chime(6);
          else this.sound.bubble(Math.min(8, game.combo));
        }
        if (game.combo > 0 && game.combo % 5 === 0) {
          this.onExpression('starry', 900);
          if (this.sound) this.sound.sparkle();
        }
      }
      const particleCount = item.kind === 'clock' ? 7 : 8;
      for (let i = 0; i < particleCount; i++) {
        game.particles.push({
          x: item.x,
          y: item.y,
          vx: (Math.random() - 0.5) * 130,
          vy: -Math.random() * 90,
          life: 0.5 + Math.random() * 0.4,
          color: item.kind === 'clock' ? '#8e8fa8' : item.kind === 'star' ? '#ffd56a' : '#ff739b',
          size: 1.5 + Math.random() * 2.5
        });
      }
      this.catchScoreEl.textContent = String(game.score);
      this.catchComboEl.textContent = String(game.combo);
    }

    finishCatch(game) {
      game.running = false;
      if (game.raf) cancelAnimationFrame(game.raf);
      this.drawCatch(game);
      const isNewRecord = game.score > this.highScore;
      if (isNewRecord) {
        this.highScore = game.score;
        this.onHighScore(game.score);
        this.catchBestEl.textContent = String(this.highScore);
      }
      const result = Games.catchResultCopy(game.score, this.highScore, isNewRecord);
      this.catchOverlayTitle.textContent = result.title;
      this.catchOverlayText.textContent = `${result.text}  得分 ${game.score} · 接住 ${game.caught} 个甜点`;
      this.catchOverlay.classList.add('is-visible');
      this.catchStartBtn.textContent = '再玩一次';
      this.onExpression(isNewRecord || game.score >= 120 ? 'starry' : 'happy', 2400);
      this.onEffect({ type: 'hearts', count: 7 });
      this.onEffect({ type: 'sparkle', count: 10 });
      if (isNewRecord) this.onEffect({ type: 'confetti', count: 16 });
      this.onAffection(Math.max(1, Math.floor(game.score / 55)), 3);
      if (this.sound) this.sound.fanfare();
      this.catchGame = null;
    }

    drawCatchIdle() {
      if (!this.catchCanvas) return;
      this.setupCatchCanvas();
      const ctx = this.catchCtx;
      const w = this.catchW;
      const h = this.catchH;
      ctx.clearRect(0, 0, w, h);
      this.drawCatchBackground(ctx, w, h, 0);
      this.drawMiniChibi(ctx, w / 2, h - 32, 1.04);
      ctx.fillStyle = 'rgba(74, 49, 72, .6)';
      ctx.font = '600 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('准备接住甜甜的草莓雨～', w / 2, h / 2 - 12);
    }

    drawCatchBackground(ctx, w, h, flash) {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#fff2f8');
      sky.addColorStop(0.52, '#ffe5f1');
      sky.addColorStop(1, '#f8d8ea');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.fillStyle = '#ffffff';
      const clouds = [
        [32, 38, 22], [205, 28, 17], [128, 61, 11], [233, 77, 10]
      ];
      clouds.forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.arc(x + r * 0.9, y + 3, r * 0.68, 0, Math.PI * 2);
        ctx.arc(x - r * 0.8, y + 4, r * 0.58, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 16; i++) {
        const sx = (i * 73 + 21) % w;
        const sy = (i * 47 + 18) % h;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (flash > 0) {
        ctx.fillStyle = `rgba(255, 120, 150, ${flash * 0.18})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    drawCatch(game) {
      const ctx = this.catchCtx;
      const w = this.catchW;
      const h = this.catchH;
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      this.drawCatchBackground(ctx, w, h, game.flash);

      // soft ground for the little avatar
      const ground = ctx.createLinearGradient(0, h - 42, 0, h);
      ground.addColorStop(0, 'rgba(255, 255, 255, 0)');
      ground.addColorStop(1, 'rgba(255, 255, 255, .65)');
      ctx.fillStyle = ground;
      ctx.fillRect(0, h - 54, w, 54);

      game.items.forEach((item) => {
        ctx.save();
        ctx.translate(item.x, item.y);
        if (item.kind === 'strawberry') this.drawStrawberry(ctx, item.r);
        else if (item.kind === 'star') this.drawStarCandy(ctx, item.r);
        else this.drawAlarmClock(ctx, item.r);
        ctx.restore();
      });

      this.drawMiniChibi(ctx, game.playerX, h - 31, 1);
      game.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life * 1.6);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      if (game.combo >= 3) {
        ctx.fillStyle = 'rgba(255, 255, 255, .82)';
        ctx.beginPath();
        ctx.roundRect(w / 2 - 39, 9, 78, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#cb547f';
        ctx.font = '700 11px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`COMBO ×${game.combo}`, w / 2, 24);
      }
    }

    drawStrawberry(ctx, r) {
      const scale = r / 12;
      ctx.scale(scale, scale);
      const grad = ctx.createLinearGradient(-9, -8, 8, 13);
      grad.addColorStop(0, '#ff8eaa');
      grad.addColorStop(0.5, '#f54874');
      grad.addColorStop(1, '#c31e50');
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(-12, 4, -13, -8, -5, -9);
      ctx.bezierCurveTo(-2, -10, 0, -7, 0, -5);
      ctx.bezierCurveTo(0, -7, 2, -10, 5, -9);
      ctx.bezierCurveTo(13, -8, 12, 4, 0, 12);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#8c2443';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#67ad72';
      for (let i = 0; i < 5; i++) {
        const angle = -Math.PI / 2 + (i - 2) * 0.38;
        ctx.beginPath();
        ctx.ellipse(Math.cos(angle) * 5, -9 + Math.sin(angle) * 2, 3.8, 1.7, angle, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f8e7a1';
      [[-5, 0], [4, -2], [-1, 5], [6, 5], [-6, 7]].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.ellipse(x, y, 0.9, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath();
      ctx.ellipse(-5, -3, 2.2, 3.8, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    drawStarCandy(ctx, r) {
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, '#fff7c9');
      grad.addColorStop(0.5, '#ffd35e');
      grad.addColorStop(1, '#f6a728');
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? r : r * 0.45;
        const angle = -Math.PI / 2 + i * Math.PI / 5;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#bd8423';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.2, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    drawAlarmClock(ctx, r) {
      const scale = r / 13;
      ctx.scale(scale, scale);
      ctx.fillStyle = '#f6b7c8';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a526d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff9f5';
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a526d';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = '#5b394b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -5);
      ctx.moveTo(0, 0);
      ctx.lineTo(4, 2);
      ctx.stroke();
      ctx.fillStyle = '#c55278';
      ctx.beginPath();
      ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6b7c8';
      ctx.strokeStyle = '#7a526d';
      ctx.beginPath();
      ctx.arc(-8, -10, 3.3, 0, Math.PI * 2);
      ctx.arc(8, -10, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#7a526d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-9, 11);
      ctx.lineTo(-12, 15);
      ctx.moveTo(9, 11);
      ctx.lineTo(12, 15);
      ctx.stroke();
    }

    drawMiniChibi(ctx, x, y, alpha) {
      const theme = THEMES[this.character] || THEMES.momo;
      const label = this.character === 'yuki' ? 'yuki' : this.character === 'mao' ? 'mao' : 'momo';
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(70, 35, 62, .16)';
      ctx.beginPath();
      ctx.ellipse(0, 21, 18, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // legs
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, 12);
      ctx.lineTo(-6, 19);
      ctx.moveTo(5, 12);
      ctx.lineTo(6, 19);
      ctx.stroke();

      // little outfit
      ctx.fillStyle = theme.outfit;
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-9, 1);
      ctx.quadraticCurveTo(-12, 10, -7, 14);
      ctx.lineTo(7, 14);
      ctx.quadraticCurveTo(12, 10, 9, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme.skirtTop;
      ctx.beginPath();
      ctx.moveTo(-8, 10);
      ctx.quadraticCurveTo(0, 14, 8, 10);
      ctx.lineTo(10, 15);
      ctx.quadraticCurveTo(0, 18, -10, 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1;
      ctx.stroke();

      // hair back / tails
      ctx.fillStyle = theme.hairBase;
      if (label === 'momo') {
        ctx.beginPath();
        ctx.ellipse(-15, -1, 7, 12, -0.4, 0, Math.PI * 2);
        ctx.ellipse(15, -1, 7, 12, 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(-12, 4, 6, 16, -0.28, 0, Math.PI * 2);
        ctx.ellipse(12, 4, 6, 16, 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // head
      const faceGrad = ctx.createRadialGradient(-3, -10, 2, 0, -5, 22);
      faceGrad.addColorStop(0, '#fffdfb');
      faceGrad.addColorStop(1, theme.skinShade);
      ctx.fillStyle = faceGrad;
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -7, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // bangs
      ctx.fillStyle = theme.hairBase;
      ctx.beginPath();
      ctx.arc(0, -10, 18, Math.PI * 1.03, Math.PI * 1.97);
      ctx.quadraticCurveTo(13, -11, 9, -5);
      ctx.quadraticCurveTo(5, -10, 2, -3);
      ctx.quadraticCurveTo(-2, -9, -5, -3);
      ctx.quadraticCurveTo(-10, -10, -17, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // eyes
      ctx.fillStyle = theme.line;
      ctx.beginPath();
      ctx.ellipse(-6.5, -5.7, 2.3, 3.1, 0, 0, Math.PI * 2);
      ctx.ellipse(6.5, -5.7, 2.3, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = label === 'yuki' ? '#70d2ff' : label === 'mao' ? '#f4c25a' : '#ff729f';
      ctx.beginPath();
      ctx.ellipse(-6.7, -6.2, 1.5, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(6.3, -6.2, 1.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-7.4, -7.2, 0.7, 0, Math.PI * 2);
      ctx.arc(5.6, -7.2, 0.7, 0, Math.PI * 2);
      ctx.fill();

      // blush + smile
      ctx.fillStyle = theme.blush;
      ctx.globalAlpha = alpha * 0.42;
      ctx.beginPath();
      ctx.ellipse(-10.4, -0.5, 3.2, 1.7, 0, 0, Math.PI * 2);
      ctx.ellipse(10.4, -0.5, 3.2, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 1.4, 2.2, 0.17, Math.PI - 0.17);
      ctx.stroke();

      // ears / clips
      if (label === 'momo') {
        ctx.fillStyle = '#ffb7d2';
        ctx.strokeStyle = '#8e526b';
        ctx.lineWidth = 0.8;
        [-9, 9].forEach((ex) => {
          ctx.beginPath();
          ctx.moveTo(ex - 4, -22);
          ctx.quadraticCurveTo(ex, -29, ex + 4, -22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(11, -16, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // 3. Bubble pop
    // -----------------------------------------------------------------------

    setupBubbleCanvas() {
      this.resizeCanvases();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.bubbleCtx = this.bubbleCanvas.getContext('2d');
      this.bubbleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.bubbleW = this.bubbleCanvas.width / dpr;
      this.bubbleH = this.bubbleCanvas.height / dpr;
    }

    startBubbles() {
      this.setupBubbleCanvas();
      this.stopBubbles();
      this.bubbleGame = {
        running: true,
        score: 0,
        bubbles: [],
        ripples: [],
        spawnClock: 0.1,
        lastTime: performance.now(),
        noteIndex: 0,
        raf: null
      };
      this.bubbleScoreEl.textContent = '0';
      this.bubbleRelaxEl.textContent = '100%';
      this.bubbleTip.textContent = '点击泡泡，听 pentatonic 小音符';
      this.bubbleStartBtn.textContent = '重新开始';
      if (this.sound) this.sound.chime(4);
      this.onExpression('happy', 1200);
      for (let i = 0; i < 7; i++) this.spawnBubble(this.bubbleGame, Math.random() * this.bubbleH);
      this.bubbleGame.raf = requestAnimationFrame((time) => this.bubbleFrame(time));
    }

    stopBubbles() {
      if (this.bubbleGame && this.bubbleGame.raf) cancelAnimationFrame(this.bubbleGame.raf);
      if (this.bubbleGame) this.bubbleGame.running = false;
      this.bubbleGame = null;
    }

    spawnBubble(game, y) {
      const radius = 9 + Math.random() * 18;
      const palette = this.character === 'yuki'
        ? ['#dff4ff', '#c6e7ff', '#e8dcff', '#ffedf8', '#d7fff8']
        : this.character === 'mao'
          ? ['#fff0c7', '#ffe0a3', '#f3dcff', '#ffeaf7', '#fff6d6']
          : ['#ffdfea', '#ffc8db', '#ffe8cf', '#f5d9ff', '#fff1b8'];
      game.bubbles.push({
        x: 24 + Math.random() * (this.bubbleW - 48),
        y: y === undefined ? this.bubbleH + radius + 8 : y,
        r: radius,
        speed: 13 + Math.random() * 22,
        drift: 7 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        color: palette[Math.floor(Math.random() * palette.length)],
        wobble: 0.5 + Math.random()
      });
    }

    bubbleFrame(time) {
      const game = this.bubbleGame;
      if (!game || !game.running) return;
      const dt = Math.min(0.05, (time - game.lastTime) / 1000);
      game.lastTime = time;
      game.spawnClock -= dt;
      if (game.spawnClock <= 0) {
        game.spawnClock = 0.35 + Math.random() * 0.45;
        if (game.bubbles.length < 22) this.spawnBubble(game);
      }
      for (let i = game.bubbles.length - 1; i >= 0; i--) {
        const bubble = game.bubbles[i];
        bubble.y -= bubble.speed * dt;
        bubble.phase += dt * bubble.wobble;
        if (bubble.y < -bubble.r - 8) game.bubbles.splice(i, 1);
      }
      for (let i = game.ripples.length - 1; i >= 0; i--) {
        const ripple = game.ripples[i];
        ripple.radius += 48 * dt;
        ripple.life -= dt * 1.4;
        if (ripple.life <= 0) game.ripples.splice(i, 1);
      }
      this.drawBubbles(game);
      game.raf = requestAnimationFrame((nextTime) => this.bubbleFrame(nextTime));
    }

    bubblePointFromEvent(event) {
      const rect = this.bubbleCanvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) / Math.max(1, rect.width) * this.bubbleW,
        y: (event.clientY - rect.top) / Math.max(1, rect.height) * this.bubbleH
      };
    }

    hoverBubble(event) {
      if (!this.bubbleGame) return;
      const point = this.bubblePointFromEvent(event);
      const hovering = this.bubbleGame.bubbles.some((bubble) => Math.hypot(bubble.x - point.x, bubble.y - point.y) < bubble.r + 3);
      this.bubbleCanvas.style.cursor = hovering ? 'pointer' : 'default';
    }

    popBubbleAt(event) {
      const game = this.bubbleGame;
      if (!game || !game.running) {
        this.startBubbles();
        return;
      }
      const point = this.bubblePointFromEvent(event);
      let popped = null;
      for (let i = game.bubbles.length - 1; i >= 0; i--) {
        const bubble = game.bubbles[i];
        const x = bubble.x + Math.sin(bubble.phase) * bubble.drift;
        if (Math.hypot(x - point.x, bubble.y - point.y) < bubble.r + 7) {
          popped = bubble;
          game.bubbles.splice(i, 1);
          break;
        }
      }
      if (!popped) return;
      game.score += 1;
      game.noteIndex += 1;
      game.ripples.push({ x: popped.x + Math.sin(popped.phase) * popped.drift, y: popped.y, radius: popped.r * 0.4, max: popped.r + 13, life: 1, color: popped.color });
      for (let i = 0; i < 6; i++) {
        game.ripples.push({
          x: popped.x + (Math.random() - 0.5) * popped.r,
          y: popped.y + (Math.random() - 0.5) * popped.r,
          radius: 0.8 + Math.random() * 1.8,
          max: 5 + Math.random() * 5,
          life: 0.5 + Math.random() * 0.4,
          color: popped.color,
          dot: true,
          vx: (Math.random() - 0.5) * 90,
          vy: -Math.random() * 70
        });
      }
      this.bubbleScoreEl.textContent = String(game.score);
      const relax = Math.max(34, 100 - game.score * 2);
      this.bubbleRelaxEl.textContent = `${relax}%`;
      if (this.sound) this.sound.bubble(game.noteIndex);
      if (game.score % 12 === 0) {
        this.onExpression('starry', 1100);
        this.onEffect({ type: 'sparkle', count: 6 });
      }
      if (game.score % 6 === 0) this.onExpression('happy', 700);
    }

    drawBubbles(game) {
      const ctx = this.bubbleCtx;
      const w = this.bubbleW;
      const h = this.bubbleH;
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      if (this.character === 'yuki') {
        sky.addColorStop(0, '#f0f9ff');
        sky.addColorStop(0.58, '#e5f1ff');
        sky.addColorStop(1, '#dfe9ff');
      } else {
        sky.addColorStop(0, '#fff7fb');
        sky.addColorStop(0.58, '#ffeaf4');
        sky.addColorStop(1, '#ffdfee');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc((i * 57 + 31) % w, (i * 43 + 19) % h, 22 + (i % 3) * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      game.bubbles.forEach((bubble) => {
        const x = bubble.x + Math.sin(bubble.phase) * bubble.drift;
        const gradient = ctx.createRadialGradient(x - bubble.r * 0.35, bubble.y - bubble.r * 0.4, bubble.r * 0.1, x, bubble.y, bubble.r);
        gradient.addColorStop(0, 'rgba(255,255,255,.96)');
        gradient.addColorStop(0.35, bubble.color);
        gradient.addColorStop(1, 'rgba(255,255,255,.22)');
        ctx.beginPath();
        ctx.arc(x, bubble.y, bubble.r, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.globalAlpha = 0.8;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,.8)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - bubble.r * 0.33, bubble.y - bubble.r * 0.4, bubble.r * 0.15, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.94)';
        ctx.fill();
        if (bubble.r > 15) {
          ctx.fillStyle = 'rgba(105, 73, 101, .32)';
          ctx.beginPath();
          ctx.arc(x - bubble.r * 0.17, bubble.y, 1.4, 0, Math.PI * 2);
          ctx.arc(x + bubble.r * 0.17, bubble.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(105, 73, 101, .26)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(x, bubble.y + 2, bubble.r * 0.16, 0.15, Math.PI - 0.15);
          ctx.stroke();
        }
      });

      game.ripples.forEach((ripple) => {
        ctx.globalAlpha = Math.max(0, ripple.life);
        ctx.strokeStyle = ripple.color;
        ctx.fillStyle = ripple.color;
        ctx.lineWidth = 1.6;
        if (ripple.dot) {
          ripple.x += (ripple.vx || 0) / 60;
          ripple.y += (ripple.vy || 0) / 60;
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
    }

    drawBubbleIdle() {
      this.setupBubbleCanvas();
      const ctx = this.bubbleCtx;
      if (!ctx) return;
      const w = this.bubbleW;
      const h = this.bubbleH;
      ctx.clearRect(0, 0, w, h);
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#fff8fc');
      sky.addColorStop(1, '#e9efff');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const x = 25 + (i * 43) % (w - 50);
        const y = 30 + (i * 53) % (h - 50);
        const r = 10 + (i % 4) * 5;
        const g = ctx.createRadialGradient(x - r * .3, y - r * .35, 1, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,.95)');
        g.addColorStop(.55, 'rgba(255,205,226,.75)');
        g.addColorStop(1, 'rgba(192,225,255,.2)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.8)';
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(74,49,72,.52)';
      ctx.font = '600 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('准备吹出第一颗治愈泡泡～', w / 2, h - 22);
    }

    destroy() {
      this.stopCatch();
      this.stopBubbles();
      if (this.rpsBusy) this.rpsBusy = false;
    }
  }

  window.Minigames = Minigames;
})();
