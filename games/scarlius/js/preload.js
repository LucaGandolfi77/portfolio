(function () {
  'use strict';
  var SC = window.SCARLIUS = (window.SCARLIUS || {});
  var W = SC.W, H = SC.H;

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

  var Preload = function PreloadScene() {
    Phaser.Scene.call(this, { key: 'Preload' });
  };
  Preload.prototype = Object.create(Phaser.Scene.prototype);
  Preload.prototype.constructor = Preload;

  Preload.prototype.preload = function () {
    var s = this;
    var cx = W / 2;

    s.cameras.main.setBackgroundColor('#0c0716');
    var bg = s.add.graphics();
    bg.fillGradientStyle(0x1c1028, 0x1c1028, 0x0c0716, 0x0c0716, 1);
    bg.fillRect(0, 0, W, H);
    bg.fillStyle(0xff2e88, 0.08);
    bg.fillCircle(cx, 470, 270);
    bg.fillStyle(0x3dfcff, 0.05);
    bg.fillCircle(120, 260, 190);

    s.add.text(cx, 390, 'SCARLIUS', {
      fontFamily: 'Georgia, serif', fontSize: '66px', fontStyle: 'bold', color: '#ffe9b0'
    }).setOrigin(0.5).setShadow(0, 0, '#ff2e88', 22, true, true);
    s.add.text(cx, 466, SC.txt({ it: 'FIDENZA · LA NOTTE DEI MITI', en: 'FIDENZA · NIGHT OF MYTHS' }), {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#ff8ab8'
    }).setOrigin(0.5).setLetterSpacing(3);

    var track = s.add.graphics();
    rr(track, cx - 190, 720, 380, 22, 11);
    track.fillStyle(0x2a1430, 1); track.fillPath();
    track.lineStyle(2, 0xffd166, 0.45); rr(track, cx - 190, 720, 380, 22, 11); track.strokePath();
    s.bar = s.add.graphics();
    s.pct = s.add.text(cx, 790, '0%', {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#ffe9b0'
    }).setOrigin(0.5);
    s.message = s.add.text(cx, 830, SC.txt({ it: 'Sto accendendo le luci…', en: 'Lighting the lamps…' }), {
      fontFamily: 'system-ui, sans-serif', fontSize: '23px', color: '#cfe9ff', align: 'center'
    }).setOrigin(0.5);
    s.add.text(cx, 1120, SC.txt({ it: 'Un attimo. Il ghiaccio sta facendo il suo lavoro.', en: 'One moment. The ice is doing its job.' }), {
      fontFamily: 'Georgia, serif', fontSize: '20px', color: '#9bb0c4', fontStyle: 'italic'
    }).setOrigin(0.5);

    s.missing = [];
    s.load.on('loaderror', function (file) {
      s.missing.push(file && file.key ? file.key : '?');
    });
    s.load.on('progress', function (v) {
      s.bar.clear();
      s.bar.fillStyle(0xff2e88, 1);
      rr(s.bar, cx - 186, 724, Math.max(12, 372 * v), 14, 7);
      s.bar.fillPath();
      s.pct.setText(Math.round(v * 100) + '%');
    });

    s.load.maxParallelDownloads = 4;
    var list = SC.assetList();
    for (var i = 0; i < list.length; i++) {
      s.load.image(list[i].key, list[i].url);
    }
  };

  Preload.prototype.create = function () {
    var s = this;
    createAnimations(s);
    SC.assetsReady = true;
    SC.missingAssets = s.missing.slice();
    if (s.missing.length) {
      console.warn('[scarlius] asset non caricati:', s.missing.join(', '));
    }
    s.time.delayedCall(220, function () {
      s.scene.start('Room', { roomId: SC.S.room || 'sala' });
    });
  };

  function createAnimations(scene) {
    var ids = SC.ASSETS.chars;
    var rates = { idle: 6, talk: 7, react: 8, signature: 7 };
    for (var id in ids) {
      var def = ids[id];
      for (var c = 0; c < def.clips.length; c++) {
        var clip = def.clips[c];
        var frames = [];
        for (var f = 0; f < def.frames; f++) {
          var key = 'char_' + id + '_' + clip + '_' + f;
          if (scene.textures.exists(key)) frames.push({ key: key });
        }
        if (!frames.length) continue;
        var animKey = SC.anim(id, clip);
        if (scene.anims.exists(animKey)) scene.anims.remove(animKey);
        scene.anims.create({
          key: animKey,
          frames: frames,
          frameRate: rates[clip] || 7,
          repeat: (clip === 'idle' || clip === 'talk') ? -1 : 0
        });
      }
    }
  }

  SC.Preload = Preload;
})();
