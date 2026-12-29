/* Visual Novels — pure visual-novel state machine.
   No DOM, no Three.js: every transition is deterministic and testable in Node. */

export function tr(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') {
    if (value[lang] != null) return value[lang];
    if (value.it != null) return value.it;
    if (value.en != null) return value.en;
  }
  return String(value);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function emptyState(storyId) {
  return {
    storyId,
    label: 'start',
    index: 0,
    flags: {},
    memories: [],
    stage: {},
    scene: null,
    fx: {},
    chapter: null,
    music: null,
    ambient: null,
    ending: null,
    phase: 'boot',
    view: null,
    events: []
  };
}

export function createState(story) {
  return {
    ...emptyState(story.id),
    label: story.start || 'start'
  };
}

export function optionLocked(state, option) {
  if (!option) return true;
  if (option.needFlag && !state.flags[option.needFlag]) return true;
  if (option.notFlag && state.flags[option.notFlag]) return true;
  if (option.needMemory && !state.memories.includes(option.needMemory)) return true;
  if (option.needMemories && state.memories.length < Number(option.needMemories)) return true;
  return false;
}

function conditionMet(state, cond) {
  if (cond == null) return true;
  if (typeof cond === 'string') return Boolean(state.flags[cond]);
  if (Array.isArray(cond)) return cond.every((item) => conditionMet(state, item));
  if (typeof cond !== 'object') return Boolean(cond);
  if (cond.flag && !state.flags[cond.flag]) return false;
  if (cond.notFlag && state.flags[cond.notFlag]) return false;
  if (cond.memory && !state.memories.includes(cond.memory)) return false;
  if (cond.notMemory && state.memories.includes(cond.notMemory)) return false;
  if (cond.minMemories != null && state.memories.length < Number(cond.minMemories)) return false;
  if (cond.minFlags != null && Object.keys(state.flags).filter((key) => state.flags[key]).length < Number(cond.minFlags)) return false;
  return true;
}

function addMemory(state, id) {
  if (id && !state.memories.includes(id)) state.memories.push(id);
}

function applyEffects(state, node) {
  if (node.flag) state.flags[node.flag] = true;
  if (node.memory) addMemory(state, node.memory);
  if (Array.isArray(node.flags)) node.flags.forEach((flag) => { state.flags[flag] = true; });
  if (Array.isArray(node.memories)) node.memories.forEach((id) => addMemory(state, id));
}

export function getBlock(story, label) {
  return story && story.labels ? story.labels[label] : null;
}

export function currentNode(story, state) {
  const block = getBlock(story, state.label);
  if (!block || state.index < 0 || state.index >= block.length) return null;
  return block[state.index];
}

function sceneIdOf(node) {
  if (typeof node.scene === 'string') return node.scene;
  if (node.scene && typeof node.scene === 'object') return node.scene.id;
  return null;
}

function setViewForChoice(state, node) {
  const choice = node.choice || {};
  state.phase = 'choice';
  state.view = {
    kind: 'choice',
    prompt: choice.prompt || null,
    options: (choice.options || []).map((option, index) => ({
      index,
      text: option.text,
      to: option.to,
      locked: optionLocked(state, option),
      lockText: option.lockText || null
    }))
  };
}

function resolveEnding(story, state, endingId) {
  const id = endingId && story.endings && story.endings[endingId]
    ? endingId
    : (story.defaultEnding && story.endings && story.endings[story.defaultEnding])
      ? story.defaultEnding
      : Object.keys(story.endings || {})[0];
  state.phase = 'ending';
  state.ending = id;
  state.view = {
    kind: 'ending',
    ending: id,
    meta: id ? story.endings[id] : { title: { it: 'Fine', en: 'The End' }, text: { it: '', en: '' } }
  };
  return state;
}

