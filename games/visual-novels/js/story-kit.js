/* Tiny authoring helpers shared by the five Visual Novels scripts. */

export const T = (it, en) => ({ it, en });

/** A spoken or narrated line. who=null means narration. */
export const say = (who, it, en, extra = {}) => ({ say: who, text: T(it, en), ...extra });
export const narr = (it, en, extra = {}) => ({ say: null, text: T(it, en), ...extra });

export const show = (ids, pos = 'center', extra = {}) => ({
  show: Array.isArray(ids) ? ids : [ids],
  pos,
  ...extra
});
export const hide = (ids) => ({ hide: Array.isArray(ids) ? ids : [ids] });
export const scene = (id, extra = {}) => ({ scene: id, ...extra });
export const chapter = (num, it, en) => ({ chapter: { num, title: T(it, en) } });
export const memory = (id) => ({ memory: id });
export const flag = (name) => ({ flag: name });
export const fx = (name, extra = {}) => ({ fx: name, on: true, ...extra });
export const sfx = (name) => ({ sfx: name });
export const effect = (name) => ({ effect: name });
export const music = (name) => ({ music: name });
export const ambient = (name) => ({ ambient: name });
export const goto = (label) => ({ goto: label });
export const ending = (id) => ({ ending: id });
export const branch = (cond, to, elseTo) => ({ if: cond, to, elseTo });

export const option = (it, en, to, extra = {}) => ({ text: T(it, en), to, ...extra });
export const choice = (promptIt, promptEn, options) => ({
  choice: {
    prompt: promptIt || promptEn ? T(promptIt, promptEn) : null,
    options
  }
});
