import { Acoustics } from './Acoustics';
import { surfaces, type Surface } from './Footfalls';
import { DistrictSoundscape } from './DistrictSoundscape';
import type { IdentityWeight } from '../data/districtIdentities';
import type { RadioStation } from '../data/transport';
/* Every sound is synthesised at runtime. No audio files, no network. */
export class AudioEngine {
  acoustics?: Acoustics;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private muffle: BiquadFilterNode | null = null;
  private fogged = false;
  private noise: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private waterGain: GainNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private waterLevel = 0;
  private rainGain?: GainNode;
  private rainFilter?: BiquadFilterNode;
  private rainMode = 0;
  private bellHour = -1;
  private quiet = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private scoreBus: GainNode | null = null;
  private scoreVoices = new Set<OscillatorNode>();
  private started = false;
  private volume = 0.7;
  private dusk = 0;
  private flying = 0;
  private birdTimer = 2.5;
  private stepFlip = false;
  private festivalActive = false;
  private festivalTimer = 0;
  private festivalStep = 0;
  private radioEnabled = false;
  private radioBus:GainNode|null=null;
  private radioTimer = 0;
  private radioStep = 0;
  private districts: DistrictSoundscape | null = null;
  private districtMix: IdentityWeight[] = [];
  private districtNight = false;
  private districtLanguage: 'it'|'en' = 'it';
  private announcementTimer = 15;
  private announcementIndex = 0;
  private station: RadioStation = 'borgo';

