/*
 * EMICICLO · Rendering dei Pannelli UI (Alleanze, Decreti, Dati Reali, Tabellone)
 */
import { TOPICS, TOPIC_LABELS } from "../engine/model.js";
import { getCoalitionSummary, groupAffinity } from "../engine/coalition.js";
import { AMENDMENTS } from "../engine/vote-sim.js";

function esc(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderAulaPanel(container, state, lastVote, selectedGroup) {
  const sum = getCoalitionSummary(state);
  let html = "";

  if (state.mode === "legislatura") {
    const approved = state.history.filter((h) => h.passed).length;
    html += `
      <div class="card objective-card">
        <div class="card-row">
          <strong>OBJECTIVE · OBIETTIVO</strong>
          <span class="pill ${approved >= 7 ? "ok" : "warn"}">${approved}/7</span>
        </div>
        <p class="muted small-p">
          Approve at least 7 of the 10 acts and keep the government's confidence.
          Approva almeno 7 atti su 10 e non perdere la fiducia.
        </p>
      </div>
    `;
  }

  if (selectedGroup) {
    const role = state.coalition[selectedGroup.id] || "opp";
    const roleLabel = role === "gov" ? "Maggioranza" : role === "ext" ? "Appoggio Esterno" : "Opposizione";
    html += `
      <div class="card compact-card">
        <div class="card-row">
          <div class="group-badge">
            <span class="dot" style="background:${esc(selectedGroup.color)}"></span>
            <strong>${esc(selectedGroup.abbr)}</strong>
            <span class="muted">${esc(selectedGroup.name)}</span>
          </div>
          <span class="pill">${selectedGroup.seats} seggi</span>
        </div>
        <div class="mini-metrics">
          <span>Ruolo: <b>${roleLabel}</b></span>
          <span>Coesione: <b>${Math.round(selectedGroup.cohesion * 100)}%</b></span>
          <span>Presenza: <b>${Math.round(selectedGroup.attendance * 100)}%</b></span>
        </div>
      </div>
    `;
  }

  if (lastVote) {
    const statusCls = lastVote.govCrisis ? "crisis" : (lastVote.passed ? "passed" : "rejected");
    const statusTxt = lastVote.govCrisis
      ? "FIDUCIA RESPINTA · CRISI DI GOVERNO!"
      : (lastVote.passed ? "APPROVATO" : "RESPINTO");

    html += `
      <div class="scoreboard-card ${statusCls}">
        <div class="sb-header">
          <span class="sb-tag">${esc(lastVote.actType)} · ${esc(lastVote.actNumber)}</span>
          <span class="sb-verdict">${statusTxt}</span>
        </div>
        <div class="sb-title">${esc(lastVote.actTitle)}</div>
        <div class="led-grid">
          <div class="led fav"><small>FAVOREVOLI</small><strong>${lastVote.fav}</strong></div>
          <div class="led con"><small>CONTRARI</small><strong>${lastVote.con}</strong></div>
          <div class="led ast"><small>ASTENUTI</small><strong>${lastVote.ast}</strong></div>
          <div class="led abs"><small>ASSENTI</small><strong>${lastVote.abs}</strong></div>
        </div>
        <div class="sb-meta-row">
          <span>Presenti: <b>${lastVote.present}</b> (Quorum ${lastVote.quorumOk ? "OK" : "MANCATO"})</span>
          <span>Franchi tiratori: <b>${lastVote.rebels}</b></span>
        </div>
        ${lastVote.realOutcome ? `
          <div class="real-compare">
            <span>Voto reale Camera:</span>
            <b>${lastVote.realOutcome.fav} Fav · ${lastVote.realOutcome.con} Con · ${lastVote.realOutcome.ast} Ast (${lastVote.realOutcome.passed ? "Approvato" : "Respinto"})</b>
          </div>
        ` : ""}
      </div>
    `;
  } else {
    html += `
      <div class="card">
        <div class="card-row">
          <strong>Situazione Aula (400 seggi)</strong>
          <span class="pill ${sum.hasAbsoluteMajority ? "ok" : "warn"}">
            ${sum.govSeats} / 201 Maggioranza
          </span>
        </div>
        <p class="muted small-p">
          Tocca un settore dell'emiciclo per ispezionare un gruppo, gestisci partiti e alleanze in <strong>Alleanze</strong> oppure porta un provvedimento al voto in <strong>Decreti</strong>.
        </p>
      </div>
    `;
  }

  if (state.history.length > 0) {
    html += `<div class="section-lbl">CRONOLOGIA VOTAZIONI</div><div class="hist-list">`;
    for (const h of state.history.slice(0, 5)) {
      html += `
        <div class="hist-item">
          <span class="dot ${h.passed ? "dot-ok" : "dot-no"}"></span>
          <span class="hist-title">${esc(h.title)}</span>
          <span class="hist-num">${h.fav}-${h.con}</span>
        </div>
      `;
    }
    html += `</div>`;
  }

  container.innerHTML = html;
}

export function renderAlleanzePanel(container, state) {
  const sum = getCoalitionSummary(state);
  const sorted = state.groups.slice().sort((a, b) => b.seats - a.seats);
  const leadGov = sum.govGroups[0] || sorted[0];

  let html = `
    <div class="card">
      <div class="card-row">
        <div>
          <strong>Coalizione di Governo</strong>
          <div class="muted small-p">Maggioranza: <b>${sum.govSeats}</b> (+${sum.extSeats} est.) · Armonia ${sum.internalHarmony}%</div>
        </div>
        <button type="button" class="btn-accent" id="btn-open-party-modal">+ Nuovo Partito</button>
      </div>
      <div class="coalition-bar">
        <div class="cb-gov" style="width:${(sum.govSeats / 400) * 100}%"></div>
        <div class="cb-ext" style="width:${(sum.extSeats / 400) * 100}%"></div>
        <div class="cb-mid-line" title="Soglia 201"></div>
      </div>
    </div>
    <div class="group-list">
  `;

  for (const g of sorted) {
    const role = state.coalition[g.id] || "opp";
    const aff = leadGov && leadGov.id !== g.id ? groupAffinity(state, g.id, leadGov.id) : 100;
    html += `
      <div class="group-card">
        <div class="gc-top">
          <div class="group-badge">
            <span class="dot" style="background:${esc(g.color)}"></span>
            <strong>${esc(g.abbr)}</strong>
            <span class="gc-name">${esc(g.name)}</span>
          </div>
          <div class="gc-right">
            <span class="aff-pill">Aff. ${aff}%</span>
            <span class="pill">${g.seats}</span>
          </div>
        </div>
        <div class="role-switch" data-group="${esc(g.id)}">
          <button type="button" class="role-btn ${role === "gov" ? "active gov" : ""}" data-role="gov">Governo</button>
          <button type="button" class="role-btn ${role === "ext" ? "active ext" : ""}" data-role="ext">App. Esterno</button>
          <button type="button" class="role-btn ${role === "opp" ? "active opp" : ""}" data-role="opp">Opposizione</button>
        </div>
      </div>
    `;
  }

  html += `</div>`;
  container.innerHTML = html;
}

export function renderDecretiPanel(container, state, draft) {
  const selectedAct = state.acts.find((a) => a.id === draft.selectedActId) || state.acts[0];

  let html = `
    <div class="card">
      <div class="seg-toggle" role="tablist">
        <button type="button" class="seg-btn ${draft.source === "real" ? "active" : ""}" data-src="real">📜 Atti Reali Camera</button>
        <button type="button" class="seg-btn ${draft.source === "custom" ? "active" : ""}" data-src="custom">✍️ Scrivi Decreto</button>
      </div>
  `;

  if (draft.source === "real") {
    html += `
      <label class="field-lbl" for="act-select">Provvedimento da dati.camera.it</label>
      <select id="act-select" class="select-input">
        ${state.acts.map((a) => `
          <option value="${esc(a.id)}" ${a.id === selectedAct.id ? "selected" : ""}>
            [${esc(a.type)}] ${esc(a.title.slice(0, 62))}${a.title.length > 62 ? "…" : ""}
          </option>
        `).join("")}
      </select>
      <div class="act-preview">
        <div class="muted small-p">${esc(selectedAct.number)} · ${esc(selectedAct.date)} · Tema: <b>${esc(TOPIC_LABELS[selectedAct.topic] || selectedAct.topic)}</b></div>
        ${selectedAct.realOutcome ? `<div class="muted small-p">Esito storico: ${selectedAct.realOutcome.fav} Fav / ${selectedAct.realOutcome.con} Con</div>` : ""}
      </div>
    `;
  } else {
    html += `
      <label class="field-lbl" for="custom-act-title">Titolo del Decreto / DDL</label>
      <input id="custom-act-title" class="text-input" type="text" maxlength="80" value="${esc(draft.customTitle)}" placeholder="Es. Decreto-Legge Taglio Cuneo & Rinnovabili">
      <div class="two-cols">
        <div>
          <label class="field-lbl" for="custom-act-type">Tipo Atto</label>
          <select id="custom-act-type" class="select-input">
            <option value="DL" ${draft.customType === "DL" ? "selected" : ""}>Decreto-Legge (D.L.)</option>
            <option value="DDL" ${draft.customType === "DDL" ? "selected" : ""}>Disegno di Legge (DDL)</option>
            <option value="COST" ${draft.customType === "COST" ? "selected" : ""}>Riforma Cost. (≥201)</option>
          </select>
        </div>
        <div>
          <label class="field-lbl" for="custom-act-topic">Materia Principale</label>
          <select id="custom-act-topic" class="select-input">
            ${TOPICS.map((t) => `<option value="${t}" ${draft.customTopic === t ? "selected" : ""}>${esc(TOPIC_LABELS[t])}</option>`).join("")}
          </select>
        </div>
      </div>
      <label class="field-lbl" for="custom-act-dir">Orientamento sulla materia (${draft.customDir > 0 ? "+" : ""}${draft.customDir})</label>
      <input id="custom-act-dir" class="range-input" type="range" min="-100" max="100" step="10" value="${draft.customDir}">
    `;
  }

  html += `
    </div>
    <div class="card">
      <div class="section-lbl">EMENDAMENTI & TATTICA D'AULA</div>
      <div class="chip-grid">
        ${AMENDMENTS.map((am) => `
          <button type="button" class="chip-btn ${draft.amendmentIds.includes(am.id) ? "active" : ""}" data-amend="${esc(am.id)}">
            ${esc(am.label)}
          </button>
        `).join("")}
      </div>
      <div class="tactic-row">
        <label class="toggle-pill ${draft.secretVote ? "active" : ""}">
          <input type="checkbox" id="chk-secret" ${draft.secretVote ? "checked" : ""}>
          <span>🤫 Voto Segreto</span>
        </label>
        <label class="toggle-pill ${draft.confidenceVote ? "active" : ""}">
          <input type="checkbox" id="chk-confidence" ${draft.confidenceVote ? "checked" : ""}>
          <span>⚖️ Questione di Fiducia</span>
        </label>
      </div>
      <button type="button" class="vote-cta" id="btn-call-vote">🔔 CHIAMA LA VOTAZIONE IN AULA</button>
    </div>
  `;

  container.innerHTML = html;
}

export function renderDatiPanel(container, state, syncStatus) {
  const m = state.meta;
  const total = state.groups.reduce((s, g) => s + g.seats, 0);

  container.innerHTML = `
    <div class="card">
      <div class="card-row">
        <strong>Open Data Camera dei Deputati</strong>
        <span class="pill ok">${total} Seggi</span>
      </div>
      <p class="muted small-p">
        Fonte: <b>${esc(m.source)}</b> · Legislatura: <b>${esc(m.legislature)}</b><br>
        Snapshot offline: <b>${esc(m.generatedAt)}</b> · Atti censiti: <b>${state.acts.length}</b><br>
        Licenza: <b>${esc(m.license)}</b>
      </p>
      <button type="button" class="btn-accent full-btn" id="btn-live-sync">🔄 Verifica Aggiornamento Live SPARQL</button>
      ${syncStatus ? `<p class="sync-note">${esc(syncStatus)}</p>` : ""}
    </div>

    <div class="card">
      <div class="section-lbl">METRICHE REALI PER GRUPPO</div>
      <div class="data-table">
        ${state.groups.slice().sort((a, b) => b.seats - a.seats).map((g) => `
          <div class="dt-row">
            <span class="dot" style="background:${esc(g.color)}"></span>
            <span class="dt-abbr">${esc(g.abbr)}</span>
            <span class="dt-val">${g.seats} seggi</span>
            <span class="dt-val">Coes. ${Math.round(g.cohesion * 100)}%</span>
            <span class="dt-val">Pres. ${Math.round(g.attendance * 100)}%</span>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}