/** Runs non-interactive nodes until a say / choice / ending stop. */
function runLoop(state, story, options = {}) {
  const blockFor = (label) => (story.labels ? story.labels[label] : null);
  let guard = 0;
  while (guard < 10000) {
    guard += 1;
    const block = blockFor(state.label);
    if (!block) {
      state.phase = 'error';
      state.view = { kind: 'error', message: 'Missing label: ' + state.label };
      return state;
    }
    if (state.index >= block.length) {
      return resolveEnding(story, state, story.defaultEnding);
    }
    const node = block[state.index];
    if (!node || typeof node !== 'object') {
      state.index += 1;
      continue;
    }

    if (node.scene != null) {
      const id = sceneIdOf(node);
      state.scene = id;
      if (!node.keepCast) state.stage = {};
      state.fx = {};
      state.index += 1;
      continue;
    }
    if (node.chapter) {
      state.chapter = clone(node.chapter);
      state.index += 1;
      continue;
    }
    if (node.music !== undefined) {
      state.music = node.music;
      state.index += 1;
      continue;
    }
    if (node.ambient !== undefined) {
      state.ambient = node.ambient;
      state.index += 1;
      continue;
    }
    if (node.fx !== undefined) {
      if (node.fx && typeof node.fx === 'object') {
        state.fx = { ...state.fx, ...node.fx };
      } else if (typeof node.fx === 'string') {
        const isOff = node.on === false;
        if (isOff) delete state.fx[node.fx];
        else state.fx[node.fx] = node.intensity != null ? node.intensity : true;
      }
      state.index += 1;
      continue;
    }
    if (node.show) {
      const ids = Array.isArray(node.show) ? node.show : [node.show];
      ids.forEach((id) => {
        state.stage[id] = {
          pos: node.pos || (state.stage[id] && state.stage[id].pos) || 'center',
          mood: node.mood || (state.stage[id] && state.stage[id].mood) || 'calm',
          flip: !!node.flip
        };
      });
      state.index += 1;
      continue;
    }
    if (node.hideAll) {
      state.stage = {};
      state.index += 1;
      continue;
    }
    if (node.hide) {
      const ids = Array.isArray(node.hide) ? node.hide : [node.hide];
      ids.forEach((id) => { delete state.stage[id]; });
      state.index += 1;
      continue;
    }
    if (node.flag || node.memory || node.flags || node.memories) {
      applyEffects(state, node);
      if (node.memory) state.events.push({ type: 'memory', id: node.memory });
      state.index += 1;
      continue;
    }
    if (node.goto) {
      state.label = node.goto;
      state.index = 0;
      continue;
    }
    if (node.if !== undefined) {
      const ok = conditionMet(state, node.if);
      if (ok && node.to) {
        state.label = node.to;
        state.index = 0;
        continue;
      }
      if (!ok && node.elseTo) {
        state.label = node.elseTo;
        state.index = 0;
        continue;
      }
      state.index += 1;
      continue;
    }
    if (node.sfx) {
      state.events.push({ type: 'sfx', name: node.sfx });
      state.index += 1;
      continue;
    }
    if (node.effect) {
      state.events.push({ type: 'effect', name: node.effect });
      state.index += 1;
      continue;
    }
    if (node.say !== undefined) {
      state.phase = 'say';
      state.view = {
        kind: 'say',
        who: node.say || null,
        text: node.text,
        style: node.style || (node.say ? 'speech' : 'narration'),
        anim: node.anim || null,
        gesture: node.gesture || null
      };
      state.events.push({ type: 'say', who: node.say || null });
      return state;
    }
    if (node.choice) {
      setViewForChoice(state, node);
      return state;
    }
    if (node.ending) {
      return resolveEnding(story, state, node.ending);
    }
    if (node.end) {
      return resolveEnding(story, state, node.end);
    }
    // Unknown node: skip safely.
    state.index += 1;
  }
  state.phase = 'error';
  state.view = { kind: 'error', message: 'Loop guard exceeded' };
  return state;
}

export function enter(story, state = createState(story), options = {}) {
  const next = clone(state);
  next.storyId = story.id;
  next.events = options.silent ? [] : (next.events || []);
  if (options.silent) next.events = [];
  return runLoop(next, story, options);
}

export function next(story, state) {
  if (state.phase !== 'say') return clone(state);
  const copy = clone(state);
  copy.events = [];
  copy.index += 1;
  return runLoop(copy, story);
}

export function choose(story, state, optionIndex) {
  if (state.phase !== 'choice') return clone(state);
  const node = currentNode(story, state);
  if (!node || !node.choice) return clone(state);
  const option = (node.choice.options || [])[optionIndex];
  if (!option || optionLocked(state, option)) return clone(state);
  const copy = clone(state);
  copy.events = [];
  if (option.flag) copy.flags[option.flag] = true;
  if (option.flags) option.flags.forEach((flag) => { copy.flags[flag] = true; });
  if (option.memory) {
    addMemory(copy, option.memory);
    copy.events.push({ type: 'memory', id: option.memory });
  }
  if (option.to) {
    copy.label = option.to;
    copy.index = 0;
  } else if (option.ending) {
    return resolveEnding(story, copy, option.ending);
  } else {
    copy.index += 1;
  }
  return runLoop(copy, story);
}

export function restart(story) {
  return enter(story, createState(story));
}

