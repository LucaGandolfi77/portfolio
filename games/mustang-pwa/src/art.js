/*
 * Mustang PWA - artwork
 * Units and terrain props are sprites rendered in Blender (blender/build_sprites.py,
 * art/*.png). The vector drawings below remain as the fallback while the atlases
 * load, or if they cannot.
 */
(function (global) {
    "use strict";

    const MUSTANG = (global.MUSTANG = global.MUSTANG || {});
    const D = MUSTANG.data;

    const SHAPES = D.artShapes;

    const AXIS = {
        zero: { body: "#b8bcc4", wing: "#7d828c", trim: "#e04b3a" },
        fighter: { body: "#9aa3ad", wing: "#666e78", trim: "#e04b3a" },
        heavy: { body: "#8d9aa8", wing: "#5d6874", trim: "#c8ccd4" },
        jet: { body: "#c6ccd4", wing: "#8a919b", trim: "#e04b3a" },
        diver: { body: "#a8a094", wing: "#6f6a60", trim: "#e04b3a" },
        bomber: { body: "#98a0aa", wing: "#5f6771", trim: "#e04b3a" },
        ace: { body: "#d8dce2", wing: "#8b939d", trim: "#ff3b2f" },
        kamikaze: { body: "#b0b6be", wing: "#767d87", trim: "#e04b3a" },
        yashichi: { body: "#6fbf4a", wing: "#3f7a28", trim: "#e8f5d0" },
        charger: { body: "#7f8794", wing: "#565d68", trim: "#ff6a2c" },
        gunner: { body: "#c2a05a", wing: "#7d6634", trim: "#e04b3a" },
        splitter: { body: "#6f7a86", wing: "#454d58", trim: "#e0a63a" },
        flanker: { body: "#9aa6b4", wing: "#5c6773", trim: "#4ec9e0" },
        raider: { body: "#8f99a4", wing: "#59636f", trim: "#ffb347" },
        dart: { body: "#c9d0d8", wing: "#89929c", trim: "#ff6a4c" },
        warden: { body: "#b9aa74", wing: "#7b7047", trim: "#9be7ff" },
    };

    const ALLIED = {
        zero: { body: "#7f9fc4", wing: "#4a6b91", trim: "#e8eef6" },
        fighter: { body: "#6f93ba", wing: "#3f6188", trim: "#d94a3a" },
        heavy: { body: "#5f7f9e", wing: "#37536f", trim: "#d94a3a" },
        jet: { body: "#8fb0cf", wing: "#547695", trim: "#d94a3a" },
        diver: { body: "#6b8aa8", wing: "#3d5b78", trim: "#d94a3a" },
        bomber: { body: "#7e97b3", wing: "#456079", trim: "#d94a3a" },
        ace: { body: "#a8c4e0", wing: "#5c7fa6", trim: "#d94a3a" },
        kamikaze: { body: "#88a8c6", wing: "#4e6f8f", trim: "#d94a3a" },
        yashichi: { body: "#6fbf4a", wing: "#3f7a28", trim: "#e8f5d0" },
        charger: { body: "#6f93ba", wing: "#3f6188", trim: "#ff9a4c" },
        gunner: { body: "#c9b47a", wing: "#8a7444", trim: "#d94a3a" },
        splitter: { body: "#88a8c6", wing: "#4e6f8f", trim: "#e0a63a" },
        flanker: { body: "#a8c4e0", wing: "#5c7fa6", trim: "#7fe8f5" },
        raider: { body: "#8aa9c5", wing: "#506f8d", trim: "#ffd166" },
        dart: { body: "#b7d2e8", wing: "#728fae", trim: "#ff8c66" },
        warden: { body: "#c7b67c", wing: "#87774a", trim: "#9be7ff" },
    };

    const EARTH = {
        tank: { body: "#6b6f4a", dark: "#4a4d32", light: "#878b5e" },
        halftrack: { body: "#6f6a4c", dark: "#4b4732", light: "#8c8763" },
        truck: { body: "#6a6152", dark: "#474135", light: "#8b8171" },
        gun: { body: "#5f6346", dark: "#41452f", light: "#7c8059" },
        flak: { body: "#5a5e44", dark: "#3e412e", light: "#787c57" },
        radar: { body: "#6c6f5c", dark: "#494c3e", light: "#8a8d78" },
        sniper: { body: "#595d43", dark: "#3b3e2c", light: "#797d58" },
        bunker: { body: "#6a6658", dark: "#454236", light: "#8c8776" },
    };

    const STEEL = {
        ship: { body: "#5d6a76", dark: "#3b454e", light: "#7d8b98" },
        sub: { body: "#414c56", dark: "#2a323a", light: "#606d79" },
        patrol: { body: "#6a7682", dark: "#454e58", light: "#8b98a5" },
        tender: { body: "#596773", dark: "#37434c", light: "#82909d" },
    };

    const FALLBACK_SCHEME = { body: "#9aa0a8", wing: "#60666e", trim: "#d0d4da" };
    const schemeCache = {};

    function schemeFor(theatreId, unitId) {
        const key = theatreId + ":" + unitId;
        let hit = schemeCache[key];
        if (hit) return hit;
        const table = theatreId === "overlord" ? AXIS : ALLIED;
        hit = table[unitId] || FALLBACK_SCHEME;
        schemeCache[key] = hit;
        return hit;
    }

    function roundRect(ctx, x, y, w, h, r) {
        const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.lineTo(x + w - rr, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
        ctx.lineTo(x + w, y + h - rr);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        ctx.lineTo(x + rr, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
        ctx.lineTo(x, y + rr);
        ctx.quadraticCurveTo(x, y, x + rr, y);
        ctx.closePath();
    }

    function propeller(ctx, y, sp, time, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "rgba(235,240,248,0.55)";
        ctx.lineWidth = 1;
        const a = time * 26;
        for (let i = 0; i < 2; i++) {
            ctx.beginPath();
            ctx.ellipse(0, y, sp, sp * 0.18, a + i * Math.PI, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }

    /* ===== Low-poly enemy airframes =====
       The player and the world keep the curved, painted look. Every enemy
       aircraft is drawn as a small set of flat-shaded facets instead: one
       polygon per panel, each with its own constant shade. That is what makes
       the silhouette read as low-poly rather than as a smaller copy of the
       player's aircraft. The geometry is derived once per airframe from the
       same span/sweep/len numbers the detailed renderer uses, so a new shape
       costs a table row and nothing else. */
    const facetCache = {};
    const lowPolyPalette = {};

    function shadeHex(hex, factor) {
        const n = parseInt(hex.slice(1), 16);
        const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
        const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
        const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
        return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
    }

    function lowPolyScheme(c) {
        const key = c.body + "|" + c.wing + "|" + c.trim;
        let hit = lowPolyPalette[key];
        if (hit) return hit;
        hit = {
            body: c.body,
            bodyLight: shadeHex(c.body, 1.22),
            bodyDark: shadeHex(c.body, 0.72),
            wing: c.wing,
            wingLight: shadeHex(c.wing, 1.28),
            wingDark: shadeHex(c.wing, 0.7),
            trim: c.trim,
            canopy: shadeHex(c.trim, 1.35),
            engine: "#26292e",
        };
        lowPolyPalette[key] = hit;
        return hit;
    }

    function facetsFor(art, s) {
        if (facetCache[art]) return facetCache[art];
        const wingLead = -s.sweep;
        const wingTrail = s.len * 0.42;
        const facets = [];
        const tri = (a, b, cc, tone) => facets.push({ p: [a, b, cc], tone: tone });

        for (const side of [-1, 1]) {
            const wing = [
                [side * 1.6, wingLead],
                [side * s.span, wingLead + s.sweep * 0.8],
                [side * s.span, wingTrail],
                [side * 1.6, wingTrail - 1],
            ];
            facets.push({ p: wing, tone: "wing" });
            if (s.span > 12) {
                facets.push({
                    p: [
                        [side * 1.6, wingLead],
                        [side * s.span, wingLead + s.sweep * 0.8],
                        [side * s.span * 0.82, wingLead + s.sweep * 0.8 + 2.2],
                        [side * 1.6, wingLead + 2.2],
                    ],
                    tone: "wingLight",
                });
            }
            facets.push({
                p: [
                    [side * 1.4, s.len * 0.34],
                    [side * s.tail, s.len * 0.34 + 2],
                    [side * s.tail, s.len * 0.72],
                    [side * 1.4, s.len * 0.66],
                ],
                tone: "wingDark",
            });
        }

        tri([0, -s.len], [s.nose * 0.55, -s.len * 0.7], [-s.nose * 0.55, -s.len * 0.7], "bodyLight");
        facets.push({
            p: [[0, -s.len * 0.7], [-s.nose * 0.85, -s.len * 0.08], [0, -s.len * 0.02]],
            tone: "body",
        });
        facets.push({
            p: [[0, -s.len * 0.7], [s.nose * 0.85, -s.len * 0.08], [0, -s.len * 0.02]],
            tone: "bodyDark",
        });
        facets.push({
            p: [[0, -s.len * 0.02], [-s.nose * 0.85, -s.len * 0.08], [-s.nose * 0.78, s.len * 0.46], [0, s.len * 0.2]],
            tone: "body",
        });
        facets.push({
            p: [[0, -s.len * 0.02], [s.nose * 0.85, -s.len * 0.08], [s.nose * 0.78, s.len * 0.46], [0, s.len * 0.2]],
            tone: "bodyDark",
        });
        tri([0, s.len * 0.2], [-s.nose * 0.78, s.len * 0.46], [0, s.len * 0.78], "body");
        tri([0, s.len * 0.2], [s.nose * 0.78, s.len * 0.46], [0, s.len * 0.78], "bodyDark");
        tri([0, -s.len * 0.46], [s.nose * 0.44, -s.len * 0.17], [-s.nose * 0.44, -s.len * 0.17], "canopy");

        if (s.eng > 0) {
            const off = s.eng === 4 ? [-s.span * 0.62, -s.span * 0.22, s.span * 0.22, s.span * 0.62]
                : s.eng === 2 ? [-s.span * 0.42, s.span * 0.42]
                    : [0];
            for (const o of off) {
                facets.push({
                    p: [[o - 1.6, -s.len * 0.34], [o + 1.6, -s.len * 0.34], [o + 1.2, -s.len * 0.1], [o - 1.2, -s.len * 0.1]],
                    tone: "engine",
                });
            }
        }

        facetCache[art] = facets;
        return facets;
    }

    function lowPolyWarbird(ctx, art, x, y, angle, scale, c, time, alpha) {
        const s = SHAPES[art] || SHAPES.radial;
        const facets = facetsFor(art, s);
        const pal = lowPolyScheme(c);
        ctx.save();
        ctx.globalAlpha = alpha === undefined ? 1 : alpha;
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(scale, scale);

        if (s.prop) propeller(ctx, -s.len - 1, s.propSp, time, alpha === undefined ? 1 : alpha);

        for (const f of facets) {
            ctx.fillStyle = pal[f.tone] || pal.body;
            ctx.beginPath();
            const p = f.p;
            ctx.moveTo(p[0][0], p[0][1]);
            for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
            ctx.closePath();
            ctx.fill();
        }

        /* A single dark line down the spine gives the flat panels a
           centreline to read against, and costs one stroke per aircraft. */
        ctx.strokeStyle = "rgba(0,0,0,0.28)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -s.len * 0.7);
        ctx.lineTo(0, s.len * 0.7);
        ctx.stroke();
        ctx.restore();
    }

    /* The ring an aegis carries, and the bubble a shield ability puts around
       the player. Both are one stroke: the ability is readable without a
       second sprite. */
    function shieldRing(ctx, x, y, r, t, color, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha === undefined ? 0.8 : alpha;
        ctx.strokeStyle = color || "#7fe8f5";
        ctx.lineWidth = 2;
        ctx.beginPath();
        const sides = 6;
        for (let i = 0; i <= sides; i++) {
            const a = (i / sides) * Math.PI * 2 + t * 0.8;
            const px = x + Math.cos(a) * r;
            const py = y + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }

    function warbird(ctx, art, x, y, angle, scale, c, time, alpha) {
        const s = SHAPES[art] || SHAPES.radial;
        ctx.save();
        ctx.globalAlpha = alpha === undefined ? 1 : alpha;
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(scale, scale);

        if (s.prop) propeller(ctx, -s.len - 1, s.propSp, time, alpha === undefined ? 1 : alpha);

        ctx.fillStyle = c.wing;
        ctx.strokeStyle = c.dark || "rgba(0,0,0,0.45)";
        ctx.lineWidth = 0.7;

        const wingLead = -s.sweep;
        const wingTrail = s.len * 0.42;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * 2, wingLead);
            ctx.lineTo(side * s.span, wingLead + s.sweep * 0.8);
            ctx.lineTo(side * s.span, wingTrail);
            ctx.lineTo(side * 2, wingTrail - 1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(side * 1.5, s.len * 0.34);
            ctx.lineTo(side * s.tail, s.len * 0.34 + 2);
            ctx.lineTo(side * s.tail, s.len * 0.72);
            ctx.lineTo(side * 1.5, s.len * 0.66);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(side * 0.8, -s.len * 0.42);
            ctx.lineTo(side * 2.4, -s.len * 0.2);
            ctx.lineTo(side * 2.4, s.len * 0.5);
            ctx.lineTo(side * 0.8, s.len * 0.5);
            ctx.closePath();
            ctx.fillStyle = c.body;
            ctx.fill();
            ctx.fillStyle = c.wing;
        }

        ctx.fillStyle = c.body;
        ctx.beginPath();
        ctx.moveTo(0, -s.len);
        ctx.quadraticCurveTo(s.nose, -s.len * 0.55, s.nose * 0.85, -s.len * 0.1);
        ctx.lineTo(s.nose * 0.85, s.len * 0.45);
        ctx.quadraticCurveTo(s.nose * 0.6, s.len * 0.72, 0, s.len * 0.78);
        ctx.quadraticCurveTo(-s.nose * 0.6, s.len * 0.72, -s.nose * 0.85, s.len * 0.45);
        ctx.lineTo(-s.nose * 0.85, -s.len * 0.1);
        ctx.quadraticCurveTo(-s.nose, -s.len * 0.55, 0, -s.len);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = c.trim;
        ctx.lineWidth = 1.2;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * 0.9, -s.len * 0.38);
            ctx.lineTo(side * 0.9, s.len * 0.46);
            ctx.stroke();
        }

        const engCount = s.eng;
        if (engCount > 0) {
            const off = engCount === 4 ? [-s.span * 0.62, -s.span * 0.22, s.span * 0.22, s.span * 0.62]
                : engCount === 2 ? [-s.span * 0.42, s.span * 0.42]
                    : [0];
            ctx.fillStyle = c.dark || "#2a2a2a";
            for (const o of off) {
                ctx.beginPath();
                ctx.ellipse(o, -s.len * 0.22, 1.6 + s.nose * 0.18, s.nose * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.fillStyle = "rgba(200,225,245,0.85)";
        ctx.beginPath();
        ctx.ellipse(0, -s.len * 0.3, 1.7, s.len * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = c.trim;
        ctx.beginPath();
        ctx.arc(0, -s.len * 0.86, Math.max(1, s.nose * 0.3), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function tracks(ctx, w, h, col) {
        ctx.fillStyle = col;
        roundRect(ctx, -w / 2, -h / 2, w, h, 2.5);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.3)";
        ctx.lineWidth = 0.6;
        ctx.stroke();
    }

    function wheels(ctx, positions, r, col) {
        ctx.fillStyle = col;
        for (const p of positions) {
            ctx.beginPath();
            ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function groundSprite(ctx, art, x, y, facing, time, alpha) {
        const key = "ground/" + art;
        const f = frameOf(key);
        if (!f) return false;
        ctx.save();
        ctx.globalAlpha = alpha === undefined ? 1 : alpha;
        ctx.translate(x, y + 4);
        ctx.scale(facing < 0 ? -1.15 : 1.15, 1.15);
        stamp(ctx, key, f);
        const dish = art === "radar" && frameOf("ground/radar-dish");
        if (dish) {
            ctx.translate(3, -11);
            ctx.scale(Math.cos(time * 1.8) * 0.65 + 0.35 * Math.sign(Math.cos(time * 1.8) || 1), 1);
            stamp(ctx, "ground/radar-dish", dish);
        }
        ctx.restore();
        return true;
    }

    function groundUnit(ctx, art, x, y, facing, time, alpha) {
        if (groundSprite(ctx, art, x, y, facing, time, alpha)) return;
        const c = EARTH[art] || EARTH.tank;
        ctx.save();
        ctx.globalAlpha = alpha === undefined ? 1 : alpha;
        ctx.translate(x, y);
        if (facing < 0) ctx.scale(-1, 1);

        if (art === "tank") {
            tracks(ctx, 28, 6, c.dark);
            ctx.fillStyle = c.dark;
            roundRect(ctx, -14, 3, 28, 6, 2.5);
            ctx.fill();
            ctx.fillStyle = c.body;
            roundRect(ctx, -12, -6, 24, 11, 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.35)";
            ctx.lineWidth = 0.7;
            ctx.stroke();
            ctx.fillStyle = c.light;
            ctx.beginPath();
            ctx.arc(-1, -3, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = c.dark;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(2, -4);
            ctx.lineTo(17, -8);
            ctx.stroke();
        } else if (art === "truck") {
            wheels(ctx, [[-8, 5], [7, 5]], 2.6, c.dark);
            ctx.fillStyle = c.body;
            roundRect(ctx, -12, -4, 24, 8, 1.6);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.35)";
            ctx.lineWidth = 0.6;
            ctx.stroke();
            ctx.fillStyle = c.light;
            roundRect(ctx, 3, -6, 8, 8, 1.6);
            ctx.fill();
            ctx.fillStyle = "rgba(190,215,235,0.75)";
            roundRect(ctx, 5, -5, 5, 3, 1);
            ctx.fill();
        } else if (art === "gun") {
            wheels(ctx, [[-8, 4], [8, 4]], 3, c.dark);
            ctx.fillStyle = c.body;
            roundRect(ctx, -10, -4, 20, 7, 1.5);
            ctx.fill();
            ctx.strokeStyle = c.dark;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-4, -3);
            ctx.lineTo(-12, -7);
            ctx.moveTo(4, -3);
            ctx.lineTo(12, -7);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-1, -3);
            ctx.lineTo(14, -9);
            ctx.stroke();
        } else if (art === "flak") {
            wheels(ctx, [[-8, 5], [-3, 5], [4, 5], [9, 5]], 2.2, c.dark);
            ctx.fillStyle = c.body;
            roundRect(ctx, -11, -3, 22, 7, 1.5);
            ctx.fill();
            ctx.strokeStyle = c.dark;
            ctx.lineWidth = 2.4;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(0, -3);
            ctx.lineTo(6, -16);
            ctx.stroke();
            ctx.lineCap = "butt";
            ctx.fillStyle = c.light;
            ctx.beginPath();
            ctx.arc(0, -3, 3, 0, Math.PI * 2);
            ctx.fill();
        } else if (art === "radar") {
            ctx.fillStyle = c.dark;
            roundRect(ctx, -3, -8, 6, 16, 1.5);
            ctx.fill();
            ctx.strokeStyle = c.body;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-9, 8);
            ctx.lineTo(-2, -6);
            ctx.moveTo(9, 8);
            ctx.lineTo(2, -6);
            ctx.stroke();
            ctx.save();
            ctx.translate(0, -9);
            ctx.rotate(Math.sin(time * 1.4) * 0.5);
            ctx.fillStyle = c.light;
            ctx.beginPath();
            ctx.ellipse(0, 0, 8, 3.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (art === "sniper") {
            wheels(ctx, [[-10, 5], [10, 5]], 2.8, c.dark);
            ctx.fillStyle = c.body;
            roundRect(ctx, -12, -4, 24, 8, 1.8);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.35)";
            ctx.lineWidth = 0.7;
            ctx.stroke();
            ctx.fillStyle = c.light;
            roundRect(ctx, -5, -8, 10, 5, 1.2);
            ctx.fill();
            ctx.strokeStyle = c.dark;
            ctx.lineWidth = 2.6;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(0, -5);
            ctx.lineTo(23, -11);
            ctx.stroke();
            ctx.lineCap = "butt";
            ctx.fillStyle = c.light;
            roundRect(ctx, 20, -14, 5, 6, 1);
            ctx.fill();
        } else if (art === "bunker") {
            ctx.fillStyle = c.dark;
            roundRect(ctx, -17, -12, 34, 25, 4);
            ctx.fill();
            ctx.fillStyle = c.body;
            ctx.beginPath();
            ctx.moveTo(-14, -9);
            ctx.lineTo(14, -9);
            ctx.lineTo(17, 0);
            ctx.lineTo(14, 10);
            ctx.lineTo(-14, 10);
            ctx.lineTo(-17, 0);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.4)";
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.fillStyle = c.dark;
            roundRect(ctx, -10, -2.5, 20, 5, 1);
            ctx.fill();
            ctx.fillStyle = c.light;
            for (const px of [-12, 0, 12]) {
                ctx.beginPath();
                ctx.arc(px, 7, 1.4, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    function seaUnit(ctx, art, x, y, time, alpha) {
        const c = STEEL[art] || STEEL.ship;
        ctx.save();
        ctx.globalAlpha = alpha === undefined ? 1 : alpha;
        ctx.translate(x, y);
        ctx.strokeStyle = "rgba(0,0,0,0.4)";
        ctx.lineWidth = 0.7;

        const key = "sea/" + art;
        const f = frameOf(key);
        if (f) {
            // wake: churned water astern and two foam arms
            const long = art === "ship" ? 56 : art === "tender" ? 46 : art === "sub" ? 34 : 24;
            ctx.fillStyle = "rgba(220,238,250,0.07)";
            for (let i = 0; i < 6; i++) {
                const swell = Math.sin(time * 4 + i * 1.7);
                ctx.beginPath();
                ctx.ellipse(swell * 1.5, -long * (0.8 + i * 0.18), long * (0.12 + i * 0.025), long * 0.22, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.strokeStyle = "rgba(225,242,252,0.24)";
            ctx.lineWidth = 1.4;
            for (const side of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(side * long * 0.2, long * 0.55);
                ctx.quadraticCurveTo(side * long * 0.5, -long * 0.2, side * long * 0.7, -long * 1.5);
                ctx.stroke();
            }
            stamp(ctx, key, f);
            ctx.restore();
            return;
        }

        if (art === "ship") {
            ctx.fillStyle = "rgba(230,240,250,0.22)";
            ctx.beginPath();
            ctx.ellipse(0, 10, 24, 30, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = c.body;
            ctx.beginPath();
            ctx.moveTo(0, 58);
            ctx.lineTo(19, 30);
            ctx.lineTo(19, -40);
            ctx.lineTo(-19, -40);
            ctx.lineTo(-19, 30);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = c.dark;
            ctx.fillRect(-20, -42, 40, 6);
            ctx.fillStyle = c.light;
            ctx.fillRect(-9, -52, 18, 12);
            ctx.fillStyle = c.dark;
            ctx.beginPath();
            ctx.arc(-7, -54, 4, 0, Math.PI * 2);
            ctx.arc(7, -54, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = c.light;
            ctx.beginPath();
            ctx.arc(0, 24, 6, 0, Math.PI * 2);
            ctx.arc(0, 8, 6, 0, Math.PI * 2);
            ctx.fill();
        } else if (art === "sub") {
            ctx.fillStyle = "rgba(230,240,250,0.2)";
            ctx.beginPath();
            ctx.ellipse(0, 6, 16, 26, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = c.body;
            ctx.beginPath();
            ctx.ellipse(0, 0, 13, 27, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = c.light;
            roundRect(ctx, -4, -12, 8, 14, 2);
            ctx.fill();
            ctx.strokeStyle = c.dark;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, 27);
            ctx.lineTo(0, 34);
            ctx.moveTo(0, -27);
            ctx.lineTo(0, -34);
            ctx.stroke();
        } else if (art === "tender") {
            ctx.fillStyle = "rgba(230,240,250,0.2)";
            ctx.beginPath();
            ctx.ellipse(0, 16, 23, 34, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = c.body;
            ctx.beginPath();
            ctx.moveTo(0, 48);
            ctx.lineTo(17, 30);
            ctx.lineTo(17, -34);
            ctx.lineTo(-17, -34);
            ctx.lineTo(-17, 30);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = c.light;
            roundRect(ctx, -14, -30, 28, 62, 3);
            ctx.fill();
            ctx.strokeStyle = c.dark;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, -26);
            ctx.lineTo(0, 26);
            ctx.stroke();
            ctx.fillStyle = c.dark;
            roundRect(ctx, 7, -20, 9, 17, 1.5);
            ctx.fill();
            ctx.fillStyle = c.light;
            roundRect(ctx, 9, -18, 5, 6, 1);
            ctx.fill();
            ctx.fillStyle = c.dark;
            for (const py of [-9, 8]) {
                ctx.beginPath();
                ctx.moveTo(-10, py + 5);
                ctx.lineTo(-5, py);
                ctx.lineTo(-10, py - 5);
                ctx.closePath();
                ctx.fill();
            }
        } else {
            ctx.fillStyle = "rgba(230,240,250,0.22)";
            ctx.beginPath();
            ctx.ellipse(0, 12, 10, 18, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = c.body;
            ctx.beginPath();
            ctx.moveTo(0, 24);
            ctx.lineTo(8, 8);
            ctx.lineTo(7, -12);
            ctx.lineTo(-7, -12);
            ctx.lineTo(-8, 8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = c.light;
            roundRect(ctx, -5, -17, 10, 7, 1.5);
            ctx.fill();
            ctx.strokeStyle = c.light;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-4, -10);
            ctx.lineTo(-4, 22);
            ctx.moveTo(4, -10);
            ctx.lineTo(4, 22);
            ctx.stroke();
        }
        ctx.restore();
    }

    function hash01(n) {
        let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
        x ^= x >>> 13;
        x = Math.imul(x, 0xc2b2ae35);
        x ^= x >>> 16;
        return (x >>> 0) / 4294967296;
    }

    /* ===== Blender sprites ===== */
    const SPRITES = MUSTANG.sprites;
    const images = {};
    const tintCache = {};
    let spriteEpoch = 0;       // bumps when an atlas arrives: tile caches rebuild
    let theatreId = "overlord";

    if (SPRITES && global.Image && global.document) {
        for (const name of Object.keys(SPRITES.atlases)) {
            const img = new global.Image();
            img.onload = () => { images[name] = img; spriteEpoch++; };
            img.src = SPRITES.atlases[name];
        }
    }

    const TINTS = {
        flash: "rgba(255,255,255,0.78)",
        elite: "rgba(255,200,40,0.46)",
        enraged: "rgba(255,50,20,0.5)",
        shadow: "rgb(0,0,0)",
    };

    function frameOf(key) {
        const f = SPRITES && SPRITES.frames[key];
        return f && images[f[0]] ? f : null;
    }

    function tinted(key, f, tint) {
        const id = key + "|" + tint;
        if (tintCache[id]) return tintCache[id];
        const tile = makeCanvas(f[3], f[4]);
        const c = tile.getContext("2d");
        c.drawImage(images[f[0]], f[1], f[2], f[3], f[4], 0, 0, f[3], f[4]);
        c.globalCompositeOperation = "source-atop";
        c.fillStyle = TINTS[tint];
        c.fillRect(0, 0, f[3], f[4]);
        tintCache[id] = tile;
        return tile;
    }

    /* Draws a frame with its anchor on (0, 0). */
    function stamp(ctx, key, f, tint) {
        const k = 1 / SPRITES.ppu;
        const x = -f[5] * k, y = -f[6] * k, w = f[3] * k, h = f[4] * k;
        if (tint) ctx.drawImage(tinted(key, f, tint), x, y, w, h);
        else ctx.drawImage(images[f[0]], f[1], f[2], f[3], f[4], x, y, w, h);
    }

    function propDiscs(ctx, s, time) {
        if (!s.prop) return;
        const spots = [];
        if (s.eng >= 2) {
            for (const o of s.eng === 4 ? [0.24, 0.55] : [0.4]) {
                const y = -(s.sweep * 0.85 * (1 - o) + s.sweep * 0.05 * o + s.len * (s.eng === 4 ? 0.22 : 0.28)) - 1;
                spots.push([-s.span * o, y, s.span * 0.15], [s.span * o, y, s.span * 0.15]);
            }
        } else {
            spots.push([0, -s.len * 0.98, s.propSp * 0.85]);
        }
        ctx.fillStyle = "rgba(235,240,248,0.22)";
        ctx.strokeStyle = "rgba(250,250,255,0.6)";
        ctx.lineWidth = 0.7;
        for (const [x, y, r] of spots) {
            ctx.beginPath();
            ctx.ellipse(x, y, r, 1.3, 0, 0, Math.PI * 2);
            ctx.fill();
            const swing = Math.cos(time * 37 + x) * r;
            ctx.beginPath();
            ctx.moveTo(x - swing, y);
            ctx.lineTo(x + swing, y);
            ctx.stroke();
        }
    }

    /* An aircraft with its ground shadow. Returns false when there is no
       sprite yet, so the caller can fall back to the vector drawing. */
    function plane(ctx, key, shape, x, y, angle, scale, time, alpha, tint) {
        const f = frameOf(key);
        if (!f) return false;
        const a = alpha === undefined ? 1 : alpha;
        ctx.save();
        ctx.globalAlpha *= a * 0.24;
        ctx.translate(x + 13 * scale, y + 22 * scale);
        ctx.rotate(angle);
        ctx.scale(scale * 0.8, scale * 0.8);
        stamp(ctx, key, f, "shadow");
        ctx.restore();
        ctx.save();
        ctx.globalAlpha *= a;
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(scale, scale);
        stamp(ctx, key, f, tint);
        propDiscs(ctx, SHAPES[shape] || SHAPES.radial, time);
        ctx.restore();
        return true;
    }

    function setTheatre(id) { theatreId = id; }

    /* ===== Terrain props ===== */
    const SCENE_H = 768;
    const sceneCache = {};
    const WASH = { olive: 0.2, sepia: 0.48, night: 0.55, retro: 0.55 };

    function themeName(th) { return String(th.label || "olive").toLowerCase(); }

    function prop(c, name, x, y, scale) {
        const key = "prop/" + name;
        const f = frameOf(key);
        if (!f) return;
        c.save();
        c.translate(x, y);
        c.scale(scale || 1, scale || 1);
        stamp(c, key, f);
        c.restore();
    }

    /* A tall, vertically seamless strip of countryside (or jungle). */
    function landScene(th) {
        const key = theatreId + ":" + th.bg + ":" + _w;
        if (sceneCache[key]) return sceneCache[key];
        const tile = makeCanvas(_w, SCENE_H);
        const c = tile.getContext("2d");
        const pacific = theatreId === "rising";
        let seed = pacific ? 9001 : 117;
        const rnd = () => hash01(seed++);
        const wrap = (y, draw) => { for (const d of [-SCENE_H, 0, SCENE_H]) draw(y + d); };

        c.fillStyle = pacific ? "#3f6a34" : "#55702f";
        c.fillRect(0, 0, _w, SCENE_H);
        const patches = pacific ? ["#35602d", "#4a7438", "#2f5629"] : ["#4a6429", "#627c36", "#6d7a38"];
        for (let i = 0; i < 90; i++) {
            const x = rnd() * _w, y = rnd() * SCENE_H, r = 14 + rnd() * 34, col = patches[i % patches.length];
            wrap(y, (yy) => {
                c.fillStyle = col;
                c.globalAlpha = 0.6;
                c.beginPath();
                c.ellipse(x, yy, r, r * 0.65, 0, 0, Math.PI * 2);
                c.fill();
            });
        }
        c.globalAlpha = 1;

        // a winding dirt road, periodic over the strip
        const roadX = (y) => _w * (pacific ? 0.68 : 0.34) + Math.sin((y / SCENE_H) * Math.PI * 2) * 46
            + Math.sin((y / SCENE_H) * Math.PI * 6) * 12;
        for (const [width, col] of [[17, "#6e5c3a"], [12, "#a58f5e"]]) {
            c.strokeStyle = col;
            c.lineWidth = width;
            c.beginPath();
            for (let y = -8; y <= SCENE_H + 8; y += 8) c.lineTo(roadX(y), y);
            c.stroke();
        }

        const cellW = _w / 6, cellH = 64;
        const taken = {};
        const fields = pacific ? ["field2"] : ["field0", "field1", "field2"];
        for (let row = 1; row < SCENE_H / cellH; row += 2) {
            const col = Math.floor(rnd() * 5);
            const x = (col + 1) * cellW, y = (row + 0.5) * cellH;
            if (Math.abs(x - roadX(y)) < 44 || (pacific && rnd() < 0.5)) continue;
            prop(c, fields[Math.floor(rnd() * fields.length)], x, y, 1.15);
            taken[col + ":" + row] = taken[(col + 1) + ":" + row] = true;
        }
        const pool = pacific
            ? ["palm0", "palm1", "palm2", "palm0", "palm1", "palm2", "bush1", "bush2", "oak2", "oak2", "hut0", "rock0", "crater"]
            : ["oak0", "oak1", "oak0", "pine0", "pine1", "bush0", "bush1", "hedge", "house0", "house1", "barn", "haystack", "crater", "rock1"];
        for (let row = 0; row < SCENE_H / cellH; row++) {
            for (let col = 0; col < 6; col++) {
                const pick = rnd(), jx = rnd(), jy = rnd(), size = 0.85 + rnd() * 0.3;
                if (taken[col + ":" + row] || pick > 0.72) continue;
                const x = (col + 0.2 + jx * 0.6) * cellW;
                const y = (row + 0.2 + jy * 0.6) * cellH;
                if (Math.abs(x - roadX(y)) < 22) continue;
                let name = pool[Math.floor((pick / 0.72) * pool.length)];
                if (!pacific && row === 5 && col === 4) name = "church";
                wrap(y, (yy) => {
                    prop(c, name, x, yy, size);
                    if (/^(oak|pine|palm)/.test(name)) prop(c, name, x + 13, yy + 9, size * 0.72);
                });
            }
        }

        // keep the ground quieter than the things that shoot, and follow the theme
        c.globalAlpha = WASH[themeName(th)] === undefined ? 0.25 : WASH[themeName(th)];
        c.fillStyle = th.land;
        c.fillRect(0, 0, _w, SCENE_H);
        c.globalAlpha = 1;
        sceneCache[key] = tile;
        return tile;
    }

    const reefCache = {};

    function reefScene(th) {
        const key = th.bg + ":" + _w;
        if (reefCache[key]) return reefCache[key];
        const tile = makeCanvas(_w, SCENE_H);
        const c = tile.getContext("2d");
        for (const [x, y, s] of [[40, 90, 1.1], [352, 300, 0.9], [96, 520, 0.7], [310, 660, 1.2]]) {
            const px = (x / 400) * _w;
            c.fillStyle = "rgba(150,215,210,0.045)";
            for (let i = 0; i < 7; i++) {          // an irregular shallow, not a disc
                c.beginPath();
                c.ellipse(px + (hash01(x + i) - 0.5) * 34 * s, y + (hash01(y + i * 9) - 0.5) * 22 * s,
                    (12 + hash01(i + x) * 12) * s, (8 + hash01(i + y) * 8) * s, 0, 0, Math.PI * 2);
                c.fill();
            }
            c.globalAlpha = 0.75;
            prop(c, "reef", px, y, s);
            c.globalAlpha = 1;
        }
        reefCache[key] = tile;
        return tile;
    }

    let sceneEpoch = 0;

    function freshScenes() {
        if (sceneEpoch === spriteEpoch) return;
        sceneEpoch = spriteEpoch;
        for (const k of Object.keys(sceneCache)) delete sceneCache[k];
        for (const k of Object.keys(reefCache)) delete reefCache[k];
    }

    const mod = (n, m) => ((n % m) + m) % m;

    function drawSea(ctx, y0, y1, scroll, t, th, anchor) {
        const at = anchor === undefined ? scroll * 0.35 : anchor;
        ctx.drawImage(waterGradient(th), 0, y0, _w, y1 - y0);
        blitTile(ctx, seaTile(th), SEA_TILE_H, y0, y1, mod(at + t * 6, SEA_TILE_H));
        freshScenes();
        if (frameOf("prop/reef")) blitTile(ctx, reefScene(th), SCENE_H, y0, y1, mod(at, SCENE_H));
    }

    /* `bottom` is the unclipped lower edge of the strip: props hang from it. */
    function drawBeach(ctx, y0, y1, th, bottom) {
        ctx.fillStyle = th.sand;
        ctx.fillRect(0, y0, configW(), y1 - y0);
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(0, y0, configW(), 3);
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        for (let x = 0; x < configW(); x += 9) {
            ctx.fillRect(x, y1 - 3 - Math.floor(hash01(x * 7919) * 5), 5, 3);
        }
        if (bottom === undefined || !frameOf("prop/hedgehog")) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y0, configW(), y1 - y0);
        ctx.clip();
        const names = theatreId === "rising"
            ? ["palm0", "rock0", "sandbags", "palm1", "hedgehog", "palm2"]
            : ["hedgehog", "rock0", "sandbags", "hedgehog", "rock1", "crater"];
        for (let row = 0; row < 8; row++) {
            const y = bottom - 28 - row * 52;
            if (y < y0 - 30 || y > y1 + 30) continue;
            for (let i = 0; i < 3; i++) {
                const n = row * 31 + i * 7;
                prop(ctx, names[Math.floor(hash01(n) * names.length)],
                    (i + 0.2 + hash01(n + 1) * 0.6) * (configW() / 3), y, 0.9);
            }
        }
        ctx.restore();
    }

    function drawLand(ctx, y0, y1, scroll, t, th, anchor) {
        const at = anchor === undefined ? scroll : anchor;
        ctx.fillStyle = th.land;
        ctx.fillRect(0, y0, _w, y1 - y0);
        freshScenes();
        if (frameOf("prop/oak0")) {
            blitTile(ctx, landScene(th), SCENE_H, y0, y1, mod(Math.round(at), SCENE_H));
            return;
        }
        blitTile(ctx, landTile(th), LAND_TILE_H, y0, y1, mod(at, LAND_TILE_H));
        blitTile(ctx, rowsTile(), ROW_TILE_H, y0, y1, mod(at, ROW_TILE_H));
    }

    let _w = MUSTANG.data.config.canvasWidth;
    function configW() { return _w; }
    function setWidth(w) { _w = w; }

    /* ===== Offscreen tile cache ===== */
    let seaTileCache = null;
    let seaTileTheme = null;
    let landTileCache = null;
    let landTileTheme = null;
    const glowCache = {};

    const ROW_TILE_H = 52;

    const SEA_TILE_H = 44;
    const SEA_ROW = 22;
    const LAND_TILE_H = 68;
    const LAND_CELL = 34;

    function makeCanvas(w, h) {
        const c = global.document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c;
    }

    const gradCache = {};

    function waterGradient(th) {
        if (gradCache[th.bg]) return gradCache[th.bg];
        const strip = makeCanvas(1, 64);
        const c = strip.getContext("2d");
        const g = c.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, th.waterDeep);
        g.addColorStop(1, th.water);
        c.fillStyle = g;
        c.fillRect(0, 0, 1, 64);
        gradCache[th.bg] = strip;
        return strip;
    }

    function seaTile(th) {
        if (seaTileCache && seaTileTheme === th) return seaTileCache;
        const tile = makeCanvas(_w, SEA_TILE_H);
        const c = tile.getContext("2d");
        c.strokeStyle = th.foam;
        c.globalAlpha = 0.22;
        c.lineWidth = 1;
        for (let y = 0; y < SEA_TILE_H; y += SEA_ROW) {
            c.beginPath();
            for (let x = -10; x <= _w + 10; x += 11) {
                const phase = ((y / SEA_ROW) % 2) * Math.PI;
                const w2 = Math.sin(x * 0.09 + phase) * 3.2;
                if (x === -10) c.moveTo(x, y + w2);
                else c.lineTo(x, y + w2);
            }
            c.stroke();
        }
        seaTileCache = tile;
        seaTileTheme = th;
        return tile;
    }

    let rowsTileCache = null;

    function rowsTile() {
        if (rowsTileCache) return rowsTileCache;
        const tile = makeCanvas(_w, ROW_TILE_H);
        const c = tile.getContext("2d");
        c.strokeStyle = "rgba(255,255,255,0.07)";
        c.lineWidth = 1;
        for (let y = 0; y < ROW_TILE_H; y += 26) {
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(_w, y);
            c.stroke();
        }
        rowsTileCache = tile;
        return tile;
    }

    function landTile(th) {
        if (landTileCache && landTileTheme === th) return landTileCache;
        const tile = makeCanvas(_w, LAND_TILE_H);
        const c = tile.getContext("2d");
        c.fillStyle = th.landDark;
        for (let cy = 0; cy < LAND_TILE_H; cy += LAND_CELL) {
            for (let cx = 0; cx < _w; cx += LAND_CELL) {
                const h = hash01((cx / LAND_CELL) * 7349 + (cy / LAND_CELL) * 9176);
                if (h > 0.62) {
                    const w = LAND_CELL * (0.4 + h * 0.5);
                    const hh = LAND_CELL * (0.28 + hash01(cx * 131 + cy * 17) * 0.34);
                    c.fillRect(cx + 3, cy + 3, w, hh);
                }
            }
        }
        c.strokeStyle = "rgba(0,0,0,0.1)";
        c.lineWidth = 1;
        for (let x = 0; x <= _w; x += 68) {
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x, LAND_TILE_H);
            c.stroke();
        }
        landTileCache = tile;
        landTileTheme = th;
        return tile;
    }

    function blitTile(ctx, tile, tileH, y0, y1, offset) {
        let y = Math.floor((y0 - offset) / tileH) * tileH + offset;
        while (y < y1) {
            const top = Math.max(y0, y);
            const bottom = Math.min(y1, y + tileH);
            if (bottom > top) {
                ctx.drawImage(tile, 0, top - y, _w, bottom - top, 0, top, _w, bottom - top);
            }
            y += tileH;
        }
    }

    function glowSprite(color) {
        if (glowCache[color]) return glowCache[color];
        const size = 32;
        const tile = makeCanvas(size, size);
        const c = tile.getContext("2d");
        const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0, color);
        g.addColorStop(0.35, color);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.globalAlpha = 0.85;
        c.fillStyle = g;
        c.fillRect(0, 0, size, size);
        glowCache[color] = tile;
        return tile;
    }

    function glow(ctx, x, y, r, color) {
        const s = glowSprite(color);
        ctx.drawImage(s, x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    }

    function powCrate(ctx, kind, x, y, rot, th, pulse) {
        const def = MUSTANG.data.powerups[kind] || MUSTANG.data.powerups.red;
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = "rgba(235,240,248,0.7)";
        ctx.lineWidth = 1;
        const sway = Math.sin(rot * 1.6) * 7;
        ctx.beginPath();
        ctx.moveTo(-7, -8);
        ctx.lineTo(-7, -18);
        ctx.moveTo(7, -8);
        ctx.lineTo(7, -18);
        ctx.stroke();
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.ellipse(0, -20, 13, 8 + Math.sin(pulse * 3) * 1.2, 0, Math.PI, 0);
        ctx.fill();

        ctx.rotate(Math.sin(pulse * 2.2) * 0.16);
        const s = 1 + Math.sin(pulse * 5) * 0.06;
        ctx.scale(s, s);
        ctx.fillStyle = def.color;
        roundRect(ctx, -10, -10, 20, 20, 3);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-8, -8);
        ctx.lineTo(8, 8);
        ctx.stroke();
        ctx.fillStyle = def.text;
        ctx.font = "bold 13px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(def.mark, 0, 2);
        ctx.restore();
        ctx.textBaseline = "alphabetic";
    }

    function medal(ctx, x, y, rot, color) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(rot * 2) * 0.2);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
            const r = i % 2 === 0 ? 9 : 4;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    MUSTANG.art = {
        plane: plane,
        setTheatre: setTheatre,
        warbird: warbird,
        lowPolyWarbird: lowPolyWarbird,
        shieldRing: shieldRing,
        groundUnit: groundUnit,
        seaUnit: seaUnit,
        drawSea: drawSea,
        drawBeach: drawBeach,
        drawLand: drawLand,
        powCrate: powCrate,
        medal: medal,
        glow: glow,
        roundRect: roundRect,
        schemeFor: schemeFor,
        setWidth: setWidth,
    };
})(typeof window !== "undefined" ? window : globalThis);