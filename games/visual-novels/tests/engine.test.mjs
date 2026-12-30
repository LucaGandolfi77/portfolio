import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, enter, next, choose, restore, restart, serialize, tr,
  optionLocked, validateStory, storyStats
} from '../js/engine.js';
import { STORIES } from '../js/stories/index.js';

const t = (it, en) => ({ it, en });

const demo = {
  id: 'demo',
  title: t('Demo', 'Demo'),
  scenes: ['room'],
  characters: {
    a: { name: t('Alice', 'Alice') },
    b: { name: t('Bruno', 'Bruno') }
  },
  memories: {
    key: { title: t('Chiave', 'Key'), text: t('Una chiave.', 'A key.') }
  },
  endings: {
    good: { title: t('Bene', 'Good'), text: t('Fine.', 'The end.') },
    bad: { title: t('Male', 'Bad'), text: t('Male.', 'Bad.') }
  },
  defaultEnding: 'good',
  start: 'start',
  labels: {
    start: [
      { scene: 'room' },
      { show: 'a', pos: 'left' },
      { say: 'a', text: t('Ciao.', 'Hello.') },
      { say: null, text: t('Narrazione.', 'Narration.') },
      { choice: { prompt: t('Scegli.', 'Choose.'), options: [
        { text: t('Prendi la chiave.', 'Take the key.'), to: 'secret', flag: 'chosen', memory: 'key', needFlag: 'opened' },
        { text: t('Apri il cassetto.', 'Open the drawer.'), to: 'drawer' }
      ] } }
    ],
    drawer: [
      { flag: 'opened' },
      { goto: 'start' }
    ],
    secret: [
      { say: 'a', text: t('Fatto.', 'Done.') },
      { if: { memory: 'key' }, to: 'good', elseTo: 'bad' }
    ],
    good: [{ ending: 'good' }],
    bad: [{ ending: 'bad' }]
  }
};

test('tr reads bilingual values with fallbacks', () => {
  assert.equal(tr(t('ciao', 'hello'), 'it'), 'ciao');
  assert.equal(tr(t('ciao', 'hello'), 'en'), 'hello');
  assert.equal(tr('plain', 'en'), 'plain');
  assert.equal(tr({ it: 'solo' }, 'en'), 'solo');
  assert.equal(tr(null), '');
});

test('demo story validates and the state machine walks say/choice/flags/memory/ending', () => {
  assert.deepEqual(validateStory(demo), []);
  let state = enter(demo, createState(demo));
  assert.equal(state.phase, 'say');
  assert.equal(state.view.kind, 'say');
  assert.equal(state.view.who, 'a');
  assert.equal(state.scene, 'room');
  assert.equal(state.stage.a.pos, 'left');

  state = next(demo, state);
  assert.equal(state.phase, 'say');
  assert.equal(state.view.who, null);
  assert.equal(state.view.text.en, 'Narration.');

  state = next(demo, state);
  assert.equal(state.phase, 'choice');
  assert.equal(state.view.options.length, 2);
  assert.equal(state.view.options[0].locked, true);
  assert.equal(state.view.options[1].locked, false);
  assert.equal(choose(demo, state, 0).phase, 'choice', 'locked options cannot be chosen');

  state = choose(demo, state, 1);
  assert.equal(state.scene, 'room');
  assert.equal(state.flags.opened, true);
  assert.equal(state.phase, 'say');
  assert.equal(state.view.who, 'a');
  assert.equal(state.view.text.it, 'Ciao.');

  state = next(demo, state);
  state = next(demo, state);
  assert.equal(state.phase, 'choice');
  const unlocked = state.view.options[0];
  assert.equal(unlocked.locked, false);
  assert.equal(optionLocked(state, { needFlag: 'opened' }), false);
  assert.equal(optionLocked(state, { needFlag: 'missing' }), true);

  state = choose(demo, state, 0);
  assert.equal(state.flags.chosen, true);
  assert.deepEqual(state.memories, ['key']);
  assert.equal(state.phase, 'say');
  assert.equal(state.view.text.en, 'Done.');

  state = next(demo, state);
  assert.equal(state.phase, 'ending');
  assert.equal(state.ending, 'good');
  assert.equal(state.view.kind, 'ending');
  assert.equal(next(demo, state).phase, 'ending', 'ending is terminal');
});

