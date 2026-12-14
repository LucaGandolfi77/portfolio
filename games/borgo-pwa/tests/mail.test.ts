import { describe, expect, it } from 'vitest';
import { INTERIOR_ACTIVITIES, INTERIOR_BY_ID } from '../src/data/interiors';
import { NPCS } from '../src/data/town';
import { topics } from '../src/game/memories';
import { deliverMail, findMail, mail, mailGoal, openMail } from '../src/game/mail';
import { hearTownRumour, nearbyChat, updateMemories } from '../src/game/social';
import { activeQuest, createInitialState, sanitizeState } from '../src/game/state';
import { objectiveTarget } from '../src/game/objectives';
import { postcard } from '../src/ui/mail';

function ready() {
  const s = createInitialState();
  Object.assign(s.life, { metCat: true, warm: true, bicycle: 4, helped: 1, ticket: 'broadcast' });
  updateMemories(s);
  return s;
}

describe('town mail', () => {
  it.each(topics)('tracks %s from a rumour to an illustrated card', (id) => {
    const s = ready();
    const item = mail[id];
    expect(INTERIOR_ACTIVITIES.find((a) => a.id === item.activity)?.interiorId).toBe(item.place);
    expect(findMail(s.life, item.activity)).toBeUndefined();
    expect(openMail(s.life, id)).toBe(true);
    expect(openMail(s.life, id)).toBe(false);
    s.life.tracked = `mail-${id}`;
    const saved = sanitizeState(s)!;
    expect(activeQuest(saved)).toBeNull();
    expect(objectiveTarget(saved, NPCS[0], NPCS)).toEqual(INTERIOR_BY_ID.get(item.place)!.exterior);
    expect(deliverMail(saved.life, item.recipient)).toBeUndefined();
    expect(findMail(saved.life, item.activity)).toBe(item);
    const found = sanitizeState(saved)!;
    const people = NPCS.map((p) => ({ ...p, x: p.x + 10 }));
    expect(objectiveTarget(found, NPCS[0], people)).toEqual(people.find((p) => p.id === item.recipient));
    expect(deliverMail(found.life, 'beppe')).toBeUndefined();
    expect(deliverMail(found.life, item.recipient)).toBe(item);
    const done = sanitizeState(found)!.life;
    expect(done.tracked).toBeNull();
    expect(done.mailbox[id]).toBe('sent');
    expect(deliverMail(done, item.recipient)).toBeUndefined();
    expect(openMail(done, id)).toBe(false);
    for (const lang of ['it', 'en'] as const) {
      const svg = postcard(id, lang);
      expect(svg).toContain(item.title[lang]);
      expect(svg).not.toContain('undefined');
    }
  });

  it('lets a player start from dialogue or from the cathedral chat', () => {
    const s = createInitialState();
    s.life.metCat = true;
    updateMemories(s);
    s.elapsed = 38;
    updateMemories(s);
    const chat = nearbyChat(s, NPCS[0])!;
    expect(chat.topic).toBe('cat');
    expect(openMail(s.life, chat.topic!)).toBe(true);
    const other = createInitialState();
    other.life.metCat = true;
    expect(hearTownRumour(other, 'ada')?.it).toContain(mail.cat.hint.it);
    expect(other.life.mailbox.cat).toBe('clue');
  });

  it('recovers old conversations and never hijacks the bread errand', () => {
    const s = ready();
    s.life.social.news.bread!.told = ['lidia'];
    s.life.tracked = 'bread';
    s.quests.bread = 'active';
    const old = JSON.parse(JSON.stringify(s));
    delete old.life.mailbox;
    const recovered = sanitizeState(old)!;
    expect(recovered.life.mailbox.bread).toBe('clue');
    expect(mailGoal(recovered.life)).toBeUndefined();
    expect(activeQuest(recovered)).toBe('bread');
    findMail(recovered.life, mail.bread.activity);
    deliverMail(recovered.life, 'lidia');
    expect(recovered.life.tracked).toBe('bread');
  });

  it('drops invalid mail and tracking without a story', () => {
    const s = createInitialState();
    s.life.tracked = 'mail-cat';
    s.life.mailbox.cat = 'sent';
    const loaded = sanitizeState(s)!;
    expect(loaded.life.tracked).toBeNull();
    expect(loaded.life.mailbox).toEqual({});
    expect(openMail(loaded.life, 'cat')).toBe(false);
  });
});
