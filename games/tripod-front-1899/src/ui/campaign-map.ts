import { CAMPAIGN_SECTORS, type CampaignSector } from '../data/campaign-1899.ts';
import { getLocale, t } from '../i18n/index.ts';
import { describeObjective } from './objective.ts';

export function renderCampaignMap(
  container: HTMLElement,
  starsBySector: Record<string, number>,
  selectedSectorId: string,
  onSelectSector: (sector: CampaignSector) => void,
  onLaunchSector: (sector: CampaignSector) => void,
  /** Offered on the first sector once the tutorial has been completed */
  onReplayTutorial?: () => void,
): void {
  const dict = t();
  const lang = getLocale();
  const totalStars = Object.values(starsBySector).reduce((a, b) => a + b, 0);
  const selected = CAMPAIGN_SECTORS.find((s) => s.id === selectedSectorId) ?? CAMPAIGN_SECTORS[0];

  const isUnlocked = (sector: CampaignSector): boolean => {
    if (sector.index === 1) return true;
    const prev = CAMPAIGN_SECTORS.find((s) => s.index === sector.index - 1);
    return prev ? (starsBySector[prev.id] ?? 0) > 0 : true;
  };

  const pinsHtml = CAMPAIGN_SECTORS.map((s) => {
    const stars = starsBySector[s.id] ?? 0;
    const unlocked = isUnlocked(s);
    const active = s.id === selected.id;
    const cls = [
      'map-pin',
      s.playerFaction === 'martians' ? 'pin-mars' : 'pin-coalition',
      active ? 'is-active' : '',
      !unlocked ? 'is-locked' : '',
      stars > 0 ? 'is-cleared' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return `<button class="${cls}" style="left:${s.mapX}%;top:${s.mapY}%" data-sector="${s.id}" aria-label="${lang === 'it' ? s.nameIt : s.nameEn}">
      <span>${s.index}</span>
    </button>`;
  }).join('');

  const selectedUnlocked = isUnlocked(selected);
  const selectedStars = starsBySector[selected.id] ?? 0;

  container.innerHTML = `
    <div class="panel-card">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${dict.warmap.title}</h2>
          <p class="panel-sub">${dict.warmap.subtitle}</p>
        </div>
        <div class="medal-pill">★ ${totalStars} / 36</div>
      </div>

      <div class="england-map" role="region" aria-label="1899 Southern England Map">
        <svg viewBox="0 0 100 75" class="england-svg" preserveAspectRatio="none" aria-hidden="true">
          <path d="M5,15 L92,10 L96,44 L86,66 L12,70 L4,45 Z" fill="rgba(212,154,58,0.08)" stroke="rgba(212,154,58,0.35)" stroke-width="0.6"/>
          <path d="M2,50 Q35,52 58,43 T98,42" fill="none" stroke="#38bdf8" stroke-width="2.1" opacity="0.55"/>
          <text x="52" y="40" fill="#93c5fd" font-size="3.2" font-family="Georgia,serif" opacity="0.7">R. THAMES</text>
        </svg>
        ${pinsHtml}
      </div>

      <div class="sector-brief">
        <div class="sector-brief-top">
          <span class="badge ${selected.playerFaction === 'martians' ? 'badge-mars' : 'badge-brass'}">
            ${dict.warmap.playAs}: ${dict.factions[selected.playerFaction].short}
          </span>
          <span class="stars-row">${'★'.repeat(selectedStars)}${'☆'.repeat(3 - selectedStars)}</span>
        </div>
        <h3>${selected.index}. ${lang === 'it' ? selected.nameIt : selected.nameEn}</h3>
        <p>${lang === 'it' ? selected.briefIt : selected.briefEn}</p>
        <p class="sector-objective"><strong>${dict.objective.label}:</strong> ${describeObjective(selected.objective)}</p>
        <button class="btn-primary" id="btn-launch-sector" ${!selectedUnlocked ? 'disabled' : ''}>
          ${selectedUnlocked ? dict.warmap.deploySector : dict.warmap.locked}
        </button>
        ${selected.index === 1 && onReplayTutorial ? `<button class="btn-secondary" id="btn-replay-tutorial">${dict.tutorial.replay}</button>` : ''}
      </div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-sector]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = CAMPAIGN_SECTORS.find((s) => s.id === btn.dataset.sector);
      if (found) onSelectSector(found);
    });
  });

  container.querySelector('#btn-replay-tutorial')?.addEventListener('click', () => onReplayTutorial?.());

  const launchBtn = container.querySelector<HTMLButtonElement>('#btn-launch-sector');
  launchBtn?.addEventListener('click', () => {
    if (selectedUnlocked) onLaunchSector(selected);
  });
}
