export interface VoiceSignalPayload {
  fromUserId: string;
  signalType: 'offer' | 'answer' | 'ice';
  payload: unknown;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class VoiceMeshClient {
  private localStream: MediaStream | null = null;
  private pcs = new Map<string, RTCPeerConnection>();
  private audioElements = new Map<string, HTMLAudioElement>();
  private audioCtx: AudioContext | null = null;
  private vadTimer: number | null = null;
  private muted = false;
  private deafened = false;
  private listenOnly = false;
  private lastSpeaking = false;

  private onSignalOut: (toUserId: string, signalType: 'offer' | 'answer' | 'ice', payload: unknown) => void;
  private onSpeakingChange: (speaking: boolean) => void;

  constructor(opts: {
    onSignalOut: (toUserId: string, signalType: 'offer' | 'answer' | 'ice', payload: unknown) => void;
    onSpeakingChange: (speaking: boolean) => void;
  }) {
    this.onSignalOut = opts.onSignalOut;
    this.onSpeakingChange = opts.onSpeakingChange;
  }

  async startMicrophone(): Promise<{ ok: boolean; listenOnly: boolean; warning?: string }> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      this.listenOnly = true;
      this.muted = true;
      return {
        ok: true,
        listenOnly: true,
        warning: 'Browser microphone API unavailable — connected in listen-only mode.',
      };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.listenOnly = false;
      this.muted = false;
      this.applyMuteToTracks();
      this.startVoiceActivityDetector(stream);
      return { ok: true, listenOnly: false };
    } catch {
      this.listenOnly = true;
      this.muted = true;
      return {
        ok: true,
        listenOnly: true,
        warning: 'Microphone permission denied or no mic detected — listening only.',
      };
    }
  }

  private startVoiceActivityDetector(stream: MediaStream) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.vadTimer = window.setInterval(() => {
        if (this.muted || this.listenOnly) {
          if (this.lastSpeaking) {
            this.lastSpeaking = false;
            this.onSpeakingChange(false);
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          sum += data[i];
        }
        const avg = sum / Math.max(data.length, 1);
        const speaking = avg > 18;
        if (speaking !== this.lastSpeaking) {
          this.lastSpeaking = speaking;
          this.onSpeakingChange(speaking);
        }
      }, 180);
    } catch {
      // Optional VAD unavailable
    }
  }

  setMuted(muted: boolean) {
    this.muted = this.listenOnly ? true : muted;
    this.applyMuteToTracks();
    if (this.muted && this.lastSpeaking) {
      this.lastSpeaking = false;
      this.onSpeakingChange(false);
    }
  }

  setDeafened(deafened: boolean) {
    this.deafened = deafened;
    for (const audio of this.audioElements.values()) {
      audio.muted = deafened;
    }
  }

  private applyMuteToTracks() {
    if (!this.localStream) return;
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = !this.muted;
    }
  }

  private getOrCreatePeerConnection(remoteUserId: string): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') return null;
    const existing = this.pcs.get(remoteUserId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pcs.set(remoteUserId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else {
      // Receive remote voice audio even in listen-only mode
      try {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {
        // ignore older browsers
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.onSignalOut(remoteUserId, 'ice', event.candidate.toJSON());
      }
    };

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (!remoteStream) return;
      let audio = this.audioElements.get(remoteUserId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        this.audioElements.set(remoteUserId, audio);
      }
      audio.srcObject = remoteStream;
      audio.muted = this.deafened;
      audio.play().catch(() => {
        // Autoplay may wait for next user click; user clicked Join Voice so usually allowed
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(remoteUserId);
      }
    };

    return pc;
  }

  async initiateCallTo(remoteUserId: string) {
    const pc = this.getOrCreatePeerConnection(remoteUserId);
    if (!pc) return;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.onSignalOut(remoteUserId, 'offer', pc.localDescription);
    } catch {
      // Ignore signaling race
    }
  }

  async handleSignal(signal: VoiceSignalPayload) {
    const pc = this.getOrCreatePeerConnection(signal.fromUserId);
    if (!pc) return;

    try {
      if (signal.signalType === 'offer') {
        await pc.setRemoteDescription(
          new RTCSessionDescription(signal.payload as RTCSessionDescriptionInit)
        );
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.onSignalOut(signal.fromUserId, 'answer', pc.localDescription);
      } else if (signal.signalType === 'answer') {
        await pc.setRemoteDescription(
          new RTCSessionDescription(signal.payload as RTCSessionDescriptionInit)
        );
      } else if (signal.signalType === 'ice' && signal.payload) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.payload as RTCIceCandidateInit));
      }
    } catch {
      // Ignore stale ICE / SDP race
    }
  }

  removePeer(remoteUserId: string) {
    const pc = this.pcs.get(remoteUserId);
    if (pc) {
      pc.close();
      this.pcs.delete(remoteUserId);
    }
    const audio = this.audioElements.get(remoteUserId);
    if (audio) {
      audio.srcObject = null;
      this.audioElements.delete(remoteUserId);
    }
  }

  syncPeers(remotePeerIds: string[]) {
    const allowed = new Set(remotePeerIds);
    for (const id of Array.from(this.pcs.keys())) {
      if (!allowed.has(id)) {
        this.removePeer(id);
      }
    }
  }

  destroy() {
    if (this.vadTimer !== null) {
      window.clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    for (const id of Array.from(this.pcs.keys())) {
      this.removePeer(id);
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    this.lastSpeaking = false;
  }
}