  start(): void {
    if (this.started) {
      void this.context?.resume();
      return;
    }
    type AudioConstructor = typeof AudioContext;
    const Ctor: AudioConstructor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioConstructor }).webkitAudioContext;
    if (!Ctor) return;

    try {
      this.context = new Ctor();
      this.started = true;
      this.master = this.context.createGain();
      this.master.gain.value = this.volume * 0.9;
      // A low-pass at the end of the chain: open, except in the thick fog that muffles the town.
      this.muffle = this.context.createBiquadFilter();
      this.muffle.type = 'lowpass';
      this.muffle.frequency.value = 20000;
      this.master.connect(this.muffle).connect(this.context.destination);
      this.acoustics=new Acoustics(this.context,this.master);
      this.radioBus=this.context.createGain();this.radioBus.connect(this.master);

      this.noise = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
      const data = this.noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }

      const source = this.context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      this.windFilter = this.context.createBiquadFilter();
      this.windFilter.type = 'lowpass';
      this.windFilter.frequency.value = 420;
      this.windGain = this.context.createGain();
      this.windGain.gain.value = 0.03;
      source.connect(this.windFilter).connect(this.windGain).connect(this.master);
      source.start();

      const waterSource = this.context.createBufferSource();
      waterSource.buffer = this.noise;
      waterSource.loop = true;
      this.waterFilter = this.context.createBiquadFilter();
      this.waterFilter.type = 'bandpass';
      this.waterFilter.frequency.value = 620;
      this.waterFilter.Q.value = 0.7;
      this.waterGain = this.context.createGain();
      this.waterGain.gain.value = 0.0001;
      waterSource.connect(this.waterFilter).connect(this.waterGain).connect(this.acoustics.water.input);
      waterSource.start();
      const rain = this.context.createBufferSource();
      rain.buffer = this.noise;
      rain.playbackRate.value = 1.31;
      rain.loop = true;
      this.rainGain = this.context.createGain();
      this.rainGain.gain.value = 0;
      this.rainFilter = this.context.createBiquadFilter();
      this.rainFilter.type = 'lowpass';
      rain.connect(this.rainFilter).connect(this.rainGain).connect(this.master);
      rain.start();
      this.waterGain.gain.setTargetAtTime(0.0001 + this.waterLevel * 0.045, this.context.currentTime, 0.2);
      this.districts = new DistrictSoundscape(this.context,this.master,this.noise);

      this.engineOsc = this.context.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 58;
      this.engineFilter = this.context.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineGain = this.context.createGain();
      this.engineGain.gain.value = 0.0001;
      this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();

      void this.context.resume();
    } catch {
      this.context = null;
      this.started = false;
    }
  }

  /** Tap the game mix without requesting microphone or system audio access. */
  recordingOutput(): {stream: MediaStream; release: () => void} | null {
    if (!this.context || !this.master) return null;
    const destination = this.context.createMediaStreamDestination();
    const master = this.master;
    master.connect(destination);
    let released = false;
    return {
      stream: destination.stream,
      release: () => {
        if (released) return;
        released = true;
        master.disconnect(destination);
        destination.stream.getTracks().forEach(track => track.stop());
      }
    };
  }

  startScore(): void {
    this.stopScore();
    if (!this.context || !this.master) return;
    this.scoreBus = this.context.createGain();
    this.scoreBus.gain.value = 0.65;
    this.scoreBus.connect(this.master);
  }

  scoreNote(midi: number, duration: number, level: number, delay: number, wave: OscillatorType): void {
    if (!this.context || !this.scoreBus) return;
    const ctx = this.context, bus = this.scoreBus;
    const start = ctx.currentTime + Math.max(0, delay);
    const end = start + Math.max(0.08, duration);
    const osc = ctx.createOscillator(), envelope = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + Math.min(.035, duration / 4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(envelope).connect(bus);
    this.scoreVoices.add(osc);
    osc.onended = () => {
      this.scoreVoices.delete(osc);
      osc.disconnect(); envelope.disconnect();
    };
    osc.start(start); osc.stop(end + .02);
  }

  stopScore(): void {
    for (const voice of this.scoreVoices) {
      try { voice.stop(); } catch { /* Already ended. */ }
    }
    this.scoreVoices.clear();
    this.scoreBus?.disconnect();
    this.scoreBus = null;
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume * 0.9, this.context.currentTime, 0.04);
    }
  }

  setDusk(t: number): void {
    this.dusk = Math.max(0, Math.min(1, t));
    this.applyAmbience();
  }

  setWeather(rain:boolean, indoors=false, night=false, minute=-1) {
    if(!this.context || !this.rainGain || !this.rainFilter)return;
    const mode = rain ? (indoors ? 1 : 2) : 0;
    this.quiet = night || rain || indoors;
    if(mode!==this.rainMode){
      this.rainMode=mode;
      const now=this.context.currentTime;
      this.rainFilter.frequency.setTargetAtTime(indoors?730:5600,now,.25);
      this.rainGain.gain.setTargetAtTime(mode===2?.095:mode===1?.051:0,now,.3);
    }
    if(night && minute>=0 && minute%60===0 && minute!==this.bellHour){
      this.bellHour=minute;
      const level=.024;
      this.tone(261.6,3.8,'sine',level,0,this.acoustics?.tower.input);
      this.tone(524.5,2.1,'sine',level*.52,.06,this.acoustics?.tower.input);
      this.tone(261.6,3.2,'sine',level*.6,1.5,this.acoustics?.tower.input);
    }
  }

  /** Thick fog: sounds lose their edge and carry less (the Bassa mornings). */
  setFog(thick: boolean): void {
    if (thick === this.fogged) return;
    this.fogged = thick;
    if (!this.context || !this.muffle) return;
    const now = this.context.currentTime;
    this.muffle.frequency.setTargetAtTime(thick ? 1500 : 20000, now, 0.8);
    this.muffle.Q.setTargetAtTime(thick ? 0.4 : 0.7, now, 0.8);
  }

  setWater(level: number): void {
    this.waterLevel = Math.max(0, Math.min(1, level));
    if (!this.context || !this.waterGain) return;
    this.waterGain.gain.setTargetAtTime(0.0001 + this.waterLevel * 0.045, this.context.currentTime, 0.25);
  }

  setFlight(active: boolean, ratio: number): void {
    this.flying = active ? 0.4 + Math.max(0, Math.min(1, ratio)) * 0.6 : 0;
    this.applyAmbience();
  }

  setEngine(active: boolean, ratio: number, kind: 'car' | 'bike'): void {
    if (!this.context || !this.engineGain || !this.engineOsc || !this.engineFilter) return;
    const now = this.context.currentTime;
    const speed = Math.max(0, Math.min(1, ratio));
    const target = active ? (kind === 'car' ? 0.014 + speed * 0.04 : 0.005 + speed * 0.014) : 0.0001;
    this.engineGain.gain.setTargetAtTime(target, now, 0.09);
    this.engineOsc.frequency.setTargetAtTime(
      (kind === 'car' ? 52 : 88) + speed * (kind === 'car' ? 96 : 62),
      now,
      0.12
    );
    this.engineFilter.frequency.setTargetAtTime(260 + speed * 620, now, 0.14);
  }

  horn(): void {
    this.tone(392, 0.34, 'sawtooth', 0.032, 0);
    this.tone(494, 0.32, 'sawtooth', 0.026, 0.015);
  }

  shutter(): void {
    this.tone(1450, 0.035, 'square', 0.03, 0);
    this.tone(760, 0.06, 'triangle', 0.022, 0.045);
    this.tone(1100, 0.04, 'sine', 0.015, 0.11);
  }

  bikeBell(): void {
    this.tone(1500, 0.13, 'triangle', 0.045, 0);
    this.tone(1770, 0.18, 'triangle', 0.035, 0.16);
  }

  trainWhistle(): void {
    this.tone(311, 0.8, 'sawtooth', 0.025, 0,this.acoustics?.train.input);
    this.tone(392, 0.78, 'sawtooth', 0.022, 0.07,this.acoustics?.train.input);
    this.tone(466, 0.72, 'sine', 0.018, 0.14,this.acoustics?.train.input);
  }

  bump(): void {
    if (!this.context || !this.noise || !this.master) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = 0.52;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 170;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
    source.stop(now + 0.28);
  }

  private applyAmbience(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(
        0.03 + this.dusk * 0.012 + this.flying * 0.045,
        now,
        0.35
      );
    }
    if (this.windFilter) {
      this.windFilter.frequency.setTargetAtTime(420 - this.dusk * 130 + this.flying * 260, now, 0.35);
    }
  }

  setDistricts(mix:IdentityWeight[],night:boolean,language:'it'|'en'='it'):void {
    this.districtMix=mix;this.districtNight=night;this.districtLanguage=language;
  }

  /** What the station voice reads: lines built from the departures board (empty: the generic ones). */
  private stationLines:string[]=[];
  setStationLines(lines:string[]):void { this.stationLines=lines; }

  private stationAnnouncement(dt:number):void {
    const station=this.districtMix.find(w=>w.id==='stazione'||w.id==='scalo');
    if(!station || station.weight<.7 || this.volume<=.01) {this.announcementTimer=15;return;}
    this.announcementTimer-=dt;
    if(this.announcementTimer>0 || typeof window==='undefined' || !('speechSynthesis' in window))return;
    const speech=window.speechSynthesis;
    const lang=this.districtLanguage;
    const voice=speech.getVoices().find(v=>v.localService && v.lang.toLowerCase().startsWith(lang));
    // The railway chime remains available when the device has no local voice.
    if(!voice || speech.speaking || speech.pending) {this.announcementTimer=12;return;}
    const lines=this.stationLines.length ? this.stationLines : lang==='it'
      ? ['Borgo informa. Il prossimo treno è in arrivo al binario uno.','Si prega di allontanarsi dalla linea gialla.']
      : ['Borgo station. The next train is arriving on platform one.','Please stand behind the yellow line.'];
    // A three-note chime first, as in Italian stations, then the voice.
    this.tone(659.3,.5,'sine',.03,0);this.tone(523.3,.5,'sine',.03,.32);this.tone(392,.7,'sine',.03,.64);
    const utterance=new SpeechSynthesisUtterance(lines[this.announcementIndex++%lines.length]);
    utterance.voice=voice;utterance.lang=voice.lang;utterance.volume=this.volume*.35;utterance.rate=.9;
    utterance.rate=.92;setTimeout(()=>speech.speak(utterance),1300);this.announcementTimer=this.stationLines.length?24:42;
  }

  update(dt: number): void {
    if (!this.started || !this.context) return;
    this.districts?.update(this.districtMix,dt,this.districtNight);
    this.stationAnnouncement(dt);
    if (this.radioEnabled) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) {
        // A small original, locally synthesised station ident. Its pace leaves
        // room for the town ambience and requires no downloaded audio assets.
        const notes = this.station === 'jazz' ? [293.66,349.23,440,523.25,493.88,440,349.23,329.63] :
          this.station === 'night' ? [220,329.63,261.63,392,329.63,261.63] :
          [392,523.25,587.33,523.25,440,392,329.63,392];
        const note = notes[this.radioStep++ % notes.length];
        this.tone(note, 0.28, 'sine', 0.014, 0,this.radioBus);
        if (this.radioStep % 4 === 1) this.tone(note / 2, 0.42, 'triangle', 0.008, 0.03,this.radioBus);
        this.radioTimer = this.station === 'night' ? .72 : this.station === 'jazz' ? .38 : .46;
      }
    }
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      if (!this.quiet) this.chirp();
      const base = 3.4 + Math.random() * 6;
      this.birdTimer = base * (1 + this.dusk * 1.8);
    }
    if (this.festivalActive) {
      this.festivalTimer -= dt;
      if (this.festivalTimer <= 0) {
        const melody = [392, 523.25, 659.25, 523.25, 440, 587.33, 698.46, 587.33];
        this.tone(melody[this.festivalStep % melody.length], 0.32, 'triangle', 0.012, 0);
        if (this.festivalStep % 4 === 0) {
          this.tone(melody[this.festivalStep % melody.length] / 2, 0.5, 'sine', 0.008, 0.02);
        }
        for(const [index,id] of ['bell','rail','water','cafe','bike','steps','music'].entries()){
          if(!this.instruments.includes(id)||this.festivalStep%4!==index%4)continue;
          this.tone(melody[this.festivalStep%8]*[2,0.5,1.5,1,3,0.25,2][index],0.15+index*0.04,index%2?'triangle':'sine',0.008,index*0.035);
        }
        this.festivalStep += 1;
        this.festivalTimer = 0.58;
      }
    }
  }

  townMotif(notes: readonly number[]): void {
    const scale = [261.63, 329.63, 392, 523.25, 440];
    // A note past the scale (the time mirror's [5,3,0]) used to throw on a non-finite frequency mid-warp.
    notes.forEach((note, index) => { const f = scale[note]; if (f) this.tone(f, 0.42, 'triangle', 0.032, index * 0.24); });
  }

  setStation(station: RadioStation): void {
    if (station !== this.station) { this.station = station; this.radioStep = 0; this.radioTimer = 0; }
  }

  setRadioSpeech(speaking:boolean):void {
    if(this.context && this.radioBus)
      this.radioBus.gain.setTargetAtTime(speaking?.22:1,this.context.currentTime,.065);
  }

  setRadio(enabled: boolean): void {
    if (enabled && !this.radioEnabled) this.radioTimer = 0;
    this.radioEnabled = enabled;
  }

  private instruments:readonly string[]=[];
  setSounds(ids:readonly string[]){ this.instruments=ids; }
  pianoKey(key: number): void {
    const frequency = 261.6256 * 2 ** (key / 12);
    this.tone(frequency, 1.6, 'sine', 0.095, 0);
    this.tone(frequency * 2, 0.72, 'triangle', 0.026, 0);
    this.tone(frequency * 3, 0.27, 'sine', 0.012, 0);
  }

  playNote(n:number){ this.tone([261.63,329.63,392,523.25][n%4],0.36,'triangle',0.085,0); }

  setFestival(active: boolean): void {
    if (active && !this.festivalActive) {
      this.festivalTimer = 0;
      this.festivalStep = 0;
    }
    this.festivalActive = active;
  }

  festivalStart(): void {
    const notes = [261.63, 329.63, 392, 523.25];
    notes.forEach((frequency, index) => {
      this.tone(frequency, 0.6, 'triangle', 0.045, index * 0.08);
    });
  }

  applause(): void {
    if (!this.context || !this.noise || !this.master) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    for (let burst = 0; burst < 3; burst++) {
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      source.playbackRate.value = 1.2 + burst * 0.12;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1000 + burst * 220;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + burst * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.05, now + burst * 0.18 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + burst * 0.18 + 0.7);
      source.connect(filter).connect(gain).connect(this.master);
      source.start(now + burst * 0.18);
      source.stop(now + burst * 0.18 + 0.75);
    }
  }

  /** Air-raid siren: a slow rising and falling wail. */
  airRaidSiren(): void {
    if (!this.context || !this.master) return;
    const ctx = this.context, now = ctx.currentTime;
    const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(380, now);
    for (let i = 0; i < 3; i++) {
      osc.frequency.linearRampToValueAtTime(640, now + 1 + i * 2.6);
      osc.frequency.linearRampToValueAtTime(380, now + 2.3 + i * 2.6);
    }
    filter.type = 'lowpass'; filter.frequency.value = 1100;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.03, now + 0.8);
    gain.gain.setValueAtTime(0.03, now + 7);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 8.2);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(now); osc.stop(now + 8.3);
  }

  /** Era set pieces: bell strokes, steam whistle, horns and a drone hum, quieter with distance. */
  eraSound(kind: 'horn'|'bell'|'whistle'|'hum', variant: string, distance: number): void {
    const level = 1 / (1 + distance / 45);
    if (!(level > 0.02) || !this.context || !this.master) return;
    if (kind === 'bell') {
      this.tone(196, 2.6, 'sine', 0.11 * level, 0);
      this.tone(196 * 2.76, 1.4, 'sine', 0.04 * level, 0);
      this.tone(196 * 5.4, 0.7, 'sine', 0.014 * level, 0);
    } else if (kind === 'whistle') {
      this.tone(523.25, 1.7, 'triangle', 0.07 * level, 0);
      this.tone(659.25, 1.7, 'triangle', 0.055 * level, 0);
      this.tone(262, 1.7, 'sine', 0.05 * level, 0);
    } else if (kind === 'hum') {
      this.tone(150, 3, 'sine', 0.05 * level, 0);
      this.tone(153, 3, 'sine', 0.04 * level, 0);
      this.tone(600, 2.4, 'triangle', 0.008 * level, 0);
    } else if (variant === 'buccina') {
      this.tone(147, 1.3, 'sawtooth', 0.05 * level, 0);
      this.tone(220, 1.1, 'sawtooth', 0.03 * level, 0.5);
    } else if (variant === 'scooter') {
      this.tone(720, 0.16, 'square', 0.022 * level, 0);
      this.tone(720, 0.16, 'square', 0.022 * level, 0.24);
    } else {
      this.tone(420, 0.34, 'square', 0.03 * level, 0);
      this.tone(525, 0.34, 'square', 0.025 * level, 0);
    }
  }

  /** Fighter flyby: a droning engine that swells and falls away, quieter with distance. */
  fighterPass(distance: number): void {
    if (!this.context || !this.master) return;
    const level = 0.045 / (1 + distance / 70);
    const ctx = this.context, now = ctx.currentTime;
    const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.linearRampToValueAtTime(150, now + 1.6);
    osc.frequency.linearRampToValueAtTime(82, now + 4.2);
    filter.type = 'lowpass'; filter.frequency.value = 700;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 1.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.3);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(now); osc.stop(now + 4.4);
  }

  /** Falling-bomb whistle, quieter with distance. */
  bombWhistle(distance: number): void {
    if (!this.context || !this.master) return;
    const level = 0.05 / (1 + distance / 50);
    const ctx = this.context, now = ctx.currentTime;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1900, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 3.2);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.3);
    osc.connect(gain).connect(this.master);
    osc.start(now); osc.stop(now + 3.4);
  }

  /** Short tyre squeal for hard braking or a slide; level 0..1. */
  screech(level: number): void {
    if (!this.context || !this.noise || !this.master || !(level > 0.05)) return;
    const ctx = this.context, now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.Q.value = 9;
    band.frequency.setValueAtTime(2300, now);
    band.frequency.linearRampToValueAtTime(1900, now + 0.4);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09 * Math.min(1, level), now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    source.connect(band).connect(gain).connect(this.master);
    source.start(now, Math.random()); source.stop(now + 0.45);
  }

  /** Two-tone horn of a modern train (high speed: brighter), quieter with distance. */
  railHorn(highspeed: boolean, distance: number): void {
    const level = 1 / (1 + distance / 60);
    if (!(level > 0.04)) return;
    const [a, b] = highspeed ? [554, 698] : [440, 523];
    this.tone(a, 0.55, 'sawtooth', 0.02 * level, 0);
    this.tone(b, 0.55, 'sawtooth', 0.018 * level, 0);
    this.tone(a * 0.98, 0.7, 'sawtooth', 0.02 * level, 0.7);
  }

  /** Rolling wheels and air of a passing train; call about twice a second while one is close. */
  railRumble(level: number, highspeed: boolean): void {
    if (!this.context || !this.noise || !this.master || !(level > 0.03)) return;
    const ctx = this.context, now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = highspeed ? 0.9 : 0.6;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = highspeed ? 1400 : 650;
    const gain = ctx.createGain();
    const peak = Math.min(0.12, 0.12 * level);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.12);
    gain.gain.setValueAtTime(peak, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now, Math.random()); source.stop(now + 0.65);
  }

  /** Level-crossing bell: one "ding", repeated by the caller. */
  crossingBell(distance: number): void {
    const level = 1 / (1 + distance / 25);
    if (!(level > 0.05)) return;
    this.tone(1318, 0.22, 'triangle', 0.03 * level, 0);
    this.tone(2637, 0.14, 'sine', 0.008 * level, 0);
  }

  /** A startled passer-by: a quick rising "ehi!" made of two short tones, quieter with distance. */
  startle(distance: number): void {
    const level = 1 / (1 + distance / 12);
    if (!(level > 0.05)) return;
    this.tone(330, 0.12, 'triangle', 0.035 * level, 0);
    this.tone(495, 0.18, 'triangle', 0.03 * level, 0.1);
  }

  /** Explosion: low thump and a rumbling noise tail, attenuated by distance. */
  blast(distance: number): void {
    const level = Math.min(1, 1.3 / (1 + distance / 40));
    this.tone(48, 1.3, 'sine', 0.16 * level, 0);
    if (!this.context || !this.noise || !this.master) return;
    const ctx = this.context, now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = 0.5;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 2.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.24 * level, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now, Math.random()); source.stop(now + 2.5);
  }

  firework(): void {
    this.tone(72, 0.7, 'sine', 0.06, 0);
    if (!this.context || !this.noise || !this.master) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = 0.42;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
    source.stop(now + 0.95);
  }

  footstep(running: boolean, surface:Surface = 'asphalt'): void {
    if (!this.context || !this.noise || !this.master) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = (running ? 1.25 : 1) * (0.9 + Math.random() * 0.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const [frequency, duration, resonance]=surfaces[surface];
    filter.frequency.value = frequency * (this.stepFlip ? 1.07 : .93);
    filter.Q.value = resonance;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(running ? 0.075 : 0.05, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.acoustics?.room ?? this.master);
    source.start(now, Math.random());
    source.stop(now + duration + .02);
    if(surface==='wood' || surface==='marble' || surface==='stone')
      this.tone(surface==='wood'?132:240,.08,'sine',running?.022:.014,0,this.acoustics?.room);
    this.stepFlip = !this.stepFlip;
  }

  pickup(): void {
    this.tone(680, 0.14, 'triangle', 0.07, 0);
    this.tone(1020, 0.2, 'triangle', 0.05, 0.07);
  }

  questComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((frequency, index) => {
      this.tone(frequency, 0.55, 'triangle', 0.06, index * 0.09);
    });
  }

  ui(): void {
    this.tone(660, 0.06, 'sine', 0.025, 0);
  }

  deny(): void {
    this.tone(196, 0.16, 'sine', 0.04, 0);
  }

  /** Steaming espresso hiss followed by a warm ceramic cup clink. */
  espresso(): void {
    if (this.context && this.noise && this.master) {
      const ctx = this.context;
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      source.playbackRate.value = 1.9;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2100;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.036, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      source.connect(filter).connect(gain).connect(this.master);
      source.start(now);
      source.stop(now + 0.6);
    }
    this.tone(2420, 0.08, 'sine', 0.025, 0.48);
    this.tone(3180, 0.1, 'sine', 0.02, 0.55);
  }

  /** Resonant Romanesque cathedral pipe organ triad. */
  organChord(): void {
    const chord = [146.83, 220, 293.66, 369.99, 440, 587.33];
    chord.forEach((freq, idx) => {
      this.tone(freq, 2.4, idx < 2 ? 'sawtooth' : 'triangle', idx < 2 ? 0.018 : 0.024, idx * 0.03,this.acoustics?.room);
    });
  }

  /** Short Verdi-inspired theatrical overture fanfare for Teatro Magnani. */
  overture(): void {
    const notes = [392, 493.88, 587.33, 783.99, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      this.tone(freq, idx === notes.length - 1 ? 0.9 : 0.24, 'triangle', 0.042, idx * 0.11);
    });
  }

  /** Bright ascending chime when crossing a Giro del Centro checkpoint. */
  checkpoint(): void {
    this.tone(587.33, 0.14, 'triangle', 0.055, 0);
    this.tone(880, 0.24, 'triangle', 0.055, 0.075);
  }

  /** Crisp net swish + brief crowd cheer for PalaPratizzoli hoop shot. */
  swish(): void {
    this.tone(720, 0.1, 'triangle', 0.04, 0);
    this.tone(1080, 0.16, 'sine', 0.035, 0.09);
    this.applause();
  }

  bell(): void {
    if (!this.context || !this.master) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const partials = [
      { frequency: 196, gain: 0.09, decay: 3.6 },
      { frequency: 392.4, gain: 0.06, decay: 3.1 },
      { frequency: 588.2, gain: 0.04, decay: 2.6 },
      { frequency: 785.8, gain: 0.03, decay: 2.2 },
      { frequency: 982.5, gain: 0.018, decay: 1.7 }
    ];
    for (const partial of partials) {
      const oscillator = ctx.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = partial.frequency;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(partial.gain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);
      oscillator.connect(gain).connect(this.acoustics?.tower.input ?? this.master);
      oscillator.start(now);
      oscillator.stop(now + partial.decay + 0.1);
    }
    this.tone(130.8, 2.8, 'sine', 0.05, 0,this.acoustics?.tower.input);
  }

  private chirp(): void {
    if (!this.context) return;
    const ctx = this.context;
    const now = ctx.currentTime + Math.random() * 0.2;
    const base = 1900 + Math.random() * 900;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
      const oscillator = ctx.createOscillator();
      oscillator.type = 'sine';
      const start = now + i * 0.11;
      oscillator.frequency.setValueAtTime(base, start);
      oscillator.frequency.exponentialRampToValueAtTime(base * 1.35, start + 0.05);
      oscillator.frequency.exponentialRampToValueAtTime(base * 0.85, start + 0.11);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.02, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
      oscillator.connect(gain).connect(this.master!);
      oscillator.start(start);
      oscillator.stop(start + 0.14);
    }
  }

  private tone(
    frequency: number,
    duration: number,
    type: OscillatorType,
    gainValue: number,
    delay: number,
    destination:GainNode|null=null
  ): void {
    if (!this.context || !this.master) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(destination ?? this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }
}