test('serialize + restore resume at say, choice and ending', () => {
  let state = enter(demo, createState(demo));
  state = next(demo, state);
  const savedSay = serialize(state);
  const restoredSay = restore(demo, savedSay);
  assert.equal(restoredSay.phase, 'say');
  assert.equal(restoredSay.view.text.en, 'Narration.');
  assert.equal(restoredSay.events.length, 0);

  state = next(demo, state);
  const restoredChoice = restore(demo, serialize(state));
  assert.equal(restoredChoice.phase, 'choice');
  assert.equal(restoredChoice.view.options[0].locked, true);

  let endState = choose(demo, state, 1);
  endState = next(demo, endState);
  endState = next(demo, endState);
  assert.equal(endState.phase, 'choice');
  assert.equal(endState.view.options[0].locked, false);
  endState = choose(demo, endState, 0);
  endState = next(demo, endState);
  assert.equal(endState.phase, 'ending');
  const restoredEnding = restore(demo, serialize(endState));
  assert.equal(restoredEnding.phase, 'ending');
  assert.equal(restoredEnding.ending, 'good');
});

test('restart resets flags, memories and pointer', () => {
  let state = enter(demo, createState(demo));
  state = next(demo, state);
  state = next(demo, state);
  state = choose(demo, state, 1);
  state.flags.custom = true;
  state = restart(demo);
  assert.equal(state.phase, 'say');
  assert.deepEqual(state.flags, {});
  assert.deepEqual(state.memories, []);
  assert.equal(state.label, 'start');
});

test('validateStory catches broken targets, missing translations and flags', () => {
  const broken = {
    id: 'broken',
    title: t('Rotto', ''),
    scenes: ['nowhere'],
    characters: { a: { name: t('A', 'A') } },
    memories: {},
    endings: {},
    labels: {
      start: [
        { scene: 'missing' },
        { say: 'ghost', text: t('Ciao', 'Hello') },
        { goto: 'nope' }
      ]
    }
  };
  const errors = validateStory(broken);
  assert.ok(errors.some((e) => e.includes('title missing en')));
  assert.ok(errors.some((e) => e.includes('unknown scene')));
  assert.ok(errors.some((e) => e.includes('say unknown character')));
  assert.ok(errors.some((e) => e.includes('unknown goto')));
  assert.ok(errors.some((e) => e.includes('no endings defined')));
});

function explore(story) {
  const start = enter(story, createState(story));
  const stack = [start];
  const seen = new Set();
  const endings = new Set();
  let steps = 0;
  let errors = 0;
  while (stack.length && steps < 8000) {
    const state = stack.pop();
    const key = JSON.stringify([state.label, state.index, state.flags, state.memories, state.ending, state.phase]);
    if (seen.has(key)) continue;
    seen.add(key);
    steps += 1;
    if (state.phase === 'error') { errors += 1; continue; }
    if (state.phase === 'ending') { endings.add(state.ending); continue; }
    if (state.phase === 'say') { stack.push(next(story, state)); continue; }
    if (state.phase === 'choice') {
      for (const option of state.view.options) {
        if (option.locked) continue;
        stack.push(choose(story, state, option.index));
      }
    }
  }
  return { endings, errors, steps, truncated: stack.length > 0 };
}

test('all five stories validate, explore cleanly and reach every declared ending', () => {
  assert.equal(STORIES.length, 5);
  for (const story of STORIES) {
    const errors = validateStory(story);
    assert.deepEqual(errors, [], story.id + ':\n' + errors.join('\n'));
    const stats = storyStats(story);
    assert.ok(stats.says >= 30, story.id + ' has enough dialogue');
    assert.ok(stats.endings >= 3, story.id + ' has at least 3 endings');
    assert.ok(stats.memories >= 2, story.id + ' has memories');
    const explored = explore(story);
    assert.equal(explored.errors, 0, story.id + ' reached an error state');
    assert.equal(explored.truncated, false, story.id + ' exploration truncated');
    assert.deepEqual([...explored.endings].sort(), Object.keys(story.endings).sort(), story.id + ' endings reachable');
  }
});
