/* All UI text in one place (EN now; IT comes with the rest of the game in M7). */
export const S = {
  title: 'Rally Beans',
  subtitle: 'Air Tennis',
  tagline: 'Your hand is the racket.',
  privacy: 'The camera never leaves your device: nothing is recorded or uploaded.',
  startCamera: 'Play with the camera',
  startPointer: 'Play without a camera (swipe)',
  loadingCamera: 'Starting the camera…',
  loadingModel: 'Loading the body tracker (about 15 MB the first time)…',
  back: 'Back',
  hints: {
    step_in: 'Step into the frame',
    show_hips: 'Step back a little: show your hips too',
    step_back: 'Take a step back',
    step_closer: 'Come a bit closer',
    hold_still: 'Perfect. Hold still…',
    raise_hand: 'Raise the hand you want to play with',
    one_hand: 'Just one hand, please',
    hold_up: 'Keep it up!',
    practice_swing: 'Now swing once, like a forehand!',
    ready: 'Ready!',
    pointer: 'Swipe across the screen like a racket',
    too_dark: 'It is quite dark here: the tracker works better with more light'
  },
  errors: {
    denied: 'The camera is blocked. Allow it in the browser settings, or play with swipes.',
    none: 'No camera found. You can play with swipes instead.',
    busy: 'The camera is busy in another app. Close it and try again, or play with swipes.',
    insecure: 'The camera needs a secure (https) connection. You can play with swipes instead.',
    model: 'The body tracker could not be loaded. Check your connection and try again, or play with swipes.',
    generic: 'The camera could not be started. You can play with swipes instead.'
  },
  play: 'Wall Marathon',
  quick: 'Quick Match',
  menu: 'Menu',
  youWin: (a, b) => `You win ${a}–${b}!`,
  youLose: (a, b) => `You lose ${a}–${b}`,
  playAgain: 'Again',
  best: 'Best',
  tempo: 'Tempo',
  grades: { perfect: 'Perfect!', good: 'Good', ok: 'OK', early: 'Too early', late: 'Too late' },
  over: { late: 'You missed it', low: 'Too low: under the line', out: 'Out!' },
  rally: (n) => `${n} in a row`,
  loadingCourt: 'Setting up the court…',
  shot: {
    forehand: 'Forehand', backhand: 'Backhand',
    topspin: 'Topspin', slice: 'Slice', flat: 'Flat',
    drive: '', smash: 'Smash', lob: 'Lob', drop: 'Drop shot'
  }
};
