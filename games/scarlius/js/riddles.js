/* Scarlius — L'Enigma del Duomo: cinque indovinelli IT/EN in stile bar.
   Scena Phaser autonoma, lanciata dalla targa nella Sala; i dati stanno in
   SC.RIDDLES (data.js). Alla fine aggiunge la Targa del Duomo allo zaino. */
(function () {
  'use strict';

  var SC = window.SCARLIUS = (window.SCARLIUS || {});
  var W = SC.W, H = SC.H;
  var PAL = { pink: 0xff2e88, gold: 0xffd166, cyan: 0x3dfcff, green: 0x3ddc97, violet: 0x7b5bff };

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

  var Riddles = function RiddlesScene() {
    Phaser.Scene.call(this, { key: 'Riddles' });
  };
  Riddles.prototype = Object.create(Phaser.Scene.prototype);
  Riddles.prototype.constructor = Riddles;

  Riddles.prototype.create = function () {
    var s = this;
    var total = SC.RIDDLES.length;
    s.total = total;
    s.idx = SC.S.riddlesDone ? 0 : Math.max(0, Math.min(total - 1, SC.S.riddles || 0));
    s.locked = false;
    s.finished = false;
    s.reduced = SC.prefersReducedMotion ? SC.prefersReducedMotion() : false;
    s.hc = SC.prefersHighContrast ? SC.prefersHighContrast() : false;

    // Sfondo: diorama della Sala (se caricato) con velo scuro, altrimenti gradiente.
    if (s.textures.exists('room_sala_bg')) {
      s.add.image(W / 2, H / 2, 'room_sala_bg').setDisplaySize(W, H).setDepth(-20);
    } else {
      var bg = s.add.graphics();
      bg.fillGradientStyle(0x241642, 0x241642, 0x120a22, 0x120a22, 1);
      bg.fillRect(0, 0, W, H);
    }
    s.add.rectangle(W / 2, H / 2, W, H, 0x0c0716, 0.82).setDepth(-10);

    // Pannello principale.
    var panel = s.add.graphics();
    rr(panel, 26, 246, W - 52, 916, 26);
    panel.fillStyle(0x120b1e, 0.95); panel.fillPath();
    panel.lineStyle(3, PAL.gold, 0.55); rr(panel, 26, 246, W - 52, 916, 26); panel.strokePath();
    panel.lineStyle(1, PAL.pink, 0.28); rr(panel, 36, 256, W - 72, 896, 20); panel.strokePath();

    s.title = s.add.text(W / 2, 102, '', {
      fontFamily: 'Georgia, serif', fontSize: '40px', fontStyle: 'bold', color: '#ffd166', align: 'center'
    }).setOrigin(0.5);
    s.progress = s.add.text(W / 2, 152, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ff8ab8'
    }).setOrigin(0.5);
    s.add.text(W / 2, 204, '🏛️', { fontFamily: 'system-ui, sans-serif', fontSize: '46px' }).setOrigin(0.5);

    // Chiudi / torna al bar.
    var close = s.add.container(54, 62, []);
    var closeBg = s.add.circle(0, 0, 34, 0x241743, 0.96).setStrokeStyle(3, PAL.pink, 0.85);
    var closeX = s.add.text(0, -2, '✕', { fontFamily: 'system-ui, sans-serif', fontSize: '32px', fontWeight: 'bold', color: '#ffffff' }).setOrigin(0.5);
    close.add([closeBg, closeX]);
    close.setSize(76, 76);
    close.setInteractive(new Phaser.Geom.Rectangle(-38, -38, 76, 76), Phaser.Geom.Rectangle.Contains);
    close.on('pointerdown', function () { SC.sfx.tap(); s.leave(); });

    s.dyn = s.add.container(0, 0);
    s.render();
  };

  Riddles.prototype.render = function () {
    var s = this;
    var riddle = SC.RIDDLES[s.idx];
    s.dyn.removeAll(true);
    s.locked = false;
    s.finished = s.idx >= s.total - 1 && !!SC.S.riddlesDone;

    s.title.setText(SC.txt(SC.DATA.ui.riddleTitle));
    s.progress.setText(SC.txt(SC.DATA.ui.riddleProgress) + (s.idx + 1) + ' / ' + s.total);

    var q = s.add.text(W / 2, 326, SC.txt(riddle.q), {
      fontFamily: 'Georgia, serif', fontSize: '29px', fontStyle: 'bold', color: '#ffffff',
      align: 'center', wordWrap: { width: 600 }, lineSpacing: 6
    }).setOrigin(0.5, 0);
    s.dyn.add(q);

    s.feedback = s.add.text(W / 2, 506, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '21px', color: '#ffd166',
      align: 'center', wordWrap: { width: 600 }, lineSpacing: 4
    }).setOrigin(0.5, 0);
    s.dyn.add(s.feedback);

    s.options = [];
    var y0 = 616, optH = 96, gap = 18;
    riddle.opts.forEach(function (opt, i) {
      var cy = y0 + i * (optH + gap) + optH / 2;
      var cont = s.add.container(W / 2, cy, []);
      var box = s.add.graphics();
      var drawBox = function (fill, line, lineW, alpha) {
        box.clear();
        rr(box, -312, -optH / 2, 624, optH, 20);
        box.fillStyle(fill, alpha); box.fillPath();
        box.lineStyle(lineW, line, 0.95); rr(box, -312, -optH / 2, 624, optH, 20); box.strokePath();
      };
      drawBox(s.hc ? 0x1a1230 : 0x241743, s.hc ? 0xffffff : PAL.gold, s.hc ? 4 : 2, 0.98);
      var letter = String.fromCharCode(65 + i);
      var badge = s.add.text(-274, 0, letter, {
        fontFamily: 'Georgia, serif', fontSize: '26px', fontStyle: 'bold', color: '#ffd166'
      }).setOrigin(0.5);
      var label = s.add.text(-242, 0, SC.txt(opt), {
        fontFamily: 'system-ui, sans-serif', fontSize: '23px', color: '#ffffff',
        wordWrap: { width: 510 }, lineSpacing: 3
      }).setOrigin(0, 0.5);
      cont.add([box, badge, label]);
      cont.setSize(624, optH);
      cont.setInteractive(new Phaser.Geom.Rectangle(-312, -optH / 2, 624, optH), Phaser.Geom.Rectangle.Contains);
      cont.on('pointerdown', function () {
        if (s.locked) return;
        if (i === riddle.correct) {
          s.locked = true;
          drawBox(0x1c4436, PAL.green, 4, 0.98);
          s.succeed(riddle);
        } else {
          SC.sfx.miss();
          drawBox(0x4a1230, PAL.pink, 3, 0.98);
          s.feedback.setColor('#ff8ab8');
          s.feedback.setText(SC.txt(SC.DATA.ui.riddleWrong) + ' ' + SC.txt(riddle.hint));
          SC.say(SC.txt(riddle.q) + ' ' + SC.txt(SC.DATA.ui.riddleWrong) + ' ' + SC.txt(riddle.hint));
          if (!s.reduced) {
            var baseX = cont.x;
            s.tweens.add({
              targets: cont, x: baseX + 9, duration: 55, yoyo: true, repeat: 3,
              onComplete: function () { cont.x = baseX; }
            });
          }
          s.time.delayedCall(s.reduced ? 120 : 320, function () {
            if (!s.locked) drawBox(s.hc ? 0x1a1230 : 0x241743, s.hc ? 0xffffff : PAL.gold, s.hc ? 4 : 2, 0.98);
          });
        }
      });
      s.dyn.add(cont);
      s.options.push(cont);
    });

    SC.say(SC.txt(SC.DATA.ui.riddleTitle) + ' — ' + (s.idx + 1) + '/' + s.total + ': ' + SC.txt(riddle.q) + ' ' +
      riddle.opts.map(function (o) { return SC.txt(o); }).join(' / '));
  };

  Riddles.prototype.succeed = function (riddle) {
    var s = this;
    var last = s.idx >= s.total - 1;
    s.feedback.setColor('#8ff0c0');
    s.feedback.setText(SC.txt(SC.DATA.ui.riddleRight) + ' ' + SC.txt(riddle.expl));
    SC.say(SC.txt(SC.DATA.ui.riddleRight) + ' ' + SC.txt(riddle.expl));

    SC.S.riddles = Math.max(SC.S.riddles || 0, s.idx + 1);
    if (last) {
      SC.S.riddles = s.total;
      SC.S.riddlesDone = true;
      SC.S.save();
      SC.emit('inv');
      SC.emit('ui');
      SC.sfx.win();
      SC.toast(SC.DATA.toast.riddleDone, PAL.gold);
    } else {
      SC.S.save();
      SC.sfx.perfect();
      SC.toast(SC.DATA.toast.riddleStep, PAL.green);
      SC.emit('ui');
    }

    var next = s.add.container(W / 2, 1018, []);
    var bg = s.add.graphics();
    rr(bg, -230, -40, 460, 80, 22);
    bg.fillStyle(last ? PAL.green : PAL.gold, 0.96); bg.fillPath();
    var label = s.add.text(0, 0, SC.txt(last ? SC.DATA.ui.riddleFinish : SC.DATA.ui.riddleNext), {
      fontFamily: 'system-ui, sans-serif', fontSize: '25px', fontWeight: 'bold', color: '#120b1e'
    }).setOrigin(0.5);
    next.add([bg, label]);
    next.setSize(460, 80);
    next.setInteractive(new Phaser.Geom.Rectangle(-230, -40, 460, 80), Phaser.Geom.Rectangle.Contains);
    next.on('pointerdown', function () {
      SC.sfx.tap();
      if (last) { s.leave(); return; }
      s.idx++;
      s.render();
    });
    s.dyn.add(next);
    s.nextBtn = next;
  };

  Riddles.prototype.leave = function () {
    var s = this;
    SC.sceneOp.stop('Riddles');
    if (typeof SC.miniEnd === 'function') SC.miniEnd(null);
    else SC.sceneOp.resume('Room');
    SC.sfx.tap();
  };

  SC.Riddles = Riddles;
})();