/** Restores a saved pointer/flags snapshot and reconstructs the current view. */
export function restore(story, saved) {
  if (!saved || !saved.label || !story.labels[saved.label]) return null;
  const base = emptyState(story.id);
  const state = {
    ...base,
    label: saved.label,
    index: Number.isInteger(saved.index) ? saved.index : 0,
    flags: { ...(saved.flags || {}) },
    memories: Array.isArray(saved.memories) ? saved.memories.slice() : [],
    stage: saved.stage && typeof saved.stage === 'object' ? clone(saved.stage) : {},
    scene: saved.scene || null,
    fx: saved.fx && typeof saved.fx === 'object' ? { ...saved.fx } : {},
    chapter: saved.chapter || null,
    music: saved.music || null,
    ambient: saved.ambient || null,
    ending: saved.ending || null
  };
  const block = story.labels[state.label];
  if (state.index < 0 || state.index >= block.length) {
    const restored = runLoop(state, story);
    restored.events = [];
    return restored;
  }
  const node = block[state.index];
  const keep = state;
  if (node && node.say !== undefined) {
    keep.phase = 'say';
    keep.view = {
      kind: 'say',
      who: node.say || null,
      text: node.text,
      style: node.style || (node.say ? 'speech' : 'narration'),
      anim: node.anim || null,
      gesture: node.gesture || null
    };
    return keep;
  }
  if (node && node.choice) {
    setViewForChoice(keep, node);
    return keep;
  }
  if (node && (node.ending || node.end)) {
    return resolveEnding(story, keep, node.ending || node.end);
  }
  const restored = runLoop(state, story);
  restored.events = [];
  return restored;
}

export function serialize(state) {
  return {
    label: state.label,
    index: state.index,
    flags: { ...state.flags },
    memories: state.memories.slice(),
    stage: clone(state.stage),
    scene: state.scene,
    fx: { ...state.fx },
    chapter: state.chapter ? clone(state.chapter) : null,
    music: state.music,
    ambient: state.ambient,
    ending: state.ending,
    phase: state.phase
  };
}

