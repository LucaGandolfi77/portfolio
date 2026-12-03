export interface Mp3Preset {
  id: string;
  name: string;
  badge: string;
  kbps: 32 | 48 | 64 | 96 | 128 | 192 | 320;
  sampleRate: 16000 | 22050 | 24000 | 44100;
  channels: 1 | 2;
  description: string;
}

export const MP3_PRESETS: Mp3Preset[] = [
  {
    id: 'ultra_compact',
    name: 'Ultra-Compact Voice',
    badge: 'Smallest',
    kbps: 32,
    sampleRate: 16000,
    channels: 1,
    description: '~240 KB/min · Mono 16 kHz · Best for WhatsApp & huge books',
  },
  {
    id: 'pocket_book',
    name: 'Pocket Audiobook',
    badge: 'Balanced',
    kbps: 64,
    sampleRate: 22050,
    channels: 1,
    description: '~480 KB/min · Mono 22.05 kHz · Audible-class speech efficiency',
  },
  {
    id: 'podcast_std',
    name: 'Podcast Standard',
    badge: 'Recommended',
    kbps: 96,
    sampleRate: 24000,
    channels: 1,
    description: '~720 KB/min · Mono 24 kHz · Native Kokoro clarity',
  },
  {
    id: 'hifi_speech',
    name: 'Hi-Fi Broadcast',
    badge: 'Crisp',
    kbps: 128,
    sampleRate: 44100,
    channels: 2,
    description: '~960 KB/min · Stereo 44.1 kHz · Universal player compatibility',
  },
  {
    id: 'studio_master',
    name: 'Studio Master',
    badge: 'HQ',
    kbps: 192,
    sampleRate: 44100,
    channels: 2,
    description: '~1.44 MB/min · Stereo 44.1 kHz · Warm rich harmonics',
  },
  {
    id: 'archival_320',
    name: 'Archival 320k',
    badge: 'Max MP3',
    kbps: 320,
    sampleRate: 44100,
    channels: 2,
    description: '~2.4 MB/min · Stereo 44.1 kHz · Maximum LAME CBR fidelity',
  },
];
