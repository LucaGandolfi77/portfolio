(function () {
  'use strict';
  var SC = window.SCARLIUS = (window.SCARLIUS || {});
  var W = SC.W, H = SC.H;
  var REDUCED = false;
  try { REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* noop */ }

  function fmt(o) { return SC.txt(o); }

  function pauseRoom() {
    try { if (SC.sceneOp.isActive('Room')) SC.sceneOp.pause('Room'); } catch (e) { /* noop */ }
  }
  function resumeRoom() {
    try { SC.sceneOp.resume('Room'); } catch (e) { /* noop */ }
  }

  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    g.lineTo(x + w, y + h - r);
    g.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    g.lineTo(x + r, y + h);
    g.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    g.lineTo(x, y + r);
    g.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    g.closePath();
  }

  function setTranscript(text) {
    var el = document.getElementById('scarlius-transcript');
    if (el) el.textContent = text;
  }

  SC.act = function (name) {
    var s = SC.S;
    if (name === 'takeGlasses') {
      s.hasKey = true;
      s.glassesGiven = true;
      s.glasses = 5;
      SC.emit('inv');
      SC.sfx.door();
      SC.toast(SC.DATA.toast.gotKey);
    }
  };

  SC.openDialog = function (nodeId, extra) {
    pauseRoom();
    if (SC.setSceneVisible) SC.setSceneVisible('Dialogue', true);
    SC.sceneOp.launch('Dialogue', { node: nodeId, extra: extra || null });
  };

  SC.playFinale = function () {
    SC.S.playaUnlocked = true;
    SC.S.finaleShown = true;
    SC.S.save();
    SC.sfx.cheer();
    SC.sceneOp.stop('Dialogue');
    SC.sceneOp.stop('Dj');
    SC.sceneOp.launch('Finale', {});
  };

  SC.miniEnd = function (resultNode) {
    if (SC.sceneOp.isPaused('Room')) {
      if (resultNode) {
        SC.sceneOp.launch('Dialogue', { node: resultNode });
      } else {
        resumeRoom();
      }
    }
  };

  var Dialogue = function DialogueScene() {
    Phaser.Scene.call(this, { key: 'Dialogue' });
  };
  Dialogue.prototype = Object.create(Phaser.Scene.prototype);
  Dialogue.prototype.constructor = Dialogue;

  Dialogue.prototype.create = function (data) {
    var s = this;
    s.nodeId = data.node || 'intro';
    s.root = s.add.container(0, 0);
    s.optList = [];
    s.typeEvent = null;
    s.typing = false;
    s.choicesShown = false;

    var dim = s.add.rectangle(W / 2, H / 2, W, H, 0x0a0514, 0.78).setInteractive();
    s.dim = dim;
    s.dim.on('pointerdown', function () {
      if (s.typing) s.revealAll();
    });

    s.panel = s.add.container(0, 0);
    s.root.add(s.panel);
    s.root.setDepth(10);
    s.renderNode(s.nodeId);
  };

  Dialogue.prototype.renderNode = function (nodeId) {
    var s = this;
    var node = SC.DATA.nodes[nodeId];
    if (!node) { s.finish(); return; }
    s.nodeId = nodeId;
    if (s.typeEvent) { s.typeEvent.remove(false); s.typeEvent = null; }
    s.typing = false;
    s.choicesShown = false;
    s.panel.removeAll(true);
    s.optList = [];

    var top = 300;
    var panelH = H - top - 66;
    var bg = s.add.graphics();
    rr(bg, 20, top, W - 40, panelH, 26);
    bg.fillStyle(0x120b1e, 0.97); bg.fillPath();
    bg.lineStyle(3, 0xffd166, 0.55); rr(bg, 20, top, W - 40, panelH, 26); bg.strokePath();
    bg.lineStyle(1, 0xff2e88, 0.25); rr(bg, 30, top + 10, W - 60, panelH - 20, 20); bg.strokePath();
    s.panel.add(bg);

    var meta = SC.DATA.chars[node.who] || SC.DATA.chars.narrator;
    var accent = meta.color;
    var mood = node.mood || meta.mood || 'neutral';
    if (!node.mood && node.who !== 'narrator') {
      if (/win|ready|generic|happy/.test(nodeId)) mood = 'happy';
      else if (/lose|cat|nokegs|mocio|spacca|wrong/.test(nodeId)) mood = 'annoyed';
      else if (/wake|start|shock|ready/.test(nodeId)) mood = 'shock';
    }
    var portraitKey = meta.portrait ? 'portrait_' + meta.portrait + '_' + mood : null;
    var px = 128, py = top + 112;
    if (node.who === 'narrator') {
      // Narration has no speaker portrait: keep the text full width.
    } else if (portraitKey && s.textures.exists(portraitKey)) {
      var halo = s.add.circle(px, py, 82, accent, 0.15);
      s.panel.add(halo);
      var portrait = s.add.image(px, py, portraitKey).setDisplaySize(172, 172);
      s.panel.add(portrait);
      s.tweens.add({ targets: portrait, y: py - 3, yoyo: true, repeat: -1, duration: 1800, ease: 'Sine.inOut' });
    } else {
      var chip = s.add.circle(px, py, 54, accent, 0.96);
      s.panel.add(chip);
      var chTxt = s.add.text(px, py, meta.icon, { fontFamily: 'system-ui, sans-serif', fontSize: '50px' }).setOrigin(0.5);
      s.panel.add(chTxt);
    }

    var nameColor = '#' + accent.toString(16).padStart(6, '0');
    if (node.who === 'narrator') {
      s.panel.add(s.add.text(W / 2, top + 52, fmt(SC.DATA.ui.speakerScarlius), {
        fontFamily: 'Georgia, serif', fontSize: '26px', fontStyle: 'bold', color: '#ffd166'
      }).setOrigin(0.5));
    } else {
      s.panel.add(s.add.text(232, top + 52, fmt(meta.name), {
        fontFamily: 'Georgia, serif', fontSize: '38px', fontStyle: 'bold', color: '#ffffff'
      }));
      if (meta.role && fmt(meta.role)) {
        s.panel.add(s.add.text(232, top + 96, fmt(meta.role), {
          fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: nameColor
        }));
      }
    }

    var bodyTop = top + (node.who === 'narrator' ? 108 : 226);
    var fullText = fmt(node.t);
    var body = s.add.text(54, bodyTop, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '26px',
      color: '#f4f7fb',
      lineSpacing: 6,
      wordWrap: { width: W - 108 }
    });
    s.panel.add(body);
    s.body = body;
    s.fullText = fullText;

    var hint = s.add.text(W - 58, top + panelH - 34, fmt(SC.DATA.ui.tapContinue), {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px', color: '#9bb0c4', fontStyle: 'italic'
    }).setOrigin(1, 0.5);
    s.panel.add(hint);
    s.hint = hint;

    s.updateTranscript(node, '');
    if (REDUCED) {
      body.setText(fullText);
      s.finishTyping();
    } else {
      s.startTyping(fullText);
    }
  };

  Dialogue.prototype.startTyping = function (fullText) {
    var s = this;
    var i = 0;
    s.typing = true;
    s.body.setText('');
    s.typeEvent = s.time.addEvent({
      delay: 10,
      repeat: Math.max(0, fullText.length - 1),
      callback: function () {
        i++;
        s.body.setText(fullText.slice(0, i));
        if (i >= fullText.length) s.finishTyping();
      }
    });
  };

  Dialogue.prototype.revealAll = function () {
    var s = this;
    if (!s.typing) return;
    if (s.typeEvent) { s.typeEvent.remove(false); s.typeEvent = null; }
    s.body.setText(s.fullText);
    s.finishTyping();
  };

  Dialogue.prototype.finishTyping = function () {
    var s = this;
    s.typing = false;
    s.hint.setVisible(false);
    s.showOptions();
  };

  Dialogue.prototype.updateTranscript = function (node, extra) {
    var meta = SC.DATA.chars[node.who] || SC.DATA.chars.narrator;
    var who = node.who === 'narrator' ? 'Scarlius' : fmt(meta.name);
    var text = who + ': ' + fmt(node.t);
    if (extra) text += ' ' + extra;
    if (node.opts && node.opts.length) {
      text += (SC.lang === 'en' ? ' Options: ' : ' Opzioni: ') + node.opts.map(function (o) { return fmt(o.l); }).join(' / ') + '.';
    }
    setTranscript(text);
  };

  Dialogue.prototype.showOptions = function () {
    var s = this;
    if (s.choicesShown) return;
    s.choicesShown = true;
    var node = SC.DATA.nodes[s.nodeId];
    if (!node) return;
    var meta = SC.DATA.chars[node.who] || SC.DATA.chars.narrator;
    var accent = meta.color;
    var opts = node.opts || [];
    var btnW = W - 100;
    var btnH = 64;
    var gap = 12;
    var totalH = opts.length * btnH + Math.max(0, opts.length - 1) * gap;
    var bodyBottom = s.body.y + s.body.height + 22;
    var y0 = Math.max(bodyBottom, H - 120 - totalH);

    for (var i = 0; i < opts.length; i++) {
      (function (opt, idx) {
        var y = y0 + idx * (btnH + gap);
        var cont = s.add.container(50, y, []);
        var row = s.add.rectangle(btnW / 2, btnH / 2, btnW, btnH, 0x241743, 0.98).setStrokeStyle(2, accent, 0.9);
        row.setOrigin(0.5);
        var label = s.add.text(24, btnH / 2, fmt(opt.l), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '24px',
          color: '#ffffff',
          wordWrap: { width: btnW - 54 }
        }).setOrigin(0, 0.5);
        cont.add([row, label]);
        cont.setSize(btnW, btnH);
        cont.setInteractive(new Phaser.Geom.Rectangle(0, 0, btnW, btnH), Phaser.Geom.Rectangle.Contains);
        s.panel.add(cont);
        cont.on('pointerover', function () { row.setFillStyle(0x3a245e, 1); });
        cont.on('pointerout', function () { row.setFillStyle(0x241743, 1); });
        cont.on('pointerdown', function () {
          SC.sfx.tap();
          s.choose(opt);
        });
      })(opts[i], i);
    }
  };

  Dialogue.prototype.choose = function (opt) {
    var s = this;
    if (opt.act) SC.act(opt.act);
    var go = opt.go || '@end';
    if (go === '@end') { s.finish(); return; }
    if (go === '@flair' || go === '@basket' || go === '@dj') {
      var key = { flair: 'Flair', basket: 'Basket', dj: 'Dj' }[go.slice(1)];
      SC.sceneOp.stop('Dialogue');
      pauseRoom();
      SC.sceneOp.launch(key, {});
      return;
    }
    if (go === '@finale') {
      SC.playFinale();
      return;
    }
    s.renderNode(go);
  };

  Dialogue.prototype.finish = function () {
    var s = this;
    if (SC.setSceneVisible) SC.setSceneVisible('Dialogue', false);
    s.cameras.main.fadeOut(160, 12, 7, 22);
    s.time.delayedCall(180, function () {
      SC.sceneOp.stop('Dialogue');
      resumeRoom();
    });
  };

  SC.Dialogue = Dialogue;
})();
