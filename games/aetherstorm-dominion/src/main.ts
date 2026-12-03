import './style.css';
import { COMMANDER_WARGEAR, FACTIONS } from './data/factions';
import { BIOME_MAPS } from './data/maps';
import type { FactionId } from './data/types';
import { BattleInput } from './input/BattleInput';
import { advanceCampaignAiTurn, getDailyChallengeConfig, loadProfile, saveProfile } from './meta/MetaState';
import { mountAssetViewer } from './render/AssetViewer';
import { BattleRenderer } from './render/BattleRenderer';
import { AICommander } from './sim/AICommander';
import { SIM_DT, SimWorld, type PlayerConfig } from './sim/SimWorld';
import { SoundEngine } from './audio/SoundEngine';
import { BattleHUD } from './ui/BattleHUD';
import { CommandBridge, type MatchLaunchConfig } from './ui/CommandBridge';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register('./sw.js', { scope: './' });
}

const sceneEl = document.getElementById('scene')!;
const uiEl = document.getElementById('ui')!;
const params = new URLSearchParams(window.location.search);

if (params.get('viewer') === '1') {
  void mountAssetViewer(sceneEl, uiEl);
} else {
  const profile = loadProfile();
  const sound = new SoundEngine();

  let activeRaf = 0;
  let activeRenderer: BattleRenderer | null = null;
  let activeInput: BattleInput | null = null;

  const launchMatch = (cfg: MatchLaunchConfig) => {
    cancelAnimationFrame(activeRaf);
    activeInput?.dispose();
    activeRenderer?.dispose();

    const map = BIOME_MAPS.find((m) => m.id === cfg.mapId) ?? BIOME_MAPS[0];
    const wargearBonuses = { hp: 0, damage: 0, speed: 0 };
    for (const wid of profile.equippedWargear) {
      const def = COMMANDER_WARGEAR.find((w) => w.id === wid);
      if (def) {
        wargearBonuses.hp += def.hpBonus;
        wargearBonuses.damage += def.damageBonus;
        wargearBonuses.speed += def.speedBonus;
      }
    }

    const honorGuardUnitIds = cfg.sectorId || cfg.mode === 'last_stand' ? profile.honorGuard : undefined;
    const allFactions = Object.keys(FACTIONS) as FactionId[];
    const players: PlayerConfig[] = [
      { id: 1, teamId: 1, faction: cfg.playerFaction, isAI: false, wargearBonuses, honorGuardUnitIds },
      { id: 2, teamId: 2, faction: cfg.enemyFaction, isAI: true, aiDifficulty: cfg.difficulty },
    ];

    if (cfg.format === '2v2') {
      players.push(
        { id: 3, teamId: 1, faction: allFactions[(allFactions.indexOf(cfg.playerFaction) + 2) % allFactions.length], isAI: true, aiDifficulty: cfg.difficulty },
        { id: 4, teamId: 2, faction: allFactions[(allFactions.indexOf(cfg.enemyFaction) + 2) % allFactions.length], isAI: true, aiDifficulty: cfg.difficulty },
      );
    } else if (cfg.format === 'ffa4') {
      players.push(
        { id: 3, teamId: 3, faction: 'scrap_horde', isAI: true, aiDifficulty: cfg.difficulty },
        { id: 4, teamId: 4, faction: 'chronos', isAI: true, aiDifficulty: cfg.difficulty },
      );
    }

    const world = new SimWorld(map, players, cfg.seed, cfg.victory, cfg.mode);
    const ai = new AICommander();
    const schemes: Record<number, typeof profile.paintSchemes[FactionId]> = {};
    for (const pl of players) {
      schemes[pl.id] = profile.paintSchemes[pl.faction];
    }

    const renderer = new BattleRenderer(sceneEl, world, schemes, sound, profile.equippedWargear);
    activeRenderer = renderer;

    let hud: BattleHUD;
    const input = new BattleInput(renderer.renderer.domElement, 1, world, renderer, {
      onSelectionChange: () => hud.render(),
      onTogglePause: () => hud.togglePause(),
      onToggleSlowMo: () => hud.toggleSlowMo(),
      onOpenRadial: (sx, sy, wx, wz) => hud.openRadial(sx, sy, wx, wz),
    });
    activeInput = input;

    hud = new BattleHUD(
      uiEl,
      world,
      input,
      renderer,
      sound,
      profile.lang,
      schemes,
      {
        onExitToMenu: (winnerId) => {
          cancelAnimationFrame(activeRaf);
          input.dispose();
          renderer.dispose();
          activeRenderer = null;
          activeInput = null;

          if (winnerId !== null) {
            const p1 = world.getPlayer(1);
            profile.totalSyncKills += p1.syncKills;
            if (world.winnerTeamId === p1.teamId) {
              profile.wins++;
              profile.honour += cfg.mode === 'last_stand' ? 3 : cfg.sectorId ? 2 : 1;
              if (cfg.sectorId) {
                const sec = profile.sectors.find((s) => s.id === cfg.sectorId);
                if (sec) sec.owner = cfg.playerFaction;
                advanceCampaignAiTurn(profile);
              }
            } else {
              profile.losses++;
            }
            saveProfile(profile);
          }
          bridge.mount();
        },
      },
      cfg.seed,
    );

    if (world.squads[0]) input.selectedSquadIds.add(world.squads[0].id);
    hud.render();

    window.addEventListener('resize', () => renderer.resize());

    let lastTime = performance.now();
    let accum = 0;
    let hudTimer = 0;

    const frame = (now: number) => {
      const rawDt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      input.updateCameraKeyboard(rawDt);

      if (!hud.paused && world.winnerId === null) {
        accum += rawDt * hud.simSpeed;
        while (accum >= SIM_DT) {
          ai.step(world, SIM_DT);
          world.step();
          accum -= SIM_DT;
        }
      }

      renderer.syncAndRender(world, input.selectedSquadIds, rawDt);

      hudTimer += rawDt;
      if (hudTimer >= 0.25) {
        hudTimer = 0;
        hud.render();
      }
      activeRaf = requestAnimationFrame(frame);
    };
    activeRaf = requestAnimationFrame(frame);
  };

  const bridge = new CommandBridge(sceneEl, uiEl, profile, launchMatch);

  if (params.get('mode') === 'daily') {
    const d = getDailyChallengeConfig();
    launchMatch({
      playerFaction: d.playerFaction,
      enemyFaction: d.enemyFaction,
      mapId: d.mapId,
      difficulty: 'warlord',
      victory: 'take_hold',
      format: '1v1',
      mode: 'skirmish',
      seed: d.seed,
    });
  } else {
    bridge.mount();
  }
}
