"""Generate the Casa Meridiana watch collection with Blender 5.3.

Run:
  blender --background --python projects/casa-meridiana/blender/build_collection.py
  blender --background --python projects/casa-meridiana/blender/build_collection.py -- --only abisso-300

Outputs one GLB per watch in models3d/ and a transparent 3/4 render per watch in
renders/cards/. All watches, names and emblems are original fiction.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)
from lib_watch import WatchScene  # noqa: E402

MODELS_DIR = os.path.join(ROOT, 'models3d')
CARDS_DIR = os.path.join(ROOT, 'renders', 'cards')

DIGIT_SEGMENTS = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
    '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd', ':': ':'
}

WATCHES = [
    {
        'id': 'abisso-300', 'name': 'Abisso 300', 'kind': 'dive', 'R': 1.04, 'thickness': 0.44,
        'case_color': '#b9c1cb', 'bezel_color': '#123b4c', 'bezel_style': 'dive',
        'dial_color': '#0b2c3a', 'accent': '#ff7a3d', 'marker_color': '#e8f5f7',
        'strap': 'rubber', 'strap_color': '#0b1116', 'strap_accent': '#1b6a7c', 'strap_w': 0.60,
        'markers': 'lume_bar', 'date': True, 'hand_scale': 0.95, 'bracelet': False
    },
    {
        'id': 'pista-62', 'name': 'Pista 62', 'kind': 'chrono', 'R': 1.0, 'thickness': 0.42,
        'case_color': '#c2c7ce', 'bezel_color': '#1d2126', 'bezel_style': 'tachymeter',
        'dial_color': '#efe7d6', 'accent': '#c7332c', 'marker_color': '#20252c',
        'strap': 'leather', 'strap_color': '#4a2a19', 'strap_accent': '#d6b25e', 'strap_w': 0.58,
        'markers': 'batons', 'date': False, 'hand_scale': 0.94, 'bracelet': False,
        'chrono': True, 'done': True
    },
    {
        'id': 'meridiano-24', 'name': 'Meridiano 24', 'kind': 'gmt', 'R': 1.0, 'thickness': 0.40,
        'case_color': '#c5cad1', 'bezel_color': '#173a6b', 'bezel_style': 'gmt',
        'dial_color': '#12335f', 'accent': '#ff8a3d', 'marker_color': '#eef2f8',
        'strap': 'bracelet', 'strap_color': '#c5cad1', 'strap_accent': '#e3e8ef', 'strap_w': 0.56,
        'markers': 'dots', 'date': True, 'gmt_hand': True, 'hand_scale': 0.95, 'bracelet': True
    },
    {
        'id': 'selene', 'name': 'Selene', 'kind': 'moon', 'R': 0.94, 'thickness': 0.34,
        'case_color': '#d6af72', 'bezel_color': '#ead8b2', 'bezel_style': 'coin',
        'dial_color': '#10254d', 'accent': '#f1dfaa', 'marker_color': '#f1dfaa',
        'strap': 'leather', 'strap_color': '#182e57', 'strap_accent': '#d6b25e', 'strap_w': 0.52,
        'markers': 'diamonds', 'date': False, 'moon_dial': True, 'hand_scale': 0.92, 'bracelet': False
    },
    {
        'id': 'annuario', 'name': 'Annuario', 'kind': 'perpetual', 'R': 0.98, 'thickness': 0.38,
        'case_color': '#d4a85d', 'bezel_color': '#ead8b2', 'bezel_style': 'thin',
        'dial_color': '#efe4c9', 'accent': '#8b5a2b', 'marker_color': '#6e4a23',
        'strap': 'leather', 'strap_color': '#4d2c1c', 'strap_accent': '#d6b25e', 'strap_w': 0.55,
        'markers': 'romans', 'date': False, 'perpetual_dial': True, 'hand_scale': 0.88, 'bracelet': False
    },
    {
        'id': 'regolatore-60', 'name': 'Regolatore 60', 'kind': 'skeleton', 'R': 1.0, 'thickness': 0.44,
        'case_color': '#2b2f36', 'bezel_color': '#c9a44a', 'bezel_style': 'coin',
        'dial_color': '#14171c', 'accent': '#6ec8ff', 'marker_color': '#e7d9b3',
        'strap': 'rubber', 'strap_color': '#101216', 'strap_accent': '#2b3038', 'strap_w': 0.58,
        'markers': 'skeleton', 'date': False, 'regulator': True, 'skeleton_dial': True, 'hand_scale': 0.90, 'bracelet': False
    },
    {
        'id': 'rotta-9', 'name': 'Rotta 9', 'kind': 'pilot', 'R': 1.05, 'thickness': 0.40,
        'case_color': '#b8bdc4', 'bezel_color': '#23272d', 'bezel_style': 'slide',
        'dial_color': '#171b21', 'accent': '#f1e7c8', 'marker_color': '#f3ead3',
        'strap': 'leather', 'strap_color': '#54311e', 'strap_accent': '#d6b25e', 'strap_w': 0.60,
        'markers': 'lume_bar', 'date': True, 'utc_dial': True, 'hand_scale': 0.97, 'bracelet': False
    },
    {
        'id': 'quarzo-84', 'name': 'Quarzo 84', 'kind': 'digital', 'R': 0.98, 'thickness': 0.42,
        'case_color': '#2e3339', 'bezel_color': '#4b525a', 'bezel_style': 'digital',
        'dial_color': '#1b2a1e', 'accent': '#77e6c0', 'marker_color': '#b9e8c8',
        'strap': 'resin', 'strap_color': '#22262b', 'strap_accent': '#77e6c0', 'strap_w': 0.90,
        'markers': 'none', 'date': False, 'digital': True, 'hand_scale': 1.0, 'bracelet': False
    },
    {
        'id': 'esploratore-43', 'name': 'Esploratore 43', 'kind': 'field', 'R': 1.0, 'thickness': 0.38,
        'case_color': '#8f7443', 'bezel_color': '#6f5a39', 'bezel_style': 'compass',
        'dial_color': '#15191a', 'accent': '#9fe8b8', 'marker_color': '#e9efd9',
        'strap': 'nato', 'strap_color': '#5d6648', 'strap_accent': '#242a22', 'strap_w': 0.58,
        'markers': 'lume_big', 'date': True, 'hand_scale': 0.95, 'bracelet': False
    },
    {
        'id': 'solare', 'name': 'Solare', 'kind': 'solar', 'R': 0.93, 'thickness': 0.32,
        'case_color': '#c9c6bd', 'bezel_color': '#e9dfc4', 'bezel_style': 'thin',
        'dial_color': '#f1e8d0', 'accent': '#235d7c', 'marker_color': '#28465c',
        'strap': 'leather', 'strap_color': '#274b69', 'strap_accent': '#d6b25e', 'strap_w': 0.52,
        'markers': 'batons', 'date': True, 'small_seconds': True, 'solar_dial': True, 'hand_scale': 0.92, 'bracelet': False
    },
    {
        'id': 'notturno-00', 'name': 'Notturno 00', 'kind': 'pocket', 'R': 1.12, 'thickness': 0.42,
        'case_color': '#b88f45', 'bezel_color': '#d9b45f', 'bezel_style': 'coin',
        'dial_color': '#0b1730', 'accent': '#f1d48a', 'marker_color': '#f2ddaa',
        'strap': 'pocket', 'strap_color': '#0b1730', 'strap_accent': '#d9b45f', 'strap_w': 0.62,
        'markers': 'diamonds', 'date': False, 'moon_dial': True, 'star_dial': True, 'pocket': True,
        'hand_scale': 0.94, 'bracelet': False, 'hidden': True
    }
]


def setup_materials(ws, cfg):
    ws.mat('CaseMetal', cfg['case_color'], metal=0.9, rough=0.26)
    ws.mat('CaseAccent', cfg.get('bezel_color', cfg['case_color']), metal=0.85, rough=0.28)
    ws.mat('Bezel', cfg['bezel_color'], metal=cfg.get('bezel_metal', 0.72), rough=0.34)
    ws.mat('BezelScale', '#f1ead9', metal=0.2, rough=0.35)
    ws.mat('Dial', cfg['dial_color'], metal=cfg.get('dial_metal', 0.28), rough=0.38)
    ws.mat('DialAccent', cfg['accent'], metal=0.55, rough=0.3)
    ws.mat('Markers', cfg['marker_color'], metal=0.78, rough=0.22)
    ws.mat('Lume', '#dcf7e5', rough=0.3, emission='#8ff7d2', emission_strength=0.35)
    ws.mat('Hands', cfg.get('marker_color', '#e8dfc8'), metal=0.85, rough=0.2)
    ws.mat('SecondHand', cfg['accent'], metal=0.45, rough=0.28)
    ws.mat('Strap', cfg['strap_color'], rough=cfg.get('strap_rough', 0.68), metal=cfg.get('strap_metal', 0.0))
    ws.mat('StrapAccent', cfg.get('strap_accent', '#d8b56a'), rough=0.45, metal=0.35)
    ws.mat('Stitch', '#e8dcc0', rough=0.8)
    ws.mat('Glass', '#cfe9ff', rough=0.03, alpha=0.15)
    ws.mat('Movement', '#2b2e35', metal=0.8, rough=0.34)
    ws.mat('Gold', '#d2a84a', metal=0.9, rough=0.24)
    ws.mat('Copper', '#b46a3c', metal=0.85, rough=0.3)
    ws.mat('Black', '#0b0c0e', rough=0.6)
    ws.mat('LCD', '#22381f', rough=0.16, metal=0.1)
    ws.mat('LCDInk', '#a9e56b', rough=0.25, emission='#7fe04c', emission_strength=0.6)
    ws.mat('Moon', '#f2e2a8', rough=0.42, emission='#f2e2a8', emission_strength=0.18)
    ws.mat('Button', cfg['accent'], rough=0.35, metal=0.25)
    ws.mat('Star', '#f7e6b0', rough=0.4, emission='#f7e6b0', emission_strength=0.35)


def add_case(ws, cfg, R):
    t = cfg.get('thickness', 0.4)
    back = -t
    # Side/body shell (hollow at the back so the caseback can open).
    profile = [
        (R * 0.77, back + 0.09), (R * 0.90, back + 0.05), (R * 0.985, back + 0.16),
        (R, back + 0.30), (R, 0.06), (R * 0.94, 0.13), (R * 0.84, 0.14), (R * 0.82, 0.055)
    ]
    ws.add_lathe('Case', profile, 'CaseMetal', 'Root', segments=56)
    # Rehaut / inner ring.
    ws.add_lathe('Rehaut', [(R * 0.80, 0.055), (R * 0.825, 0.12), (R * 0.88, 0.13), (R * 0.88, 0.07), (R * 0.82, 0.04)], 'CaseAccent', 'Root', segments=56)
    # Caseback pivot (separate so the viewer can open it).
    ws.add_empty('Caseback', (0, 0, back), 'Root')
    cb = [
        (R * 0.40, back - 0.035), (R * 0.55, back - 0.045), (R * 0.77, back - 0.02),
        (R * 0.80, back + 0.05), (R * 0.77, back + 0.085), (R * 0.40, back + 0.06),
        (R * 0.40, back - 0.035)
    ]
    ws.add_lathe('CasebackPlate', cb, 'CaseMetal', 'Caseback', origin_face=(0, 0, back), segments=48)
    ws.add_ring_flat('CasebackGlassRim', 0, 0, R * 0.36, R * 0.52, back - 0.052, 'CaseAccent', 'Caseback', origin_face=(0, 0, back), segments=36)
    ws.add_disc('CasebackGlass', 0, 0, back - 0.056, R * 0.40, 'Glass', 'Caseback', origin_face=(0, 0, back), segments=32)
    # Lugs.
    for su in (-1, 1):
        for sv in (-1, 1):
            ws.add_box('Lug_%d_%d' % (su, sv), su * R * 0.48, sv * (R + 0.08), back + 0.14, 0.13, 0.26, 0.17, 'CaseMetal', 'Root', rot=sv * 0.08)
    # Movement inside the back.
    ws.add_disc('MovementPlate', 0, 0, back + 0.12, R * 0.76, 'Movement', 'Root', origin_face=(0, 0, back + 0.12), segments=40)
    ws.add_gear('RotorGear', 0, 0, back + 0.155, R * 0.24, 18, 'Gold', 'Root', hub_material='Copper')
    ws.add_box('RotorArm', R * 0.18, -R * 0.12, back + 0.19, R * 0.56, R * 0.10, 0.025, 'Gold', 'Root', rot=-0.55)
    ws.add_disc('RotorWeight', R * 0.45, -R * 0.27, back + 0.195, R * 0.15, 'Gold', 'Root', origin_face=(R * 0.45, -R * 0.27, back + 0.195), segments=20)
    ws.add_gear('GearA', R * 0.36, R * 0.26, back + 0.15, R * 0.15, 14, 'Copper', 'Root', hub_material='Gold')
    ws.add_gear('GearB', -R * 0.36, R * 0.22, back + 0.15, R * 0.12, 12, 'Copper', 'Root', hub_material='Gold')
    # Balance wheel (pivot for the viewer).
    ws.add_empty('Balance', (R * 0.33, -R * 0.28, back + 0.17), 'Root')
    ws.add_torus_flat('BalanceWheel', R * 0.33, -R * 0.28, back + 0.185, R * 0.14, 0.028, 'Gold', 'Balance', origin_face=(R * 0.33, -R * 0.28, back + 0.17), seg_major=28, seg_minor=8)
    ws.add_box('BalanceBridge', R * 0.33, -R * 0.28, back + 0.205, R * 0.28, 0.055, 0.035, 'CaseMetal', 'Balance', origin_face=(R * 0.33, -R * 0.28, back + 0.17))
    ws.add_disc('BalanceHub', R * 0.33, -R * 0.28, back + 0.215, 0.055, 'Copper', 'Balance', origin_face=(R * 0.33, -R * 0.28, back + 0.17), segments=16)


def add_bezel(ws, cfg, R):
    style = cfg.get('bezel_style', 'thin')
    ws.add_empty('Bezel', (0, 0, 0), 'Root')
    if style == 'thin':
        prof = [(R * 0.83, 0.06), (R * 0.855, 0.15), (R * 0.965, 0.16), (R * 0.985, 0.10), (R * 0.94, 0.05), (R * 0.83, 0.045)]
        ws.add_lathe('BezelRing', prof, 'Bezel', 'Bezel', segments=56)
        for i in range(8):
            a = math.radians(i * 45 + 22.5)
            ws.add_box('BezelScrew%d' % i, math.cos(a) * R * 0.91, math.sin(a) * R * 0.91, 0.166, 0.055, 0.055, 0.02, 'CaseMetal', 'Bezel', rot=a)
        return
    if style == 'digital':
        return
    prof = [
        (R * 0.82, 0.055), (R * 0.84, 0.17), (R * 0.965, 0.185), (R * 1.015, 0.12),
        (R * 1.01, 0.035), (R * 0.97, 0.005), (R * 0.86, 0.01)
    ]
    ws.add_lathe('BezelRing', prof, 'Bezel', 'Bezel', segments=64)
    # Grip notches around the outer edge.
    for i in range(36):
        a = 2 * math.pi * i / 36
        ws.add_box('BezelGrip%d' % i, math.cos(a) * R * 1.005, math.sin(a) * R * 1.005, 0.075, 0.045, 0.075, 0.085, 'Bezel', 'Bezel', rot=a + math.pi / 2)
    if style in ('dive', 'tachymeter', 'gmt', 'slide'):
        count = 24 if style == 'gmt' else 60
        for i in range(count):
            a = 2 * math.pi * i / count
            major = (i % (count // 12 if count % 12 == 0 else 5) == 0) if count == 60 else (i % 2 == 0)
            length = 0.11 if major else 0.065
            rr = R * 0.93 - length * 0.15
            ws.add_box('BezelTick%d' % i, math.cos(a) * rr, math.sin(a) * rr, 0.195,
                       length, 0.022 if not major else 0.034, 0.012, 'BezelScale', 'Bezel', rot=a)
        # 12 o'clock triangle / pip.
        ws.add_box('BezelPip', 0, R * 0.93, 0.20, 0.10, 0.12, 0.016, 'Lume' if style == 'dive' else 'BezelScale', 'Bezel')
    elif style == 'compass':
        for i, label in enumerate(['N', 'E', 'S', 'W']):
            a = math.radians(90 - i * 90)
            ws.add_box('Compass_%s' % label, math.cos(a) * R * 0.93, math.sin(a) * R * 0.93, 0.195,
                       0.07, 0.17 if label == 'N' else 0.12, 0.016, 'Lume' if label == 'N' else 'BezelScale', 'Bezel', rot=a - math.pi / 2)
            a2 = a + math.pi / 4
            ws.add_box('CompassTick%d' % i, math.cos(a2) * R * 0.93, math.sin(a2) * R * 0.93, 0.195,
                       0.035, 0.10, 0.012, 'BezelScale', 'Bezel', rot=a2)
    elif style == 'coin':
        for i in range(48):
            a = 2 * math.pi * i / 48
            ws.add_box('CoinEdge%d' % i, math.cos(a) * R * 1.008, math.sin(a) * R * 1.008, 0.11,
                       0.045, 0.05, 0.11, 'Bezel', 'Bezel', rot=a + math.pi / 2)


def add_markers(ws, cfg, R):
    dr = R * 0.80
    style = cfg.get('markers', 'bar')
    if style == 'none':
        return
    for i in range(12):
        th = math.radians(90 - i * 30)
        cu, cv = math.cos(th) * dr * 0.84, math.sin(th) * dr * 0.84
        rot = th - math.pi / 2
        if style in ('lume_bar', 'lume_big', 'batons'):
            if style == 'lume_big':
                w, l = 0.075, 0.19
            elif style == 'batons':
                w, l = 0.045, 0.16
            else:
                w, l = 0.055, 0.16
            if i == 0:
                ws.add_box('Marker12', 0, dr * 0.82, 0.048, 0.13, 0.18, 0.02, 'Markers', 'Root')
                ws.add_box('Marker12Lume', 0, dr * 0.82, 0.06, 0.075, 0.13, 0.016, 'Lume', 'Root')
            else:
                ws.add_box('Marker%d' % i, cu, cv, 0.048, w, l, 0.018, 'Markers', 'Root', rot=rot)
                if style in ('lume_bar', 'lume_big'):
                    ws.add_box('MarkerLume%d' % i, cu, cv, 0.06, w * 0.55, l * 0.78, 0.014, 'Lume', 'Root', rot=rot)
                else:
                    ws.add_disc('MarkerDot%d' % i, cu + math.cos(th) * l * 0.35, cv + math.sin(th) * l * 0.35, 0.061, 0.022, 'Lume', 'Root', segments=10)
        elif style == 'dots':
            ws.add_disc('Marker%d' % i, cu, cv, 0.049, 0.04, 'Markers', 'Root', segments=12)
            ws.add_disc('MarkerLume%d' % i, cu, cv, 0.058, 0.023, 'Lume', 'Root', segments=10)
            if i == 0:
                ws.add_disc('Marker12', 0, dr * 0.84, 0.049, 0.06, 'Markers', 'Root', segments=14)
        elif style == 'diamonds':
            ws.add_box('Marker%d' % i, cu, cv, 0.049, 0.075, 0.075, 0.022, 'Markers', 'Root', rot=math.pi / 4)
            ws.add_box('MarkerLume%d' % i, cu, cv, 0.062, 0.035, 0.035, 0.012, 'Lume', 'Root', rot=math.pi / 4)
        elif style == 'romans':
            ws.add_box('Marker%d' % i, cu, cv, 0.049, 0.04, 0.14 if i % 3 else 0.17, 0.018, 'Markers', 'Root', rot=rot)
            ws.add_disc('MarkerStud%d' % i, cu, cv, 0.06, 0.018, 'Gold', 'Root', segments=10)
        elif style == 'skeleton':
            ws.add_box('Marker%d' % i, math.cos(th) * dr * 0.95, math.sin(th) * dr * 0.95, 0.087, 0.035, 0.10, 0.018, 'Markers', 'Root', rot=rot)
    # Minute/5-minute dots on some styles.
    if style in ('bar', 'lume_bar', 'lume_big', 'batons', 'dots'):
        for i in range(12):
            th = math.radians(90 - i * 30)
            if i % 3 != 0 or True:
                ws.add_disc('MinuteDot%d' % i, math.cos(th) * dr * 0.96, math.sin(th) * dr * 0.96, 0.046, 0.011, 'Markers', 'Root', segments=8)


def add_logo(ws, cfg, R):
    # Original abstract meridian emblem (no lettering, no third-party marks).
    if cfg.get('digital'):
        return
    lv = R * 0.42
    ws.add_ring_flat('EmblemRing', 0, lv, R * 0.035, R * 0.055, 0.05, 'CaseAccent', 'Root', origin_face=(0, lv, 0.05), segments=24)
    ws.add_box('EmblemMeridian', 0, lv, 0.052, R * 0.012, R * 0.11, 0.012, 'CaseAccent', 'Root')
    ws.add_box('EmblemHorizon', 0, lv - R * 0.015, 0.052, R * 0.10, R * 0.012, 0.012, 'CaseAccent', 'Root')


def add_date_window(ws, cfg, R):
    cu = R * 0.43
    ws.add_box('DateFrame', cu, 0, 0.047, 0.23, 0.17, 0.016, 'CaseAccent', 'Root')
    ws.add_box('DateWindow', cu, 0, 0.056, 0.18, 0.12, 0.014, 'Black', 'Root')


def add_moon_window(ws, cfg, R, cv=None, radius=0.26, static_full=True):
    if cv is None:
        cv = -R * 0.40
    ws.add_disc('MoonBack', 0, cv, 0.039, radius + 0.035, 'Black', 'Root', origin_face=(0, cv, 0.039), segments=32)
    ws.add_ring_flat('MoonRing', 0, cv, radius + 0.015, radius + 0.045, 0.056, 'CaseAccent', 'Root', origin_face=(0, cv, 0.056), segments=32)
    for i in range(6):
        th = i * 1.1 + 0.4
        ws.add_disc('MoonStar%d' % i, math.cos(th) * radius * 0.62, cv + math.sin(th) * radius * 0.55, 0.052, 0.013, 'Star', 'Root', segments=6)
    if static_full:
        ws.add_empty('MoonDisc', (0, cv, 0.06), 'Root')
        ws.add_disc('MoonDiscFace', 0, cv, 0.06, radius * 0.56, 'Moon', 'MoonDisc', origin_face=(0, cv, 0.06), segments=28)


def add_extruded_hand(ws, pivot_name, center, pts, w, mat, parent=None):
    ws.add_extruded(pivot_name + 'Mesh', (center[0], center[1], w), pts, w - 0.006, w + 0.006, mat, parent or pivot_name)


def add_subdial(ws, cfg, cu, cv, radius, hand_name, mat='Hands'):
    ws.add_disc('SubDial_' + hand_name, cu, cv, 0.038, radius, 'Black', 'Root', origin_face=(cu, cv, 0.038), segments=28)
    ws.add_ring_flat('SubRing_' + hand_name, cu, cv, radius, radius + 0.024, 0.046, 'CaseAccent', 'Root', origin_face=(cu, cv, 0.046), segments=32)
    for i in range(12):
        a = 2 * math.pi * i / 12
        ws.add_box('SubTick_%s_%d' % (hand_name, i), cu + math.cos(a) * radius * 0.8, cv + math.sin(a) * radius * 0.8, 0.048,
                   0.012, 0.065 if i % 3 == 0 else 0.035, 0.008, 'Markers', 'Root', rot=a)
    ws.add_empty(hand_name, (cu, cv, 0.09), 'Root')
    k = radius / 0.23
    pts = [(-0.024 * k, -0.06 * k), (0.024 * k, -0.06 * k), (0.017 * k, 0.16 * k), (0, 0.22 * k), (-0.017 * k, 0.16 * k)]
    add_extruded_hand(ws, hand_name, (cu, cv), pts, 0.09, mat)
    ws.add_disc(hand_name + 'Hub', cu, cv, 0.10, 0.045, 'CaseAccent', 'Root', origin_face=(cu, cv, 0.10), segments=14)


def add_main_hands(ws, cfg, R):
    k = cfg.get('hand_scale', 0.95) * (R / 1.0)
    hour_pts = [(-0.034 * k, -0.09 * k), (0.034 * k, -0.09 * k), (0.048 * k, 0.10 * k), (0.030 * k, 0.38 * k), (0, 0.47 * k), (-0.030 * k, 0.38 * k), (-0.048 * k, 0.10 * k)]
    min_pts = [(-0.025 * k, -0.11 * k), (0.025 * k, -0.11 * k), (0.036 * k, 0.14 * k), (0.022 * k, 0.66 * k), (0, 0.76 * k), (-0.022 * k, 0.66 * k), (-0.036 * k, 0.14 * k)]
    sec_pts = [(-0.009, -0.17 * k), (0.009, -0.17 * k), (0.008, 0.79 * k), (0, 0.86 * k), (-0.008, 0.79 * k)]
    if cfg.get('regulator'):
        # Regulator layout: hour left, minute right, seconds in the centre.
        hc, mc = (-R * 0.37, 0.0), (R * 0.37, 0.0)
        add_subdial(ws, cfg, hc[0], hc[1], 0.25, 'HourHand', 'Hands')
        add_subdial(ws, cfg, mc[0], mc[1], 0.25, 'MinuteHand', 'Hands')
        ws.add_empty('SecondHand', (0, 0, 0.12), 'Root')
        add_extruded_hand(ws, 'SecondHand', (0, 0), sec_pts, 0.12, 'SecondHand')
    else:
        add_empty = ws.add_empty('HourHand', (0, 0, 0.085), 'Root')
        add_extruded_hand(ws, 'HourHand', (0, 0), hour_pts, 0.085, 'Hands')
        ws.add_empty('MinuteHand', (0, 0, 0.10), 'Root')
        add_extruded_hand(ws, 'MinuteHand', (0, 0), min_pts, 0.10, 'Hands')
        if cfg.get('small_seconds') or cfg.get('chrono'):
            pass
        else:
            ws.add_empty('SecondHand', (0, 0, 0.115), 'Root')
            add_extruded_hand(ws, 'SecondHand', (0, 0), sec_pts, 0.115, 'SecondHand')
    # Central hub.
    ws.add_disc('HandsHub', 0, 0, 0.13, 0.062, 'CaseAccent', 'Root', origin_face=(0, 0, 0.13), segments=18)


def add_chrono_extras(ws, cfg, R):
    add_subdial(ws, cfg, -R * 0.40, 0, 0.23, 'SecondHand', 'Hands')
    add_subdial(ws, cfg, R * 0.40, 0, 0.23, 'ChronoMinute', 'Hands')
    add_subdial(ws, cfg, 0, -R * 0.40, 0.23, 'ChronoHour', 'Hands')
    ws.add_empty('ChronoSecond', (0, 0, 0.115), 'Root')
    k = R / 1.0
    pts = [(-0.008, -0.14 * k), (0.008, -0.14 * k), (0.007, 0.75 * k), (0, 0.82 * k), (-0.007, 0.75 * k)]
    add_extruded_hand(ws, 'ChronoSecond', (0, 0), pts, 0.115, 'SecondHand')


def add_gmt_and_sub(ws, cfg, R):
    ws.add_empty('GMT', (0, 0, 0.105), 'Root')
    k = R / 1.0 * 0.95
    pts = [(-0.024 * k, -0.08 * k), (0.024 * k, -0.08 * k), (0.03 * k, 0.44 * k), (0.115 * k, 0.52 * k),
           (0, 0.68 * k), (-0.115 * k, 0.52 * k), (-0.03 * k, 0.44 * k)]
    add_extruded_hand(ws, 'GMT', (0, 0), pts, 0.105, 'SecondHand')


def add_pushers(ws, cfg, R):
    t = cfg.get('thickness', 0.4)
    for name, ang in (('PusherA', 30), ('PusherB', -30)):
        a = math.radians(ang)
        cu, cv = math.cos(a) * (R + 0.075), math.sin(a) * (R + 0.075)
        ws.add_empty(name, (cu, cv, 0.02), 'Root')
        ws.add_cylinder_radial(name + 'Stem', ang, R - 0.02, R + 0.035, 0.055, 'CaseMetal', name, w=0.02, segments=12)
        ws.add_cylinder_radial(name + 'Cap', ang, R + 0.025, R + 0.14, 0.085, 'CaseAccent', name, w=0.02, segments=16)


def add_crown(ws, cfg, R):
    big = cfg.get('kind') in ('pilot', 'pocket')
    c_r = 0.12 if big else 0.085
    ext = 0.24 if big else 0.17
    ang = 90 if cfg.get('pocket') else 0
    a = math.radians(ang)
    cu, cv = math.cos(a) * (R + 0.09), math.sin(a) * (R + 0.09)
    ws.add_empty('Crown', (cu, cv, 0.0), 'Root')
    ws.add_cylinder_radial('CrownTube', ang, R - 0.04, R + 0.05, c_r * 0.7, 'CaseMetal', 'Crown', w=0.0, segments=12)
    ws.add_cylinder_radial('CrownCap', ang, R + 0.04, R + ext, c_r, 'CaseAccent', 'Crown', w=0.0, segments=18)
    for i in range(12):
        off = (i - 5.5) * (c_r * 0.17)
        px = math.cos(a) * (R + ext * 0.55) - math.sin(a) * off
        py = math.sin(a) * (R + ext * 0.55) + math.cos(a) * off
        ws.add_box('CrownRidge%d' % i, px, py, 0.0, 0.035, 0.035, c_r * 1.35, 'CaseAccent', 'Crown', rot=a)
    if cfg.get('kind') in ('dive', 'chrono'):
        for sv in (-1, 1):
            ws.add_box('CrownGuard%d' % sv, R * 0.94, sv * 0.24, 0.02, 0.20, 0.14, 0.27, 'CaseMetal', 'Root', rot=sv * 0.16)


def add_straps(ws, cfg, R):
    kind = cfg['strap']
    if kind == 'pocket':
        add_pocket_bow(ws, cfg, R)
        return
    width = cfg.get('strap_w', R * 0.56)
    end = 2.35
    start = R + 0.02
    if kind == 'bracelet':
        count = 9
        seg = (end - start) / count
        for side in (-1, 1):
            for i in range(count):
                v = side * (start + seg * (i + 0.5))
                w = -0.09 - i * 0.030
                taper = 1.0 - i * 0.018
                for part, ou, sw in (('C', 0.0, width * 0.34), ('L', -width * 0.35, width * 0.30), ('R', width * 0.35, width * 0.30)):
                    ws.add_rounded_box('Link_%s_%s_%d_%d' % (part, 'T' if side > 0 else 'B', i, 0), ou * taper, v, w + (0.012 if part == 'C' else 0),
                                       sw * taper, seg * 0.86, 0.055, 0.022, 'CaseMetal' if part != 'C' else 'StrapAccent' if i == 0 else 'CaseMetal', 'Root')
            ws.add_box('BraceletClasp', 0, side * (end + 0.16), -0.44, width * 0.82, 0.28, 0.07, 'CaseMetal', 'Root')
    elif kind == 'rubber':
        count = 6
        seg = (end - start) / count
        for side in (-1, 1):
            for i in range(count):
                v = side * (start + seg * (i + 0.5))
                w = -0.09 - i * 0.050
                taper = 1.0 - i * 0.045
                ws.add_rounded_box('Rubber_%s_%d' % ('T' if side > 0 else 'B', i), 0, v, w,
                                   width * taper, seg * 0.92, 0.075, 0.045, 'Strap', 'Root')
                ws.add_box('RubberGroove_%s_%d' % ('T' if side > 0 else 'B', i), 0, v + side * seg * 0.22, w + 0.038,
                           width * taper * 0.55, 0.035, 0.012, 'StrapAccent', 'Root')
    elif kind == 'leather':
        count = 4
        seg = (end - start) / count
        for side in (-1, 1):
            for i in range(count):
                v = side * (start + seg * (i + 0.5))
                w = -0.09 - i * 0.052
                taper = 1.0 - i * 0.035
                ws.add_rounded_box('Leather_%s_%d' % ('T' if side > 0 else 'B', i), 0, v, w,
                                   width * taper, seg * 0.95, 0.065, 0.035, 'Strap', 'Root')
                for su in (-1, 1):
                    ws.add_box('Stitch_%s_%d_%d' % ('T' if side > 0 else 'B', i, su), su * width * taper * 0.38, v, w + 0.034,
                               0.028, seg * 0.8, 0.008, 'Stitch', 'Root')
            ws.add_rounded_box('Keeper_%s' % ('T' if side > 0 else 'B'), 0, side * (start + seg * 1.1), -0.12, width * 0.94, 0.14, 0.09, 0.03, 'Strap', 'Root')
        ws.add_box('Buckle', 0, -(end + 0.12), -0.42, width * 0.95, 0.26, 0.08, 'StrapAccent', 'Root')
    elif kind == 'nato':
        for side in (-1, 1):
            length = end - start
            v = side * (start + length / 2)
            ws.add_box('Nato_%s' % ('T' if side > 0 else 'B'), 0, v, -0.15, width, length, 0.055, 'Strap', 'Root')
            ws.add_box('NatoStripe_%s' % ('T' if side > 0 else 'B'), 0, v, -0.118, width * 0.34, length, 0.02, 'StrapAccent', 'Root')
            ws.add_box('NatoEdge_%s' % ('T' if side > 0 else 'B'), 0, v, -0.12, width * 0.88, length, 0.01, 'Stitch', 'Root')
        ws.add_rounded_box('NatoKeeper', 0, start + 0.30, -0.10, width * 1.06, 0.15, 0.10, 0.03, 'CaseMetal', 'Root')
        ws.add_box('NatoBuckle', 0, -(end + 0.08), -0.17, width * 0.95, 0.22, 0.07, 'CaseMetal', 'Root')
    elif kind == 'resin':
        count = 7
        seg = (end - start) / count
        for side in (-1, 1):
            for i in range(count):
                v = side * (start + seg * (i + 0.5))
                w = -0.10 - i * 0.045
                taper = 1.0 - i * 0.035
                ws.add_rounded_box('Resin_%s_%d' % ('T' if side > 0 else 'B', i), 0, v, w,
                                   width * taper, seg * 0.9, 0.09, 0.055, 'Strap', 'Root')
                ws.add_box('ResinLine_%s_%d' % ('T' if side > 0 else 'B', i), 0, v, w + 0.05,
                           width * taper * 0.35, seg * 0.55, 0.012, 'StrapAccent', 'Root')


def add_pocket_bow(ws, cfg, R):
    top = R + 0.26
    ws.add_torus_flat('PocketBow', 0, top, 0.0, 0.24, 0.045, 'CaseAccent', 'Root', origin_face=(0, top, 0), seg_major=32, seg_minor=8)
    # Chain links curving down the right side.
    path = [(R * 0.72, R * 1.52), (R * 1.05, R * 1.24), (R * 1.26, R * 0.86), (R * 1.34, R * 0.42),
            (R * 1.28, -0.05 * R), (R * 1.10, -0.55 * R), (R * 0.84, -0.92 * R)]
    for i, (u, v) in enumerate(path):
        ws.add_torus_flat('ChainLink%d' % i, u, v, -0.05, 0.105, 0.028, 'CaseAccent', 'Root',
                          origin_face=(u, v, -0.05), seg_major=18, seg_minor=6)


def add_dial(ws, cfg, R):
    dr = R * 0.80
    dial_mat = 'Dial'
    if cfg.get('skeleton_dial'):
        # Open-worked dial: movement visible through the centre, chapter ring around.
        ws.add_disc('SkeletonBack', 0, 0, 0.02, dr, 'Movement', 'Root', origin_face=(0, 0, 0.02), segments=48)
        ws.add_ring_flat('ChapterRing', 0, 0, dr * 0.72, dr * 1.0, 0.045, 'Dial', 'Root', origin_face=(0, 0, 0.045), segments=56)
        ws.add_ring_flat('ChapterRingGold', 0, 0, dr * 0.70, dr * 0.735, 0.05, 'CaseAccent', 'Root', origin_face=(0, 0, 0.05), segments=56)
    else:
        ws.add_disc('DialFace', 0, 0, 0.033, dr, dial_mat, 'Root', origin_face=(0, 0, 0.033), segments=56)
        ws.add_ring_flat('DialEdge', 0, 0, dr * 0.965, dr, 0.038, 'CaseAccent', 'Root', origin_face=(0, 0, 0.038), segments=56)
    if cfg.get('solar_dial'):
        for i in range(24):
            a = 2 * math.pi * i / 24
            ws.add_box('SolarLine%d' % i, math.cos(a) * dr * 0.52, math.sin(a) * dr * 0.52, 0.037,
                       0.014, dr * 0.62, 0.008, 'DialAccent', 'Root', rot=a - math.pi / 2)
    if cfg.get('star_dial'):
        for i in range(28):
            th = i * 2.399
            rr = dr * (0.18 + 0.66 * ((i * 37) % 13) / 13.0)
            ws.add_disc('DialStar%d' % i, math.cos(th) * rr, math.sin(th) * rr, 0.039, 0.012 + (i % 3) * 0.004, 'Star', 'Root', segments=6)
        # Constellation lines.
        pts = [(-0.42, 0.20), (-0.22, 0.40), (0.02, 0.32), (0.24, 0.46), (0.42, 0.26)]
        for i in range(len(pts) - 1):
            u0, v0 = pts[i][0] * R, pts[i][1] * R
            u1, v1 = pts[i + 1][0] * R, pts[i + 1][1] * R
            du, dv = u1 - u0, v1 - v0
            length = math.hypot(du, dv)
            ws.add_box('Constellation%d' % i, (u0 + u1) / 2, (v0 + v1) / 2, 0.038, 0.008, length, 0.005, 'Star', 'Root', rot=math.atan2(dv, du) - math.pi / 2)


def add_digital(ws, cfg, R):
    ws.add_rounded_box('DigitalCase', 0, 0, -0.02, R * 2.0, R * 2.16, 0.42, 0.24, 'CaseMetal', 'Root')
    ws.add_rounded_box('DigitalBezel', 0, 0.02, 0.195, R * 1.92, R * 2.04, 0.10, 0.19, 'Bezel', 'Root')
    ws.add_rounded_box('LCDPanel', 0, 0.02, 0.242, 1.46, 1.00, 0.025, 0.07, 'LCD', 'Root')
    ws.add_rounded_box('Crystal', 0, 0.02, 0.27, 1.44, 0.98, 0.012, 0.07, 'Glass', 'Root')
    # Static 7-segment digits for Blender renders (hidden in the live viewer).
    add_seven_seg(ws, '10:08', 0, 0.16, 0.262, 0.30, 'LCDInk', 'Root', name_prefix='LCDStatic')
    ws.add_box('LCDStatic_Divider', 0, -0.08, 0.262, 1.12, 0.012, 0.006, 'LCDInk', 'Root')
    ws.add_box('LCDStatic_Sub', 0, -0.22, 0.262, 0.72, 0.012, 0.006, 'LCDInk', 'Root')
    # Four side buttons.
    for name, su, sv in (('BtnMode', -1, 0.36), ('BtnLight', -1, -0.36), ('BtnStart', 1, 0.36), ('BtnReset', 1, -0.36)):
        cu, cv = su * (R + 0.075), sv
        ws.add_empty(name, (cu, cv, 0.02), 'Root')
        ws.add_rounded_box(name + 'Cap', cu, cv, 0.02, 0.17, 0.25, 0.17, 0.045, 'Button', name, origin_face=(cu, cv, 0.02))
        ws.add_box(name + 'Stem', su * (R + 0.01), cv, 0.02, 0.10, 0.14, 0.10, 'CaseMetal', name, origin_face=(cu, cv, 0.02))
    # Simple back plate.
    ws.add_rounded_box('DigitalBack', 0, 0, -0.10, 0.12, 0.12, 0.12, 0.0, 'CaseMetal', 'Root') if False else None
    ws.add_rounded_box('CasebackPlate', 0, 0, -0.09, R * 1.95, R * 2.10, 0.03, 0.24, 'CaseMetal', 'Root')


def add_seven_seg(ws, text, cu, cv, w, height, mat, parent, name_prefix='Seg'):
    seg_w = height * 0.11
    seg_l = height * 0.42
    digit_w = height * 0.56
    gap = height * 0.20
    # Layout width.
    widths = []
    for ch in text:
        widths.append(digit_w if ch != ':' else height * 0.22)
    total = sum(widths) + gap * (len(text) - 1)
    x = cu - total / 2
    segs = {
        'a': (0, seg_l / 2, seg_l + seg_w, seg_w), 'd': (0, -seg_l / 2, seg_l + seg_w, seg_w),
        'g': (0, 0, seg_l + seg_w, seg_w), 'f': (-digit_w / 2 + seg_w / 2, seg_l / 4, seg_l, seg_w),
        'b': (digit_w / 2 - seg_w / 2, seg_l / 4, seg_l, seg_w), 'e': (-digit_w / 2 + seg_w / 2, -seg_l / 4, seg_l, seg_w),
        'c': (digit_w / 2 - seg_w / 2, -seg_l / 4, seg_l, seg_w),
    }
    for idx, ch in enumerate(text):
        cw = widths[idx]
        if ch == ':':
            ws.add_disc(name_prefix + '_%d_a' % idx, x + cw / 2, cv + height * 0.12, w, height * 0.045, mat, parent, segments=8)
            ws.add_disc(name_prefix + '_%d_b' % idx, x + cw / 2, cv - height * 0.12, w, height * 0.045, mat, parent, segments=8)
        else:
            for key in DIGIT_SEGMENTS.get(ch, ''):
                ox, oy, sx, sy = segs[key]
                rotate = 0 if key in ('a', 'd', 'g') else math.pi / 2
                ws.add_box('%s_%d_%s' % (name_prefix, idx, key), x + cw / 2 + ox, cv + oy, w, sx, sy, 0.006, mat, parent, rot=rotate)
        x += cw + gap


def build_watch(cfg):
    ws = WatchScene()
    setup_materials(ws, cfg)
    R = cfg['R']
    if cfg.get('digital'):
        add_digital(ws, cfg, R)
        add_straps(ws, cfg, R)
        return ws
    add_case(ws, cfg, R)
    add_bezel(ws, cfg, R)
    add_dial(ws, cfg, R)
    add_markers(ws, cfg, R)
    add_logo(ws, cfg, R)
    if cfg.get('date'):
        add_date_window(ws, cfg, R)
    if cfg.get('chrono'):
        add_chrono_extras(ws, cfg, R)
    if cfg.get('gmt_hand'):
        add_gmt_and_sub(ws, cfg, R)
    if cfg.get('utc_dial'):
        add_subdial(ws, cfg, 0, R * 0.36, 0.20, 'GMT', 'SecondHand')
    if cfg.get('small_seconds'):
        add_subdial(ws, cfg, 0, -R * 0.38, 0.22, 'SecondHand', 'Hands')
    if cfg.get('moon_dial'):
        add_moon_window(ws, cfg, R)
    if cfg.get('perpetual_dial'):
        add_subdial(ws, cfg, 0, R * 0.36, 0.21, 'MonthHand', 'Hands')
        add_subdial(ws, cfg, R * 0.36, 0, 0.21, 'DateHand', 'Hands')
        add_subdial(ws, cfg, -R * 0.36, 0, 0.21, 'DayHand', 'Hands')
        add_moon_window(ws, cfg, R, cv=-R * 0.36, radius=0.21)
    if cfg.get('skeleton_dial'):
        # Mainspring barrel, gear train and visible tourbillon carriage.
        ws.add_gear('Gear1', -R * 0.30, R * 0.24, 0.06, R * 0.16, 18, 'Gold', 'Root', hub_material='Copper')
        ws.add_gear('Gear2', R * 0.25, R * 0.31, 0.06, R * 0.12, 14, 'Copper', 'Root', hub_material='Gold')
        ws.add_gear('Gear3', -R * 0.28, -R * 0.26, 0.06, R * 0.13, 16, 'Copper', 'Root', hub_material='Gold')
        ws.add_empty('Tourbillon', (0, -R * 0.34, 0.08), 'Root')
        ws.add_torus_flat('TourbillonCage', 0, -R * 0.34, 0.12, R * 0.20, 0.026, 'CaseAccent', 'Tourbillon', origin_face=(0, -R * 0.34, 0.08), seg_major=30, seg_minor=8)
        ws.add_box('TourbillonBridge', 0, -R * 0.34, 0.15, R * 0.46, 0.07, 0.04, 'Gold', 'Tourbillon', origin_face=(0, -R * 0.34, 0.08))
        ws.add_disc('TourbillonHub', 0, -R * 0.34, 0.165, 0.07, 'Gold', 'Tourbillon', origin_face=(0, -R * 0.34, 0.08), segments=16)
    add_main_hands(ws, cfg, R)
    if cfg.get('chrono'):
        add_pushers(ws, cfg, R)
    add_crown(ws, cfg, R)
    add_straps(ws, cfg, R)
    # Crystal.
    if cfg.get('pocket'):
        ws.add_lathe('Crystal', [(0.01, 0.25), (R * 0.42, 0.235), (R * 0.80, 0.20), (R * 0.84, 0.14)], 'Glass', 'Root', segments=48)
    else:
        ws.add_lathe('Crystal', [(0.01, 0.25), (R * 0.44, 0.236), (R * 0.80, 0.202), (R * 0.84, 0.14)], 'Glass', 'Root', segments=48)
    return ws


def aim(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def render_card(ws, cfg, path):
    scene = ws.scene
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.compression = 85
    for engine in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE', 'BLENDER_WORKBENCH'):
        try:
            scene.render.engine = engine
            break
        except Exception:
            continue
    try:
        scene.eevee.taa_render_samples = 24
    except Exception:
        pass
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    world = bpy.data.worlds.new('CardWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.035, 0.06, 0.075, 1)
    bg.inputs['Strength'].default_value = 0.7
    scene.world = world

    cam_data = bpy.data.cameras.new('CardCam')
    cam = bpy.data.objects.new('CardCam', cam_data)
    scene.collection.objects.link(cam)
    P = ws.P
    for obj in list(scene.objects):
        if obj.type == 'MESH' and any((m and m.name == 'Glass') for m in obj.data.materials):
            obj.hide_render = True
    lens = 90 if cfg.get('pocket') else 62
    cam.location = P(3.1, 1.55, 8.4)
    aim(cam, (0, 0, -0.05))
    cam_data.lens = lens
    scene.camera = cam

    def area(name, face_pos, energy, color, size):
        data = bpy.data.lights.new(name, 'AREA')
        data.energy = energy
        data.color = color
        data.shape = 'DISK'
        data.size = size
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        obj.location = P(*face_pos)
        aim(obj, (0, 0, 0))
        return obj

    area('Key', (3.2, 3.0, 5.4), 420, (1.0, 0.86, 0.68), 3.4)
    area('Fill', (-3.6, 1.0, 4.4), 190, (0.70, 0.84, 1.0), 4.2)
    area('Rim', (-2.4, -3.0, 3.2), 360, (1.0, 0.78, 0.45), 2.8)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(MODELS_DIR, exist_ok=True)
    os.makedirs(CARDS_DIR, exist_ok=True)
    only = None
    if '--' in sys.argv:
        args = sys.argv[sys.argv.index('--') + 1:]
        if '--only' in args:
            only = args[args.index('--only') + 1]
    for cfg in WATCHES:
        if only and cfg['id'] != only:
            continue
        print('\n=== Building', cfg['id'], '===')
        ws = build_watch(cfg)
        ws.export(os.path.join(MODELS_DIR, cfg['id'] + '.glb'))
        render_card(ws, cfg, os.path.join(CARDS_DIR, cfg['id'] + '.png'))
        print('Wrote', cfg['id'])


if __name__ == '__main__':
    main()
