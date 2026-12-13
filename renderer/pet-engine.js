/*
 * PetEngine — drag & toss physics, desktop eye tracking, head-pats, pokes,
 * autonomous AI and all the little physical reactions.
 */
(function () {
  'use strict';

  const AI_MODES = ['idle', 'walk', 'sit', 'nap', 'vibe'];
  const DRAG_THRESHOLD = 6;

  const LINES = {
    momo: {
      greeting: {
        dawn: '夜深啦…桃桃会安静地陪着你哦。',
        morning: '早上好呀～今天也要元气满满哦！',
        noon: '中午啦，要好好吃饭饭，不许饿肚子！',
        afternoon: '下午茶时间到～要不要来一块草莓蛋糕？',
        evening: '晚上好呀，窗外的星星都出来啦～',
        night: '这么晚还没睡吗？桃桃陪你，但也要早点休息哦。'
      },
      drag: ['哇啊——要飞起来啦！', '轻一点轻一点～桃桃会头晕的啦！', '欸？我们要去哪里呀？'],
      toss: ['安全着陆～嘿嘿！', '呜哇，落地好软！', '下次要接住我哦～'],
      pat: ['呜哇～好舒服…再摸摸头嘛。', '诶嘿嘿，桃桃最喜欢你啦！', '脑袋要融化啦～', '好、好害羞…但是好开心！'],
      poke: ['呀！被戳到啦～', '咕噜咕噜…好痒哦！', '再戳的话，桃桃要生气了哦？', '诶嘿，是想要我陪你玩吗？'],
      pout: ['哼！桃桃生气啦！要草莓蛋糕才能哄好哦～', '坏心眼！人家明明在认真发呆的说…'],
      nap: ['哈欠～稍微眯一小会儿…', '呼…呼…（蜷成一团）', '桃桃在梦里吃草莓蛋糕…'],
      wake: ['唔…睡得好香。你一直在这里吗？', '伸个懒腰～桃桃复活啦！'],
      walk: ['一起去散步吧～', '哒哒哒～桃桃的专属小道！', '今天的风软软的，好舒服。'],
      sit: ['坐一会儿～陪桃桃看看桌面嘛。', '嘿咻…坐好啦。', '这样坐着，好像也会被你注意到呢。'],
      vibe: ['这首歌好可爱～一起摇摆嘛！', '♪ 啦啦啦～脑袋里都是音符。', '戴上耳机，世界都变成粉色的啦～']
    },
    yuki: {
      greeting: {
        dawn: '夜很深了…雪乃会在这里守着你。',
        morning: '早安。今天也请多指教，要打起精神来。',
        noon: '午饭时间到了。别只顾着忙，记得好好吃饭。',
        afternoon: '午后适合安静地喝一杯茶…你也要休息一下。',
        evening: '晚上好。今天的天空，像一块深蓝色的丝绒。',
        night: '该休息了哦。雪乃会替你守好这片桌面。'
      },
      drag: ['呀…！窗外的风好大。', '请、请轻一点…头发会乱的。', '要带雪乃去哪里呢？'],
      toss: ['…安全着陆。嘿嘿。', '这次的抛物线，还算漂亮。', '别、别突然松手啦…'],
      pat: ['唔…头发会被弄乱的啦。', '雪乃才没有很享受呢…', '再、再摸一下也可以。', '…好温暖。谢谢你。'],
      poke: ['唔…被发现了。', '雪乃的这里，不可以乱戳啦。', '诶？还要再戳吗…', '真是拿你没办法。'],
      pout: ['哼…雪乃才没有害羞呢。', '再这样，我可要生气了哦。'],
      nap: ['…稍微休息一下。', '呼…（安静地闭上眼睛）', '梦里有雪和星星…'],
      wake: ['…我睡着了吗？失礼了。', '嗯…精神恢复了一些。'],
      walk: ['散步吗？正合我意。', '步履轻轻，不会打扰到你。', '今天的桌面，很干净呢。'],
      sit: ['坐在这里，刚刚好。', '安静一会儿吧。', '陪你坐一下，也不错。'],
      vibe: ['这段旋律…很美。', '♪ 让思绪跟着音符飘一会儿。', '耳机里的世界，是冰蓝色的。']
    },
    mao: {
      greeting: {
        dawn: '深夜的魔力最安静…Mao 会守着你的桌面。',
        morning: '早安！魔法少女 Mao，今天也闪亮登场～',
        noon: '午饭时间到！不好好吃饭的话，魔法也会没力气哦。',
        afternoon: '下午茶时间～要不要和 Mao 一起喝杯魔法红茶？',
        evening: '晚上好！今天的桌面，被 Mao 施了温柔的魔法～',
        night: '夜深啦。收起魔法棒，早点休息吧。'
      },
      drag: ['哇——飞起来啦！这就是魔法的感觉吗？', '轻、轻一点！帽子和魔法棒都要飞走啦！', '要带 Mao 去哪里冒险呢？'],
      toss: ['完美落地！魔法少女的身手可不是盖的。', '唔哇…帽子歪掉了吗？', '下次要用漂浮魔法再接一次！'],
      pat: ['诶嘿嘿…摸头也是魔法的一部分吗？', 'Mao 的魔力正在上升～', '再摸一下，帽子会害羞得歪掉的！', '好温暖…谢谢你的魔法。'],
      poke: ['呀！戳到魔法帽啦！', '嘿嘿，痒痒的。', '再戳的话，我要用魔法棒反击咯？', '是想和 Mao 一起玩吗？'],
      pout: ['哼！魔法少女 Mao 要生气了！', '坏心眼！我要把你变成小兔子…骗你的啦。'],
      nap: ['呼…稍微补充一点魔力…', '（抱着魔法棒打盹）', '梦里也有会发光的星星。'],
      wake: ['唔…魔力恢复完毕！', '睡醒的 Mao，依然是闪亮亮的！'],
      walk: ['出发～去桌面另一边冒险！', '魔法扫帚…今天先散步吧。', '哒哒哒，轻快的魔法步伐。'],
      sit: ['在这里坐一下，顺便看看星星。', '安静的时候，魔力也会变得更温柔。', '陪你待一会儿吧。'],
      vibe: ['♪ 这首歌的节拍，像小星星在跳舞。', '嘿嘿，跟着旋律摇一摇魔法帽。', '音乐和魔法，原来是好朋友呀。']
    }
  };

  function pick(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  function nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  class PetEngine {
    constructor(options) {
      const opts = options || {};
      this.character = opts.character;
      this.characterHost = opts.characterHost;
      this.api = opts.api || null;
      this.sound = opts.sound || null;
      this.getState = opts.getState || (() => ({ character: 'yuki', clickThrough: false }));
      this.onSpeech = opts.onSpeech || (() => {});
      this.onEffect = opts.onEffect || (() => {});
      this.onAffection = opts.onAffection || (() => {});
      this.onPosition = opts.onPosition || (() => {});
      this.preview = !this.api;
      this.destroyed = false;
      this.raf = null;
      this.lastFrame = nowMs();
      this.windowPos = { x: 0, y: 0 };
      this.screenInfo = this.previewScreenInfo();
      this.aiMode = 'idle';
      this.aiNextAt = nowMs() + 4200;
      this.aiPausedUntil = 0;
      this.aiStarted = false;
      this.busy = false;
      this.lastGreetingHour = -1;
      this.gaze = { x: 0, y: 0 };
      this.lastPointerAt = 0;
      this.pointerClient = { x: 0, y: 0 };
      this.toss = null;
      this.tossLandingScheduled = false;
      this.drag = null;
      this.pat = { lastX: 0, lastTime: 0, travel: 0, reversals: 0, lastSign: 0, cooldownUntil: 0 };
      this.pokes = [];
      this.walkDirection = 1;
      this.pendingSpeechAt = 0;
      this.lastVibeNoteAt = 0;
      this.greetingTimeout = null;
      this.hourTimer = null;
      this.bindEvents();
      this.start();
      this.loadScreenInfo();
      this.scheduleGreeting();
      this.hourTimer = setInterval(() => this.maybeHourlyGreeting(), 60 * 1000);
    }

    // -----------------------------------------------------------------------
    // Environment / eye tracking
    // -----------------------------------------------------------------------

    previewScreenInfo() {
      const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const height = typeof window !== 'undefined' ? window.innerHeight : 900;
      return {
        cursor: { x: Math.round(width / 2), y: Math.round(height / 2) },
        bounds: { x: 0, y: 0, width, height },
        workArea: { x: 0, y: 0, width, height }
      };
    }

    async loadScreenInfo() {
      if (!this.api || !this.api.getScreenInfo) return;
      try {
        const info = await this.api.getScreenInfo();
        if (!this.destroyed && info) this.applyScreenInfo(info);
      } catch (_error) {
        // Keep the local fallback; the 30 Hz broadcast will catch up.
      }
    }

    applyScreenInfo(info) {
      if (!info) return;
      const prevScale = this.screenInfo && this.screenInfo.scaleFactor;
      this.screenInfo = info;
      if (info.bounds && !this.drag && !this.toss) {
        this.windowPos.x = info.bounds.x;
        this.windowPos.y = info.bounds.y;
      }
      if (info.scaleFactor && prevScale && info.scaleFactor !== prevScale && this.character && typeof this.character.resize === 'function') {
        this.character.resize(true);
      }
      if (info.cursor) this.updateGazeFromScreen(info.cursor.x, info.cursor.y);
    }

    updateGazeFromScreen(screenX, screenY) {
      const bounds = this.screenInfo && this.screenInfo.bounds ? this.screenInfo.bounds : { x: 0, y: 0 };
      this.updateGaze(screenX - bounds.x, screenY - bounds.y);
    }

    updateGaze(clientX, clientY) {
      if (!this.characterHost || !this.character) return;
      const rect = this.characterHost.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const headRect = this.headZone ? this.headZone.getBoundingClientRect() : null;
      const cx = headRect ? headRect.left + headRect.width * 0.5 : rect.left + rect.width * 0.5;
      const cy = headRect ? headRect.top + headRect.height * 0.52 : rect.top + rect.height * 0.35;
      const x = (clientX - cx) / Math.max(120, rect.width * 0.9);
      const y = (clientY - cy) / Math.max(100, rect.height * 0.6);
      this.gaze.x = Math.max(-1, Math.min(1, x));
      this.gaze.y = Math.max(-1, Math.min(1, y));
      if (typeof this.character.setCursorFocus === 'function') {
        this.character.setCursorFocus(clientX, clientY);
      } else {
        this.character.setGaze(this.gaze.x, this.gaze.y);
      }
    }

    onPointerGaze(event) {
      if (!event) return;
      this.pointerClient.x = event.clientX;
      this.pointerClient.y = event.clientY;
      this.lastPointerAt = nowMs();
      this.updateGaze(event.clientX, event.clientY);
    }

    // -----------------------------------------------------------------------
    // Window helpers
    // -----------------------------------------------------------------------

    getWorkArea() {
      const info = this.screenInfo || {};
      return info.workArea || { x: 0, y: 0, width: 1280, height: 900 };
    }

    getWindowSize() {
      const bounds = this.screenInfo && this.screenInfo.bounds;
      if (bounds && bounds.width) return { width: bounds.width, height: bounds.height };
      return { width: 400, height: 480 };
    }

    clampWindow(x, y) {
      const area = this.getWorkArea();
      const size = this.getWindowSize();
      return {
        x: Math.round(Math.max(area.x, Math.min(area.x + area.width - size.width, x))),
        y: Math.round(Math.max(area.y, Math.min(area.y + area.height - size.height, y)))
      };
    }

    moveWindowTo(x, y, options) {
      const opts = options || {};
      if (this.preview) {
        this.windowPos = { x, y };
        return this.windowPos;
      }
      const target = opts.raw
        ? { x: Math.round(x), y: Math.round(y) }
        : this.clampWindow(x, y);
      this.windowPos = target;
      if (this.api && this.api.setWindowPosition) {
        this.api.setWindowPosition({ x: target.x, y: target.y }).then((clamped) => {
          if (clamped && Number.isFinite(clamped.x) && Number.isFinite(clamped.y)) {
            this.windowPos = { x: clamped.x, y: clamped.y };
          }
        }).catch(() => {});
      }
      return target;
    }

    // -----------------------------------------------------------------------
    // Interaction plumbing
    // -----------------------------------------------------------------------

    bindEvents() {
      const zones = Array.from(this.characterHost.querySelectorAll('.head-zone, .body-zone'));
      this.headZone = this.characterHost.querySelector('.head-zone');
      this.bodyZone = this.characterHost.querySelector('.body-zone');

      zones.forEach((zone) => {
        if (!zone) return;
        zone.addEventListener('pointerdown', (event) => this.onPointerDown(event, zone.dataset.zone));
        zone.addEventListener('pointermove', (event) => this.onZonePointerMove(event, zone.dataset.zone));
      });

      this.onWindowPointerMove = (event) => {
        this.onPointerGaze(event);
        if (this.drag && this.drag.dragging) this.onDragMove(event);
      };
      this.onWindowPointerUp = (event) => {
        if (this.drag) this.onPointerUp(event);
      };
      this.onWindowPointerCancel = (event) => {
        if (this.drag) this.onPointerCancel(event);
      };
      this.onPointerDownGlobally = (event) => {
        this.onPointerGaze(event);
      };

      window.addEventListener('pointermove', this.onWindowPointerMove, { passive: true });
      window.addEventListener('pointerup', this.onWindowPointerUp);
      window.addEventListener('pointercancel', this.onWindowPointerCancel);
      window.addEventListener('pointerdown', this.onPointerDownGlobally, { passive: true });

      if (this.api && this.api.onScreenUpdate) {
        this.unsubscribeScreen = this.api.onScreenUpdate((info) => {
          if (!this.destroyed) this.applyScreenInfo(info);
        });
      }
      if (this.api && this.api.onSummon) {
        this.unsubscribeSummon = this.api.onSummon(() => {
          this.loadScreenInfo();
          this.pauseAI(2200);
          this.character.setExpression('happy', { holdMs: 1900, fallback: 'idle' });
          this.character.setPose('idle');
          this.character.wave(1500);
          this.say(Math.random() < 0.5 ? '我在这里～' : '召唤成功！', 2500);
          this.spawnEffect('sparkle', this.zoneCenter('head'), 8);
        });
      }
    }

    lines() {
      const character = (this.getState() || {}).character;
      return LINES[character] || LINES.yuki;
    }

    zoneCenter(zone) {
      const target = zone === 'body' ? this.bodyZone : this.headZone;
      if (target) {
        const rect = target.getBoundingClientRect();
        if (rect.width && rect.height) {
          return { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.45 };
        }
      }
      if (!this.characterHost) return { x: 200, y: 180 };
      const rect = this.characterHost.getBoundingClientRect();
      if (zone === 'body') {
        return { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.66 };
      }
      return { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.3 };
    }

    onPointerDown(event, zone) {
      if (event.button !== 0 || this.busy || this.toss) return;
      event.preventDefault();
      const source = event.currentTarget;
      try {
        source.setPointerCapture(event.pointerId);
      } catch (_error) {
        // Pointer capture is a nicety; drag still works without it.
      }
      this.drag = {
        pointerId: event.pointerId,
        zone,
        source,
        startScreenX: event.screenX,
        startScreenY: event.screenY,
        grabClientX: event.clientX,
        grabClientY: event.clientY,
        startedAt: nowMs(),
        dragging: false,
        samples: [],
        lastX: event.screenX,
        lastY: event.screenY,
        lastSampleAt: nowMs(),
        lastVX: 0
      };
      this.drag.samples.push({ t: nowMs(), x: event.screenX, y: event.screenY });
      if (this.sound) this.sound.click();
    }

    onZonePointerMove(event, zone) {
      this.onPointerGaze(event);
      if (this.drag) {
        if (!this.drag.dragging && this.shouldStartDrag(event)) this.beginDrag(event);
        return;
      }
      if (zone === 'head' && !this.busy && !this.toss) this.detectHeadPat(event);
    }

    shouldStartDrag(event) {
      if (!this.drag) return false;
      const dx = event.screenX - this.drag.startScreenX;
      const dy = event.screenY - this.drag.startScreenY;
      return Math.hypot(dx, dy) >= DRAG_THRESHOLD;
    }

    beginDrag(event) {
      if (!this.drag) return;
      this.drag.dragging = true;
      this.character.setDragging(0);
      this.character.setPose('drag');
      this.pauseAI(6000);
      if (this.sound) this.sound.whoosh();
      this.spawnEffect('sweat', this.zoneCenter('head'), 2);
      if (Math.random() < 0.75) this.say(pick(this.lines().drag), 2200);
      this.onDragMove(event);
    }

    onDragMove(event) {
      if (!this.drag || !this.drag.dragging) return;
      event.preventDefault();
      const targetX = event.screenX - this.drag.grabClientX;
      const targetY = event.screenY - this.drag.grabClientY;
      const now = nowMs();
      const dt = Math.max(0.008, (now - this.drag.lastSampleAt) / 1000);
      const dx = event.screenX - this.drag.lastX;
      const dy = event.screenY - this.drag.lastY;
      const vx = dx / dt;
      this.drag.lastVX = vx;
      this.drag.samples.push({ t: now, x: event.screenX, y: event.screenY });
      while (this.drag.samples.length > 2 && now - this.drag.samples[0].t > 220) {
        this.drag.samples.shift();
      }
      this.drag.lastX = event.screenX;
      this.drag.lastY = event.screenY;
      this.drag.lastSampleAt = now;
      // Send raw target coordinates during drag so main process can arbitrate
      // smoothly across multi-monitor work areas.
      this.moveWindowTo(targetX, targetY, { raw: true });
      this.character.setDragging(vx);
      this.character.setGaze(Math.max(-1, Math.min(1, dx / 40)), -0.15);
    }

    dragVelocity() {
      if (!this.drag || this.drag.samples.length < 2) return { vx: 0, vy: 0 };
      const first = this.drag.samples[0];
      const last = this.drag.samples[this.drag.samples.length - 1];
      const dt = Math.max(0.03, (last.t - first.t) / 1000);
      return {
        vx: (last.x - first.x) / dt,
        vy: (last.y - first.y) / dt
      };
    }

    onPointerUp(event) {
      if (!this.drag) return;
      const drag = this.drag;
      if (drag.source && drag.source.releasePointerCapture) {
        try {
          drag.source.releasePointerCapture(drag.pointerId);
        } catch (_error) {}
      }
      this.drag = null;
      if (drag.dragging) {
        const velocity = this.dragVelocityFrom(drag);
        const speed = Math.hypot(velocity.vx, velocity.vy);
        if (speed > 320) {
          this.startToss(velocity.vx, velocity.vy);
        } else {
          this.finishDrop();
        }
      } else {
        this.handleClick(drag.zone, event);
      }
    }

    dragVelocityFrom(drag) {
      if (!drag || !drag.samples || drag.samples.length < 2) return { vx: 0, vy: 0 };
      const first = drag.samples[0];
      const last = drag.samples[drag.samples.length - 1];
      const dt = Math.max(0.03, (last.t - first.t) / 1000);
      return {
        vx: (last.x - first.x) / dt,
        vy: (last.y - first.y) / dt
      };
    }

    onPointerCancel() {
      if (!this.drag) return;
      this.drag = null;
      this.character.setPose('idle');
      this.character.setExpression('idle');
      this.pauseAI(900);
    }

    finishDrop() {
      this.character.setPose('idle');
      this.character.setExpression('blush', { holdMs: 1500, fallback: 'idle' });
      if (this.sound) this.sound.boing();
      this.pauseAI(2800);
      this.say(Math.random() < 0.55 ? '嘿嘿，放我下来啦～' : '站稳啦！', 2200);
      this.onPosition(this.windowPos.x, this.windowPos.y);
    }

    // -----------------------------------------------------------------------
    // Toss physics
    // -----------------------------------------------------------------------

    startToss(vx, vy) {
      if (!this.character) return;
      const current = this.windowPos;
      const clampedVX = Math.max(-1900, Math.min(1900, vx));
      const clampedVY = Math.max(-1500, Math.min(900, vy));
      this.toss = {
        x: current.x,
        y: current.y,
        vx: clampedVX,
        vy: clampedVY,
        width: this.getWindowSize().width,
        height: this.getWindowSize().height,
        bounces: 0,
        age: 0,
        lastBounceAt: 0
      };
      this.character.setPose('drag');
      this.character.setExpression('surprised');
      this.pauseAI(7000);
      if (this.sound) this.sound.boing();
      this.say(pick(['哇啊——飞出去啦！', '要、要飞到哪里去呀！', '接住我——']), 1800);
      this.spawnEffect('sparkle', this.zoneCenter('head'), 5);
    }

    updateToss(dt) {
      if (!this.toss) return;
      const area = this.getWorkArea();
      const bounds = {
        left: area.x,
        right: area.x + area.width,
        top: area.y,
        bottom: area.y + area.height
      };
      const MathLib = window.PetMath;
      const result = MathLib.stepBallistic(
        {
          x: this.toss.x,
          y: this.toss.y,
          vx: this.toss.vx,
          vy: this.toss.vy,
          width: this.toss.width,
          height: this.toss.height
        },
        dt,
        bounds,
        { gravity: 2400, restitution: 0.61, wallRestitution: 0.7 }
      );
      this.toss.x = result.x;
      this.toss.y = result.y;
      this.toss.vx = result.vx;
      this.toss.vy = result.vy;
      this.toss.age += dt;
      this.windowPos = { x: result.x, y: result.y };
      this.moveWindowTo(result.x, result.y);

      if ((result.bouncedX || result.bouncedFloor) && nowMs() - this.toss.lastBounceAt > 110) {
        this.toss.lastBounceAt = nowMs();
        this.toss.bounces += 1;
        this.character.land(result.impact * 1.2);
        if (this.sound) this.sound.boing();
        this.spawnEffect('dust', { x: this.getWindowSize().width / 2, y: this.getWindowSize().height - 12 }, 4);
      }

      if (result.landed) {
        const impact = Math.max(0.5, Math.min(1.7, Math.abs(result.vy) / 700 + this.toss.bounces * 0.22));
        const landedX = this.toss.x;
        const landedY = this.toss.y;
        this.toss = null;
        this.character.setPose('idle');
        this.character.setExpression('surprised', { holdMs: 700, fallback: 'happy' });
        this.character.land(impact);
        if (this.sound) {
          this.sound.boing();
          this.sound.sparkle();
        }
        this.spawnEffect('hearts', this.zoneCenter('head'), 5);
        this.say(pick(this.lines().toss), 2800);
        this.pauseAI(3600);
        this.onPosition(landedX, landedY);
      }
    }

    windowSizeHalf() {
      const size = this.getWindowSize();
      return { x: size.width / 2, y: size.height / 2 };
    }

    // -----------------------------------------------------------------------
    // Headpats, pokes, expressions
    // -----------------------------------------------------------------------

    detectHeadPat(event) {
      const now = nowMs();
      const x = Number.isFinite(event.screenX) ? event.screenX : event.clientX;
      const pat = this.pat;
      if (now - pat.lastTime > 720) {
        pat.travel = 0;
        pat.reversals = 0;
        pat.lastX = x;
        pat.lastSign = 0;
      }
      const dx = x - pat.lastX;
      pat.lastTime = now;
      if (Math.abs(dx) < 0.8) return;
      const sign = Math.sign(dx);
      if (pat.lastSign !== 0 && sign !== pat.lastSign && Math.abs(dx) > 0.8) pat.reversals += 1;
      pat.travel += Math.abs(dx);
      pat.lastX = x;
      pat.lastSign = sign;

      if (now < pat.cooldownUntil) return;
      const enough = (pat.reversals >= 2 && pat.travel > 62) || (pat.reversals >= 1 && pat.travel > 138);
      if (!enough) return;

      pat.cooldownUntil = now + 1300;
      pat.travel = 0;
      pat.reversals = 0;
      this.patHead();
    }

    patHead() {
      this.character.pat();
      this.character.setExpression(Math.random() < 0.45 ? 'blush' : 'happy', { holdMs: 1600, fallback: 'idle' });
      this.pauseAI(2300);
      if (this.sound) {
        this.sound.pat();
        this.sound.heart();
      }
      this.onAffection(3, 2);
      this.say(pick(this.lines().pat), 2800);
      this.spawnEffect('hearts', this.zoneCenter('head'), 4);
      this.spawnEffect('sparkle', this.zoneCenter('head'), 6);
      this.patHeadCount = (this.patHeadCount || 0) + 1;
      if (this.patHeadCount % 4 === 0) {
        setTimeout(() => {
          if (!this.destroyed) this.character.setExpression('starry', { holdMs: 1700, fallback: 'happy' });
        }, 650);
      }
    }

    handleClick(zone) {
      this.onPointerGaze({ clientX: this.pointerClient.x, clientY: this.pointerClient.y, screenX: 0, screenY: 0 });
      if (zone === 'head') {
        this.character.pat();
        this.character.setExpression('happy', { holdMs: 1200, fallback: 'idle' });
        if (this.sound) this.sound.pat();
        this.onAffection(1, 1);
        this.say(pick(['诶嘿嘿～', '摸摸头也可以哦。', '嗯？找我有什么事吗？']), 1800);
        this.spawnEffect('hearts', this.zoneCenter('head'), 2);
        return;
      }
      this.poke();
    }

    poke() {
      const now = nowMs();
      this.pokes = this.pokes.filter((time) => now - time < 2800);
      this.pokes.push(now);
      this.pauseAI(2200);
      if (this.sound) this.sound.poke();
      this.spawnEffect('sparkle', this.zoneCenter('body'), 3);
      this.character.setExpression(pick(['surprised', 'blush', 'happy']), { holdMs: 1000, fallback: 'idle' });

      if (this.pokes.length >= 5) {
        this.pokes = [];
        this.character.setExpression('pout', { holdMs: 3200, fallback: 'idle' });
        this.character.pat();
        if (this.sound) this.sound.pout();
        this.say(pick(this.lines().pout), 3600);
        this.spawnEffect('anger', this.zoneCenter('head'), 3);
        this.pauseAI(4200);
        return;
      }
      this.say(pick(this.lines().poke), 2000);
    }

    say(text, duration) {
      if (!text) return;
      this.onSpeech(text, duration || 2600);
    }

    spawnEffect(type, position, count) {
      this.onEffect({ type, x: position.x, y: position.y, count: count || 2 });
    }

    holdExpression(expression, holdMs, fallback) {
      if (!this.character) return;
      this.pauseAI((holdMs || 1800) + 400);
      this.character.setExpression(expression, { holdMs: holdMs || 1800, fallback: fallback || 'idle' });
    }

    pauseAI(duration) {
      this.aiPausedUntil = Math.max(this.aiPausedUntil, nowMs() + (duration || 2500));
    }

    // -----------------------------------------------------------------------
    // Autonomous AI
    // -----------------------------------------------------------------------

    enterMode(mode, options) {
      const opts = options || {};
      if (!AI_MODES.includes(mode)) mode = 'idle';
      this.aiMode = mode;
      const now = nowMs();
      this.character.setVibe(false);
      if (!opts.silent) {
        if (mode === 'idle') {
          this.character.setPose('idle');
          this.character.setExpression('idle');
          this.aiNextAt = now + 3800 + Math.random() * 4800;
        } else if (mode === 'walk') {
          this.character.setPose('walk');
          this.character.setExpression('idle');
          this.walkDirection = Math.random() < 0.5 ? -1 : 1;
          this.character.setFacing(this.walkDirection);
          this.aiNextAt = now + 3200 + Math.random() * 3300;
          if (Math.random() < 0.25) this.say(pick(this.lines().walk), 2400);
        } else if (mode === 'sit') {
          this.character.setPose('sit');
          this.character.setExpression(Math.random() < 0.22 ? 'blush' : 'idle');
          this.aiNextAt = now + 4800 + Math.random() * 3800;
          if (Math.random() < 0.22) this.say(pick(this.lines().sit), 2400);
        } else if (mode === 'nap') {
          this.character.setPose('sit');
          this.character.setExpression('sleep');
          this.aiNextAt = now + 8500 + Math.random() * 6000;
          if (Math.random() < 0.7) this.say(pick(this.lines().nap), 2800);
        } else if (mode === 'vibe') {
          this.character.setPose('idle');
          this.character.setExpression('happy');
          this.character.setVibe(true);
          this.aiNextAt = now + 7000 + Math.random() * 3500;
          this.say(pick(this.lines().vibe), 2600);
          this.lastVibeNoteAt = now;
        }
      } else {
        this.aiNextAt = now + 5000;
      }
    }

    nextMode() {
      const options = [
        { value: 'idle', weight: 3.4 },
        { value: 'walk', weight: 2.0 },
        { value: 'sit', weight: 1.2 },
        { value: 'nap', weight: this.aiMode === 'nap' ? 0.25 : 0.7 },
        { value: 'vibe', weight: 0.85 }
      ];
      let choice = window.PetMath.pickWeighted(options);
      if (choice === this.aiMode) choice = 'idle';
      this.enterMode(choice);
    }

    updateAI(dt, now) {
      if (!this.aiStarted) return;
      if (this.busy || this.drag || this.toss) return;
      if (now < this.aiPausedUntil) return;
      if (this.aiMode === 'nap' && now >= this.aiNextAt) {
        this.character.setExpression('idle');
        this.character.setPose('idle');
        this.character.pat();
        this.pauseAI(1500);
        this.say(pick(this.lines().wake), 2600);
        this.enterMode('idle', { silent: true });
        this.aiNextAt = now + 3400;
        return;
      }
      if (now >= this.aiNextAt) {
        if (this.aiMode === 'vibe') this.character.setVibe(false);
        this.nextMode();
        return;
      }
      if (this.aiMode === 'walk') {
        const workArea = this.getWorkArea();
        const size = this.getWindowSize();
        const minX = workArea.x;
        const maxX = workArea.x + Math.max(0, workArea.width - size.width);
        let x = this.windowPos.x + this.walkDirection * 34 * dt;
        if (x <= minX + 4) {
          x = minX;
          this.walkDirection = 1;
          this.character.setFacing(1);
        } else if (x >= maxX - 4) {
          x = maxX;
          this.walkDirection = -1;
          this.character.setFacing(-1);
        }
        if (!this.preview) this.moveWindowTo(x, this.windowPos.y);
      } else if (this.aiMode === 'vibe' && now - this.lastVibeNoteAt > 1100) {
        this.lastVibeNoteAt = now;
        this.spawnEffect('note', this.zoneCenter('head'), 1);
        if (this.sound && Math.random() < 0.55) this.sound.bubble(Math.floor(Math.random() * 5));
      }
    }

    // -----------------------------------------------------------------------
    // Greetings
    // -----------------------------------------------------------------------

    greetingKeyForHour(hour) {
      if (hour >= 4 && hour < 8) return 'dawn';
      if (hour >= 8 && hour < 11) return 'morning';
      if (hour >= 11 && hour < 14) return 'noon';
      if (hour >= 14 && hour < 18) return 'afternoon';
      if (hour >= 18 && hour < 22) return 'evening';
      return 'night';
    }

    greetingText() {
      const hour = new Date().getHours();
      const key = this.greetingKeyForHour(hour);
      const greeting = this.lines().greeting[key];
      const characterId = (this.getState() || {}).character;
      const name = characterId === 'yuki' ? '雪乃' : characterId === 'mao' ? 'Mao' : '桃桃';
      return (greeting || '又见面啦～') + (key === 'morning' || key === 'afternoon' ? '' : '\n' + name + '会一直在这里陪着你。');
    }

    scheduleGreeting() {
      if (this.greetingTimeout) clearTimeout(this.greetingTimeout);
      this.greetingTimeout = setTimeout(() => {
        this.greet(true);
      }, 1350);
    }

    greet(force) {
      if (this.destroyed || this.busy) return;
      const hour = new Date().getHours();
      if (!force && this.lastGreetingHour === hour) return;
      this.lastGreetingHour = hour;
      this.pauseAI(5000);
      this.character.setExpression('happy', { holdMs: 2800, fallback: 'idle' });
      this.character.setPose('idle');
      this.character.wave(1700);
      this.say(this.greetingText(), 5200);
      this.spawnEffect('sparkle', this.zoneCenter('head'), 5);
      if (this.sound) this.sound.chime(3);
    }

    maybeHourlyGreeting() {
      if (this.busy || this.drag || this.toss) return;
      const hour = new Date().getHours();
      if (hour !== this.lastGreetingHour) this.greet(false);
    }

    // -----------------------------------------------------------------------
    // Public control
    // -----------------------------------------------------------------------

    startAI() {
      this.aiStarted = true;
      this.aiNextAt = nowMs() + 5200;
      this.enterMode('idle', { silent: true });
    }

    setBusy(busy) {
      this.busy = Boolean(busy);
      if (this.busy) {
        this.character.setVibe(false);
        if (this.aiMode === 'walk' || this.aiMode === 'nap') {
          this.aiMode = 'idle';
          this.character.setPose('idle');
          if (this.character.expression === 'sleep') this.character.setExpression('idle');
        }
      } else {
        this.aiPausedUntil = nowMs() + 1600;
      }
    }

    isPointerBusy() {
      return Boolean(this.drag || this.toss);
    }

    setPausedByUI(busy) {
      this.setBusy(busy);
    }

    refreshScreen() {
      this.loadScreenInfo();
    }

    setPausedByVisibility(hidden) {
      this.hidden = Boolean(hidden);
      if (this.hidden) {
        if (this.raf) {
          cancelAnimationFrame(this.raf);
          this.raf = null;
        }
      } else if (!this.raf && !this.destroyed) {
        this.start();
      }
    }

    start() {
      if (this.hidden || this.destroyed) return;
      this.lastFrame = nowMs();
      const loop = (time) => {
        if (this.destroyed || this.hidden) {
          this.raf = null;
          return;
        }
        const now = typeof time === 'number' ? time : nowMs();
        const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
        this.lastFrame = now;
        if (this.toss) this.updateToss(dt);
        this.updateAI(dt, now);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    destroy() {
      this.destroyed = true;
      if (this.raf) cancelAnimationFrame(this.raf);
      if (this.greetingTimeout) clearTimeout(this.greetingTimeout);
      if (this.hourTimer) clearInterval(this.hourTimer);
      if (this.unsubscribeScreen) this.unsubscribeScreen();
      if (this.unsubscribeSummon) this.unsubscribeSummon();
      window.removeEventListener('pointermove', this.onWindowPointerMove);
      window.removeEventListener('pointerup', this.onWindowPointerUp);
      window.removeEventListener('pointercancel', this.onWindowPointerCancel);
      window.removeEventListener('pointerdown', this.onPointerDownGlobally);
    }
  }

  window.PetEngine = PetEngine;
})();
