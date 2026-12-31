/* Payamazadi — manual serverless WebRTC pairing (offer/answer token via QR or copy-paste) */

import { BaseLink } from './link.js';
import { b64UrlToBytes, bytesToB64Url, utf8Decode, utf8Encode } from './crypto.js';

export const RTC_TOKEN_PREFIX = 'PAYAM1:';
const MAX_TOKEN_LENGTH = 24000;

export function encodeRtcToken(pkg) {
  return RTC_TOKEN_PREFIX + bytesToB64Url(utf8Encode(JSON.stringify(pkg)));
}

export function decodeRtcToken(token) {
  const clean = String(token || '').trim();
  if (!clean.startsWith(RTC_TOKEN_PREFIX) || clean.length > MAX_TOKEN_LENGTH) return null;
  try {
    const json = utf8Decode(b64UrlToBytes(clean.slice(RTC_TOKEN_PREFIX.length)));
    const pkg = JSON.parse(json);
    if (!pkg || pkg.v !== 1 || !['offer', 'answer'].includes(pkg.t)) return null;
    if (typeof pkg.c !== 'string' || !/^direct:[a-zA-Z0-9_-]{2,40}$/.test(pkg.c)) return null;
    if (typeof pkg.s !== 'string' || pkg.s.length < 80 || pkg.s.length > 16000 || !pkg.s.includes('v=0')) return null;
    return pkg;
  } catch (err) {
    return null;
  }
}

/* Also accept raw invite JSON copied from older/dev tools. */
export function parseRtcInput(token) {
  const decoded = decodeRtcToken(token);
  if (decoded) return decoded;
  const clean = String(token || '').trim();
  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const pkg = JSON.parse(clean);
      if (pkg && pkg.v === 1 && ['offer', 'answer'].includes(pkg.t) && typeof pkg.c === 'string' && /^direct:[a-zA-Z0-9_-]{2,40}$/.test(pkg.c) && typeof pkg.s === 'string' && pkg.s.includes('v=0')) return pkg;
    } catch (err) { /* ignore */ }
  }
  return null;
}

function waitForIce(pc, timeoutMs = 2800) {
  return new Promise(resolve => {
    if (!pc || pc.iceGatheringState === 'complete' || typeof pc.addEventListener !== 'function') {
      resolve();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { pc.removeEventListener('icegatheringstatechange', onChange); } catch (err) { /* ignore */ }
      try { pc.removeEventListener('icecandidate', onCandidate); } catch (err) { /* ignore */ }
      resolve();
    };
    const onChange = () => { if (pc.iceGatheringState === 'complete') finish(); };
    const onCandidate = event => { if (!event.candidate) finish(); };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onChange);
    pc.addEventListener('icecandidate', onCandidate);
  });
}

