// A small stand-in for the Web Audio API that records what is scheduled.
class Param {
  constructor(value = 0) {
    this.value = value
    this.events = []
  }
  setValueAtTime(v, t) { this.events.push(['set', v, t]); return this }
  linearRampToValueAtTime(v, t) { this.events.push(['linear', v, t]); return this }
  exponentialRampToValueAtTime(v, t) { this.events.push(['exp', v, t]); return this }
  setTargetAtTime(v, t, c) { this.events.push(['target', v, t, c]); return this }
  cancelScheduledValues(t) { this.events.push(['cancel', t]); return this }
}

class Node {
  constructor(ctx, kind) {
    this.ctx = ctx
    this.kind = kind
    this.connections = []
    ctx.nodes.push(this)
  }
  connect(node) { this.connections.push(node); return node }
  disconnect() { this.connections = [] }
}

class Source extends Node {
  start(when = 0) { this.started = when }
  stop(when = this.ctx.currentTime) { this.stopped = when }
}

export class FakeAudioContext {
  constructor() {
    this.state = 'suspended'
    this.currentTime = 0
    this.sampleRate = 3000
    this.nodes = []
    this.destination = { kind: 'destination' }
    FakeAudioContext.created.push(this)
  }
  async resume() { this.state = 'running' }
  async suspend() { this.state = 'suspended' }
  createGain() { const n = new Node(this, 'gain'); n.gain = new Param(1); return n }
  createBiquadFilter() { const n = new Node(this, 'filter'); n.frequency = new Param(350); n.Q = new Param(1); return n }
  createOscillator() { const n = new Source(this, 'oscillator'); n.frequency = new Param(440); return n }
  createBufferSource() { return new Source(this, 'buffer') }
  createBuffer(channels, length) {
    return { length, getChannelData: () => new Float32Array(length), copyToChannel() {} }
  }
  of(kind) { return this.nodes.filter((n) => n.kind === kind) }
}
FakeAudioContext.created = []
