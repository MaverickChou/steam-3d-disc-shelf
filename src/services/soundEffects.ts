/**
 * 100% 离线 Web Audio API 物理拟真音效引擎：
 * - playSlideOut(): 光盘盒从书架抽出时的轻微塑料/木架摩擦声
 * - playCaseOpen(): 蓝光盒卡扣弹开「咔哒」声
 * - playCaseClose(): 盒盖闭合的沉稳扣合声
 * - playDiscSpin(): 光盘吸入光驱并高速旋转的电机加速声
 * - playSlotThud(): 放回书架落位的实木闷响
 */

const SOUND_ENABLED_KEY = 'steam-3d-disc-shelf-sfx-enabled';

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;
  private lastSlideAt = 0;

  constructor() {
    try {
      const saved = window.localStorage.getItem(SOUND_ENABLED_KEY);
      if (saved === 'false') this.enabled = false;
    } catch {
      // ignore
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(val: boolean): void {
    this.enabled = val;
    try {
      window.localStorage.setItem(SOUND_ENABLED_KEY, String(val));
    } catch {
      // ignore
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.05;
      b1 = 0.985 * b1 + white * 0.08;
      data[i] = (b0 + b1 + white * 0.25) * 0.6;
    }
    return buffer;
  }

  /** 书架抽出 / 悬停轻滑声（带 90ms 节流，避免快速划过书脊时刷屏） */
  playSlideOut(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastSlideAt < 90) return;
    this.lastSlideAt = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.09);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = 1650 + Math.random() * 350;
    filter.frequency.setValueAtTime(baseFreq, t);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, t + 0.08);
    filter.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.085, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(t);
    noise.stop(t + 0.09);
  }

  /** 蓝光盒卡扣弹开「咔哒」声 */
  playCaseOpen(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    // 1. 高频塑料卡扣弹开瞬间
    const snap = ctx.createBufferSource();
    snap.buffer = this.createNoiseBuffer(ctx, 0.045);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, t);
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.16, t);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    snap.connect(hp);
    hp.connect(snapGain);
    snapGain.connect(ctx.destination);
    snap.start(t);
    snap.stop(t + 0.045);

    // 2. 空腔塑料盒体清脆共鸣
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.065);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.11, t);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  /** 盒盖合上扣紧声 */
  playCaseClose(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.075);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.15, t);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.085);

    const click = ctx.createBufferSource();
    click.buffer = this.createNoiseBuffer(ctx, 0.035);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1700, t);
    bp.Q.value = 1.8;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.12, t + 0.008);
    cGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
    click.connect(bp);
    bp.connect(cGain);
    cGain.connect(ctx.destination);
    click.start(t + 0.008);
    click.stop(t + 0.04);
  }

  /** 光盘吸入光驱并高速旋转加速声 */
  playDiscSpin(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    // 主轴电机低频嗡鸣加速
    const motor = ctx.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(115, t);
    motor.frequency.exponentialRampToValueAtTime(490, t + 0.58);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.exponentialRampToValueAtTime(1600, t + 0.55);

    const mGain = ctx.createGain();
    mGain.gain.setValueAtTime(0.0001, t);
    mGain.gain.linearRampToValueAtTime(0.085, t + 0.09);
    mGain.gain.setValueAtTime(0.075, t + 0.42);
    mGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);

    motor.connect(lp);
    lp.connect(mGain);
    mGain.connect(ctx.destination);
    motor.start(t);
    motor.stop(t + 0.68);

    // 气流/光头读取丝滑高频泛音
    const air = ctx.createBufferSource();
    air.buffer = this.createNoiseBuffer(ctx, 0.62);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + 0.56);
    bp.Q.value = 3.2;

    const aGain = ctx.createGain();
    aGain.gain.setValueAtTime(0.0001, t);
    aGain.gain.linearRampToValueAtTime(0.055, t + 0.12);
    aGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);

    air.connect(bp);
    bp.connect(aGain);
    aGain.connect(ctx.destination);
    air.start(t);
    air.stop(t + 0.62);
  }

  /** 放回木质书架的沉实落位声 */
  playSlotThud(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.095);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.105);

    const knock = ctx.createBufferSource();
    knock.buffer = this.createNoiseBuffer(ctx, 0.03);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(680, t);
    const kGain = ctx.createGain();
    kGain.gain.setValueAtTime(0.09, t);
    kGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
    knock.connect(lp);
    lp.connect(kGain);
    kGain.connect(ctx.destination);
    knock.start(t);
    knock.stop(t + 0.03);
  }
}

export const soundEffects = new SoundEffectsEngine();
