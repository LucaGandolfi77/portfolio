export const $ = (id) => document.getElementById(id);

export function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}

export function typewrite(el, text, speed = 16) {
  el.textContent = "";
  let i = 0;
  let timer = null;
  let settled = false;
  let resolveDone;
  const done = new Promise((resolve) => { resolveDone = resolve; });

  const finish = () => {
    if (settled) return;
    settled = true;
    if (timer) { clearInterval(timer); timer = null; }
    el.textContent = text;
    resolveDone();
  };

  if (!text) {
    finish();
  } else {
    timer = setInterval(() => {
      i++;
      el.textContent = text.slice(0, i);
      if (i >= text.length) finish();
    }, speed);
  }

  return { done, finish, isDone: () => settled };
}

let skipAll = false;
let advanceCurrent = null;
export function skipNarration() {
  skipAll = true;
  if (advanceCurrent) advanceCurrent();
}

export async function narrate(beats) {
  const sp = $("narr-speaker"), tx = $("narr-text"), btn = $("narr-next");
  showScreen("narrative-screen");
  skipAll = false;
  for (const b of beats) {
    if (skipAll) break;
    sp.textContent = b.speaker || "";
    btn.style.visibility = "hidden";
    const typing = typewrite(tx, b.text);
    btn.style.visibility = "visible";
    await new Promise((res) => {
      let settled = false;
      const advance = () => {
        if (settled) return;
        settled = true;
        advanceCurrent = null;
        window.removeEventListener("keydown", onKey);
        btn.removeEventListener("click", onClick);
        res();
      };
      advanceCurrent = advance;
      const onClick = () => {
        // First tap completes the line; the next one moves on. This also
        // cancels the old interval, so a previous line can never keep typing
        // over the next speaker's text.
        if (!typing.isDone()) typing.finish();
        else advance();
      };
      const onKey = (e) => {
        if (e.key === " " || e.key === "Enter") onClick();
      };
      btn.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
    });
    if (skipAll) break;
  }
  showScreen("game-screen");
}

export function showChoice(text, options) {
  return new Promise((res) => {
    showScreen("choice-screen");
    $("choice-text").textContent = text;
    const a = $("choice-a"), b = $("choice-b");
    a.textContent = options[0].label;
    b.textContent = options[1].label;
    const pick = (opt) => () => { res(opt.key); };
    a.onclick = pick(options[0]);
    b.onclick = pick(options[1]);
  });
}

export function showEnding(ending) {
  $("ending-kicker").textContent = ending.kicker;
  $("ending-title").textContent = ending.title;
  $("ending-text").textContent = ending.text;
  showScreen("ending-screen");
}
