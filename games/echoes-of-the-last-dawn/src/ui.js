export const $ = (id) => document.getElementById(id);

const SPEAKER_META = {
  "Elia": { color: "#c14b3f", emblem: "⚔" },
  "Elia Venn": { color: "#c14b3f", emblem: "⚔" },
  "Toma": { color: "#6d8fd1", emblem: "🛡" },
  "Iria": { color: "#6fb98b", emblem: "♪" },
  "Mara": { color: "#e8c4d8", emblem: "✦" },
  "Il Custode del Rintocco": { color: "#f2d389", emblem: "◈" },
  "Il Custode": { color: "#f2d389", emblem: "◈" },
  "Renzo": { color: "#d4af5a", emblem: "🔔" },
  "Adele": { color: "#ffb24d", emblem: "🕯" },
  "Nino": { color: "#8ab8d0", emblem: "✧" },
  "Cera": { color: "#b7c4d8", emblem: "𝄞" },
  "Argo": { color: "#cfd4e6", emblem: "🎨" },
  "Araldo": { color: "#b0a88a", emblem: "🗝" },
  "Notturno": { color: "#8a93a8", emblem: "☾" },
  "Sibilla": { color: "#dfe2f0", emblem: "❖" },
  "La Dimenticata": { color: "#7ad4d0", emblem: "〰" },
  "La Maestra del Chiaroscuro": { color: "#cfd4e6", emblem: "🖌" },
  "La Maestra": { color: "#cfd4e6", emblem: "🖌" },
  "Il Giudice di Bronzo": { color: "#d4c48a", emblem: "⚖" },
  "Il Giudice": { color: "#d4c48a", emblem: "⚖" }
};

export function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}

export function typewrite(el, text, speed = 15) {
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

function renderSpeakerHeader(spEl, speaker, mood) {
  const card = spEl.closest(".narrative-card");
  if (card) {
    card.dataset.mood = mood || "neutral";
  }
  spEl.innerHTML = "";
  if (!speaker) {
    spEl.style.display = "none";
    return;
  }
  spEl.style.display = "flex";
  const meta = SPEAKER_META[speaker] || { color: "#d4af5a", emblem: "•" };
  const crest = document.createElement("span");
  crest.className = "speaker-crest";
  crest.textContent = meta.emblem;
  crest.style.borderColor = meta.color;
  crest.style.color = meta.color;
  const name = document.createElement("span");
  name.className = "speaker-name";
  name.textContent = speaker;
  name.style.color = meta.color;
  spEl.appendChild(crest);
  spEl.appendChild(name);
}

async function runInlineChoice(txEl, btnEl, choiceCfg) {
  btnEl.style.display = "none";
  const wrap = document.createElement("div");
  wrap.className = "inline-choices";
  txEl.parentNode.insertBefore(wrap, btnEl);

  const picked = await new Promise((resolve) => {
    for (const opt of choiceCfg.options) {
      const b = document.createElement("button");
      b.className = "btn inline-choice-btn";
      b.textContent = opt.label;
      b.addEventListener("click", () => resolve(opt));
      wrap.appendChild(b);
    }
  });

  wrap.remove();
  btnEl.style.display = "";
  return picked.reply || [];
}

export async function narrate(beats) {
  const sp = $("narr-speaker"), tx = $("narr-text"), btn = $("narr-next");
  showScreen("narrative-screen");
  skipAll = false;

  const queue = [...beats];
  while (queue.length > 0) {
    if (skipAll) break;
    const b = queue.shift();
    renderSpeakerHeader(sp, b.speaker || "", b.mood);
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
        if (!typing.isDone()) typing.finish();
        else advance();
      };
      const onKey = (e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onClick();
        }
      };
      btn.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
    });

    if (skipAll) break;

    if (b.choice && Array.isArray(b.choice.options)) {
      const replyBeats = await runInlineChoice(tx, btn, b.choice);
      if (replyBeats.length > 0) {
        queue.unshift(...replyBeats);
      }
    }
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
