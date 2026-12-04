export default {
  tagline: 'A courier drone from 2089 found a crack in time. Fly it across eras and universes.',
  home: '← Portfolio', back: '← Menu', lang: 'IT', lookHint: 'Drag to look around the hangar',
  soon: 'Coming soon', preview: 'Hangar 2089 is open: try Free Flight.',
  fly: {
    practice: 'practice, not recorded', theme: 'OSD colour', palette: 'Gate colours', contrast: 'High-contrast OSD', calm: 'Reduced motion', slow: 'Slow-motion practice', tier: 'Graphics',
    themes: { classic: 'Classic', amber: 'Amber', mint: 'Mint', rose: 'Rose' }, palettes: { standard: 'Standard', safe: 'Colour-blind safe' }, tiers: { auto: 'Automatic', low: 'Low', medium: 'Medium', high: 'High' },
    radio: { start: 'CALIBRATE RADIO', next: 'NEXT STEP', reset: 'FORGET RADIO', none: 'No radio or gamepad found: move a stick and try again.', rest: 'Centre both sticks, throttle fully down, then NEXT.', throttle: 'Hold the throttle fully up, then NEXT.', yaw: 'Hold yaw fully right, then NEXT.', pitch: 'Hold pitch fully forward, then NEXT.', roll: 'Hold roll fully right, then NEXT.', done: 'Radio calibrated.' },
    arm: 'ARM', disarm: 'DISARM', reset: 'RESET', phase: 'PHASE', replay: 'REPLAY', clip: 'SAVE CLIP', stopClip: 'STOP', closeReplay: 'CLOSE', camera: 'CAMERA', pause: 'Pause', resume: 'RESUME', menu: 'MAIN MENU',
    paused: 'Paused', mode: 'Flight mode', rates: 'Rates', tilt: 'Camera tilt', fov: 'Field of view', lens: 'Fisheye lens', music: 'Music',
    armed: 'ARMED', disarmed: 'DISARMED', gates: 'GATES', alt: 'ALT', speed: 'SPD', thr: 'THR',
    crash: 'CRASHED. Press RESET.', empty: 'BATTERY EMPTY. Press RESET.', lowThr: 'Pull the throttle all the way down to arm.',
    pressArm: 'Press ARM to take off', rotate: 'Turn your phone sideways to fly',
    keys: 'Keys: W/S throttle · A/D yaw · arrows pitch/roll · Space arm · R reset · M mode · C camera · Esc pause',
    modes: { assist: 'ASSIST', angle: 'ANGLE', horizon: 'HORIZON', acro: 'ACRO' },
    presets: { beginner: 'Beginner', freestyle: 'Freestyle', race: 'Race', cinematic: 'Cinematic' }
  },
  noWebgl: 'This device cannot show 3D graphics (WebGL is unavailable).',
  build: {
    title: 'Track Builder', weekly: 'Weekly track', daily: 'Daily Anomaly', world: 'World', add: '+ Gate', remove: 'Delete', next: 'Next', clear: 'New', up: 'Higher', down: 'Lower',
    fly: 'FLY', save: 'Save', share: 'Share code', import: 'Import code', track: 'Track', info: 'Gate {n}/{of} · height {h} m · {laps} laps',
    full: 'That is the most gates a track can have.', few: 'A track needs at least two gates.', saved: 'Saved on this device.', copied: 'Code copied.', copiedGhost: 'Code copied, with your ghost.',
    copyByHand: 'Copy the code from the box.', imported: 'Track imported.', importedGhost: 'Track imported with a ghost to beat.', badCode: 'That code is not valid.'
  },
  quest: {
    atlas: 'Atlas of Times', landmark: 'place', encounter: 'encounter', boss: 'boss',
    school: 'Flight School', map: 'Chrono Map', rank: 'Rank', shards: 'Shards', licences: 'Licences', none: 'none yet',
    locked: 'Finish the one before', needLicence: 'Ada’s jobs open with the Hover licence: finish the first five lessons.',
    finish: 'finish', under: 'under {s} s', clean: 'no bumps', go: 'FLY', demo: 'WATCH DEMO', close: 'BACK',
    next: 'NEXT', retry: 'RETRY', tryIt: 'MY TURN', done: 'Mission complete', demoOver: 'End of the demo',
    arcade: 'Game Modes', needArcade: 'The modes open with the Hover licence: finish the first five lessons.',
    era: { past: 'PAST', future: 'FUTURE' },
    kind: { race: 'Race', freestyle: 'Freestyle', cinema: 'Cinematographer', courier: 'Courier', skydive: 'Skydiver Chase', ball: 'Drone Ball', echo: 'Echo', paradox: 'Paradox Rings' },
    needShards: 'Needs ◆ {n} Chrono Shards', roam: 'FREE FLIGHT HERE',
    fail: { hits: 'Too many knocks', echo: 'You touched your past self', broken: 'The cargo broke', crash: 'Crashed', battery: 'Battery empty', time: 'Out of time' },
    goal: { race: 'Race gates', echo: 'Echo gates', score: 'Points', frame: 'Framed (s)', pickup: 'Pick up the parcel', drop: 'Set it down', canopy: 'Meet the canopy', ball: 'Goals', paradox: 'Hoops', reach: 'Reach the ring', hold: 'Hold in the ring (s)', land: 'Land in the circle', gates: 'Gates', collect: 'Sparks', roll: 'Rolls', follow: 'Stay close (s)', flip: 'Flips' },
    licence: { hover: 'Hover', angle: 'Angle', acro1: 'Acro I', acro2: 'Acro II', acro3: 'Acro III' }
  },
  modes: {
    hangar: { name: 'Hangar 2089', desc: 'Look around the hub and the time crack' },
    free: { name: 'Free Flight', desc: 'Acro, horizon, angle and assist' },
    missions: { name: 'Chrono Map', desc: 'Missions across eras and multiverses' },
    school: { name: 'Flight School', desc: 'From hover to power loop' },
    arcade: { name: 'Game Modes', desc: 'Race, freestyle, cinema and five more' },
    builder: { name: 'Track Builder', desc: 'Build and share your tracks' }
  }
};