/** Validates a full story object for broken jumps, missing translations, etc. */
export function validateStory(story) {
  const errors = [];
  const labels = story && story.labels ? story.labels : {};
  const endings = story && story.endings ? story.endings : {};
  const characters = story && story.characters ? story.characters : {};
  const memories = story && story.memories ? story.memories : {};
  const scenes = new Set((story && story.scenes) || []);
  const flagsWritten = new Set();
  const flagsReferenced = new Set();
  const hasText = (value, where) => {
    if (!value || typeof value !== 'object') { errors.push(where + ': missing bilingual text'); return; }
    for (const lang of ['it', 'en']) {
      if (typeof value[lang] !== 'string' || !value[lang].trim()) errors.push(where + ': missing ' + lang + ' text');
    }
  };

  if (!story || !story.id) errors.push('story.id missing');
  for (const lang of ['it', 'en']) {
    if (!story.title || typeof story.title[lang] !== 'string' || !story.title[lang].trim()) errors.push('title missing ' + lang);
  }
  const start = (story && story.start) || 'start';
  if (!labels[start]) errors.push('start label missing: ' + start);
  if (!Object.keys(endings).length) errors.push('no endings defined');
  for (const [id, ending] of Object.entries(endings)) {
    hasText(ending.title, 'ending ' + id + ' title');
    hasText(ending.text, 'ending ' + id + ' text');
  }
  for (const [id, character] of Object.entries(characters)) {
    hasText(character.name, 'character ' + id + ' name');
  }
  for (const [id, memory] of Object.entries(memories)) {
    hasText(memory.title, 'memory ' + id + ' title');
    hasText(memory.text, 'memory ' + id + ' text');
  }
  for (const scene of scenes) {
    if (typeof scene !== 'string' || !scene) errors.push('invalid scene id: ' + scene);
  }

  const targets = [];
  const noteWrite = (name) => { if (name) flagsWritten.add(name); };
  const noteRead = (name) => { if (name) flagsReferenced.add(name); };

  for (const [label, block] of Object.entries(labels)) {
    if (!Array.isArray(block) || !block.length) { errors.push(label + ': empty label'); continue; }
    block.forEach((node, index) => {
      const where = label + '[' + index + ']';
      if (!node || typeof node !== 'object') { errors.push(where + ': node is not an object'); return; }
      if (node.scene != null) {
        const id = sceneIdOf(node);
        if (!id || !scenes.has(id)) errors.push(where + ': unknown scene ' + id);
      }
      if (node.show) {
        (Array.isArray(node.show) ? node.show : [node.show]).forEach((id) => {
          if (!characters[id]) errors.push(where + ': show unknown character ' + id);
          if (node.pos && !['left', 'center', 'right'].includes(node.pos)) errors.push(where + ': bad pos ' + node.pos);
        });
      }
      if (node.hide) (Array.isArray(node.hide) ? node.hide : [node.hide]).forEach((id) => {
        if (!characters[id]) errors.push(where + ': hide unknown character ' + id);
      });
      if (node.flag) noteWrite(node.flag);
      if (Array.isArray(node.flags)) node.flags.forEach(noteWrite);
      if (node.memory && !memories[node.memory]) errors.push(where + ': unknown memory ' + node.memory);
      if (Array.isArray(node.memories)) node.memories.forEach((id) => { if (!memories[id]) errors.push(where + ': unknown memory ' + id); });
      if (node.say !== undefined) {
        if (node.say !== null && !characters[node.say]) errors.push(where + ': say unknown character ' + node.say);
        hasText(node.text, where + ' say');
      }
      if (node.chapter) {
        hasText(node.chapter.title, where + ' chapter title');
        if (node.chapter.num == null) errors.push(where + ': chapter num missing');
      }
      if (node.choice) {
        const options = node.choice.options;
        if (!Array.isArray(options) || !options.length) errors.push(where + ': choice without options');
        else options.forEach((option, oi) => {
          const ow = where + '.choice[' + oi + ']';
          hasText(option.text, ow);
          if (option.to && !labels[option.to]) errors.push(ow + ': unknown target ' + option.to);
          if (!option.to) errors.push(ow + ': missing target');
          if (option.to) targets.push(option.to);
          if (option.needMemory && !memories[option.needMemory]) errors.push(ow + ': unknown needMemory ' + option.needMemory);
          if (option.needFlag) noteRead(option.needFlag);
          if (option.notFlag) noteRead(option.notFlag);
          if (option.flag) noteWrite(option.flag);
          if (Array.isArray(option.flags)) option.flags.forEach(noteWrite);
          if (option.memory && !memories[option.memory]) errors.push(ow + ': unknown memory ' + option.memory);
        });
        if (node.choice.prompt) hasText(node.choice.prompt, where + ' choice prompt');
      }
      if (node.goto) {
        if (!labels[node.goto]) errors.push(where + ': unknown goto ' + node.goto);
        targets.push(node.goto);
      }
      if (node.if !== undefined) {
        if (node.to) {
          if (!labels[node.to]) errors.push(where + ': unknown if.to ' + node.to);
          targets.push(node.to);
        }
        if (node.elseTo) {
          if (!labels[node.elseTo]) errors.push(where + ': unknown if.elseTo ' + node.elseTo);
          targets.push(node.elseTo);
        }
        const cond = node.if;
        if (cond && typeof cond === 'object') {
          if (cond.flag) noteRead(cond.flag);
          if (cond.notFlag) noteRead(cond.notFlag);
          if (cond.memory && !memories[cond.memory]) errors.push(where + ': unknown if.memory ' + cond.memory);
        } else if (typeof cond === 'string') {
          noteRead(cond);
        }
      }
      if (node.ending && !endings[node.ending]) errors.push(where + ': unknown ending ' + node.ending);
      if (node.end && !endings[node.end]) errors.push(where + ': unknown end ' + node.end);
    });
    const last = block[block.length - 1];
    const terminates = last && (last.goto || last.ending || last.end || last.choice || (last.if !== undefined && (last.to || last.elseTo)));
    if (!terminates) errors.push(label + ': label does not end with goto/choice/ending/if');
  }

  // Check every referenced flag is written somewhere (flags are created by story nodes/options).
  for (const [label, block] of Object.entries(labels)) {
    block.forEach((node, index) => {
      const check = (flagName, where) => {
        if (flagName && !flagsWritten.has(flagName)) errors.push(where + ': flag never set: ' + flagName);
      };
      if (node && node.if !== undefined) {
        const cond = node.if;
        if (typeof cond === 'string') check(cond, label + '[' + index + '].if');
        else if (cond && typeof cond === 'object') {
          check(cond.flag, label + '[' + index + '].if.flag');
          check(cond.notFlag, label + '[' + index + '].if.notFlag');
        }
      }
      if (node && node.choice && Array.isArray(node.choice.options)) {
        node.choice.options.forEach((option, oi) => {
          const where = label + '[' + index + '].choice[' + oi + ']';
          check(option.needFlag, where + '.needFlag');
          check(option.notFlag, where + '.notFlag');
        });
      }
    });
  }
  if (story.defaultEnding && !endings[story.defaultEnding]) errors.push('unknown defaultEnding: ' + story.defaultEnding);
  return errors;
}

export function storyStats(story) {
  let says = 0;
  let choices = 0;
  let endings = Object.keys(story.endings || {}).length;
  for (const block of Object.values(story.labels || {})) {
    for (const node of block) {
      if (node && node.say !== undefined) says += 1;
      if (node && node.choice) choices += 1;
    }
  }
  return { labels: Object.keys(story.labels || {}).length, says, choices, endings, memories: Object.keys(story.memories || {}).length };
}