export function createManualRtc(options = {}) {
  const RTCCtor = options.RTCPeerConnection || globalThis.RTCPeerConnection || globalThis.webkitRTCPeerConnection;
  const iceConfig = { iceServers: Array.isArray(options.iceServers) ? options.iceServers : [] };
  const iceTimeout = options.iceTimeoutMs || 2800;
  const onLink = options.onLink || (() => {});
  const onState = options.onState || (() => {});
  const onError = options.onError || (() => {});
  let pc = null;
  let dc = null;
  let link = null;
  let convId = options.convId || '';
  let closed = false;
  let role = '';
  let timeoutTimer = 0;
  let wired = false;

  function setState(state, detail = '') {
    if (!closed || state === 'closed') onState(state, detail);
  }

  function createPeerConnection() {
    if (!RTCCtor) throw Object.assign(new Error('WebRTC unavailable'), { code: 'no-rtc' });
    pc = new RTCCtor({ iceServers: iceConfig.iceServers });
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (state === 'connected') {
        clearTimeout(timeoutTimer);
        setState('connected');
      } else if (state === 'failed') {
        setState('error');
        onError(Object.assign(new Error('connection failed'), { code: 'connection-failed' }));
      } else if (state === 'disconnected' || state === 'closed') {
        if (!closed) setState('closed');
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        setState('error');
        onError(Object.assign(new Error('ice failed'), { code: 'connection-failed' }));
      }
    };
  }

  function wireDataChannel(channel) {
    dc = channel;
    dc.binaryType = 'arraybuffer';
    dc.onopen = () => {
      if (closed) return;
      clearTimeout(timeoutTimer);
      if (!link) {
        link = new BaseLink({
          id: `rtc:${convId}`,
          transport: 'webrtc',
          remoteId: null,
          meta: {},
          sendFn: raw => {
            if (!dc || dc.readyState !== 'open') return false;
            try { dc.send(raw); return true; } catch (err) { return false; }
          },
          closeFn: () => close()
        });
        onLink(link);
      }
      setState('connected');
    };
    dc.onmessage = event => {
      const data = event.data;
      if (typeof data === 'string') {
        if (link) link._data(data);
      } else if (data && typeof data.text === 'function') {
        data.text().then(text => { if (link) link._data(text); }).catch(() => {});
      }
    };
    dc.onclose = () => {
      if (link) link._closed();
      if (!closed) setState('closed');
    };
    dc.onerror = () => {
      if (!closed) onError(Object.assign(new Error('data channel error'), { code: 'connection-failed' }));
    };
  }

  function wireNoTrickle(pcInstance) {
    if (wired) return;
    wired = true;
    pcInstance.addEventListener('icecandidate', event => {
      if (event.candidate && event.candidate.candidate) {
        onState('gathering');
      }
    });
  }

  async function createOffer() {
    if (!convId) convId = options.convId;
    role = 'offer';
    createPeerConnection();
    wireNoTrickle(pc);
    dc = pc.createDataChannel('payam', { ordered: true });
    wireDataChannel(dc);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    setState('gathering');
    await waitForIce(pc, iceTimeout);
    if (closed) return '';
    const sdp = pc.localDescription && pc.localDescription.sdp ? pc.localDescription.sdp : offer.sdp;
    setState('waiting');
    return encodeRtcToken({ v: 1, t: 'offer', c: convId, s: sdp });
  }

  async function acceptOffer(token) {
    const pkg = parseRtcInput(token);
    if (!pkg || pkg.t !== 'offer') throw Object.assign(new Error('Invalid invite'), { code: 'bad-package' });
    convId = pkg.c;
    role = 'answer';
    createPeerConnection();
    wireNoTrickle(pc);
    pc.ondatachannel = event => { wireDataChannel(event.channel); };
    await pc.setRemoteDescription({ type: 'offer', sdp: pkg.s });
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    setState('gathering');
    await waitForIce(pc, iceTimeout);
    if (closed) return '';
    const sdp = pc.localDescription && pc.localDescription.sdp ? pc.localDescription.sdp : answer.sdp;
    setState('connecting');
    return encodeRtcToken({ v: 1, t: 'answer', c: convId, s: sdp });
  }

  async function acceptAnswer(token) {
    const pkg = parseRtcInput(token);
    if (!pkg || pkg.t !== 'answer' || pkg.c !== convId) {
      throw Object.assign(new Error('Invalid answer'), { code: 'bad-package' });
    }
    if (!pc) throw Object.assign(new Error('Create an invite first'), { code: 'no-offer' });
    await pc.setRemoteDescription({ type: 'answer', sdp: pkg.s });
    setState('connecting');
    clearTimeout(timeoutTimer);
    timeoutTimer = setTimeout(() => {
      if (!link && !closed) {
        setState('error');
        onError(Object.assign(new Error('connection timeout'), { code: 'timeout' }));
      }
    }, options.connectTimeoutMs || 15000);
  }

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timeoutTimer);
    try { if (dc) dc.close(); } catch (err) { /* ignore */ }
    try { if (pc) pc.close(); } catch (err) { /* ignore */ }
    if (link && !link.closed) link._closed();
    onState('closed');
  }

  return {
    createOffer,
    acceptOffer,
    acceptAnswer,
    close,
    getConvId: () => convId,
    getRole: () => role,
    isOpen: () => !!(dc && dc.readyState === 'open'),
    getLink: () => link,
    _pc: () => pc
  };
}
