// All processors on this audio thread use one WASM heap. Rust owns each
// processor's delay lines and filter state until the node is disconnected.
let core
class RustProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super()
    if (!core) {
      const { module, bytes } = options.processorOptions
      core = new WebAssembly.Instance(module || new WebAssembly.Module(bytes)).exports
    }
    this.wasm = core
    this.handle = core.init()
    this.offset = core.buffer(this.handle)
    this.port.onmessage = (event) => {
      if (event.data === 'stop' && this.handle) {
        core.release(this.handle)
        this.handle = 0
        this.port.close()
      }
    }
  }
  samples() {
    // WebAssembly.Memory.grow detaches old views when a new node is added.
    if (!this.view?.length) this.view = new Float32Array(core.memory.buffer, this.offset, 256)
    return this.view
  }
}
// Sequence tags keep the performer on the audio clock. Never wait in process().
// Switch to the continuously running Rust lead when a return misses its slot.
class ProReturn {
  constructor({ port, blocks, settings }) {
    this.port = port
    this.blocks = blocks
    this.seq = Math.floor(currentFrame / 128) >>> 0
    this.queue = new Array(64)
    // Reserve ~5 ms inside the selected buffer. Fade out while the last
    // contiguous samples are still available, never by repeating a stale frame.
    this.fadeBlocks = Math.min(Math.floor(blocks / 3), Math.ceil(sampleRate * 0.005 / 128))
    this.resumeBlocks = Math.ceil(sampleRate * 0.014 / 128)
    // Keep one short scheduling hiccup from starving the following good frames.
    this.maxPending = Math.max(12, Math.ceil(blocks / 2) + 6)
    this.inFlight = 0
    this.blend = 0
    this.misses = 0
    this.frames = 0
    this.stable = 0
    this.active = true
    port.onmessage = ({ data }) => {
      if (data === 'offline') return this.close()
      this.inFlight = Math.max(0, this.inFlight - 1)
      const first = new Uint32Array(data, 0, 1)[0]
      for (let k = 0; k < 2; k++) {
        const id = (first + k) >>> 0
        if ((this.seq - id) >>> 0 <= this.blocks)
          this.queue[id % 64] = { id, samples: new Float32Array(data, 4 + 512 * k, 128) }
      }
    }
    this.configure(settings)
  }
  configure(settings) {
    if (!this.active) return
    if (this.settings && Object.keys(settings).every(key => this.settings[key] === settings[key])) return
    this.settings = settings
    this.port.postMessage(settings)
  }
  close() {
    this.active = false
    this.port.close()
  }
  send(input) {
    if (!this.active || this.inFlight >= this.maxPending) return
    // Two audio quanta per exchange halve scheduling and socket overhead.
    const buffer = this.pending ?? new ArrayBuffer(1028)
    const samples = new Float32Array(buffer, this.pending ? 516 : 4, 128)
    for (let i = 0; i < 128; i++) samples[i] = 0.5 * (input[i] + input[i + 128])
    if (!this.pending) {
      new Uint32Array(buffer, 0, 1)[0] = this.seq
      this.pending = buffer
      return
    }
    this.pending = undefined
    this.port.postMessage(buffer, [buffer])
    this.inFlight++
  }
  mix(output, port, amount) {
    const id = (this.seq - this.blocks) >>> 0
    const packet = this.queue[id % 64]
    let available = 0
    while (available <= this.fadeBlocks) {
      const next = (id + available) >>> 0
      if (this.queue[next % 64]?.id !== next) break
      available++
    }
    this.stable = this.active && available > this.fadeBlocks ? this.stable + 1 : 0
    const online = this.stable >= this.resumeBlocks && amount > 0
    const step = 1 / this.fadeBlocks
    const requested = online ? amount : 0
    const target = Math.max(this.blend - step, Math.min(this.blend + step, requested))
    if (available) {
      for (let i = 0; i < 128; i++) {
        const wet = this.blend + (target - this.blend) * ((i + 1) / 128)
        const pro = packet.samples[i]
        output[i] += wet * (pro - output[i])
        output[i + 128] += wet * (pro - output[i + 128])
      }
      this.queue[id % 64] = undefined
    } else if (this.active && this.frames >= this.blocks) this.misses++
    this.blend = available ? target : 0
    this.seq = (this.seq + 1) >>> 0
    if (++this.frames === this.blocks + this.resumeBlocks || this.frames % 150 === 0) {
      port.postMessage({ online, misses: this.misses })
    }
  }
}
class VoiceTune extends RustProcessor {
  constructor(options) {
    super(options)
    const release = this.port.onmessage
    this.port.onmessage = (event) => {
      if (event.data === 'stop') {
        this.pro?.close()
        release(event)
      } else if (event.data.port) {
        this.pro = new ProReturn(event.data)
        this.returnGrain = (2000 * (event.data.blocks * 128 + event.data.delay)) / sampleRate
      } else if (this.handle) this.configure(event.data)
    }
    this.count = 0
    this.configure(options.processorOptions.settings)
  }
  configure(settings) {
    this.settings = settings
    const v = settings.vocal
    if (settings.performance && core.pitch_setup) {
      const controls = this.samples()
      controls.fill(0)
      controls.set(settings.performance)
      core.pitch_setup(this.handle, sampleRate)
    }
    if (this.pro && v) {
      this.pro.configure(settings.pro ?? { ...this.pro.settings, speed: v.Speed, humanize: v.Humanize, flex: v.Flex })
    }
    if (v)
      core.vocal(
        this.handle,
        v.Humanize ?? 0,
        v.Tolerance ?? 0,
        v.Reference ?? 440,
        v.Vibrato ?? 0,
        v['Vib rate'] ?? 5.6,
        v['Vib delay'] ?? 200,
        v.Flex ?? 0,
        v.Fine ?? 0,
        v['Low note'] ?? 64,
        v['High note'] ?? 1050,
        v['Pitch gate'] ?? -66,
      )
  }
  process(inputs, outputs) {
    if (!this.handle) return false
    const data = this.samples()
    const input = inputs[0],
      out = outputs[0],
      p = this.settings
    data.fill(0)
    if (input.length) {
      data.set(input[0])
      data.set(input[1] || input[0], 128)
    }
    this.pro?.send(data)
    const note = this.wasm.tune(
      this.handle,
      sampleRate,
      p.mask,
      p.amount,
      p.speed,
      p.shift,
      this.returnGrain ?? p.grain,
    )
    this.pro?.mix(data, this.port, p.amount)
    for (let c = 0; c < out.length; c++) out[c].set(data.subarray(c * 128, (c + 1) * 128))
    if (++this.count % 20 === 0) {
      if (p.performance && this.wasm.pitch_result) {
        this.port.postMessage({ midi: note, corrected: this.wasm.pitch_result(this.handle),
          target: this.wasm.pitch_target(this.handle), confidence: this.wasm.pitch_confidence(this.handle) })
      } else this.port.postMessage(note)
    }
    return true
  }
}
registerProcessor('voice-tune', VoiceTune)
class MicCleaner extends RustProcessor {
  constructor(options) {
    super(options)
    const { floor, amount, boost } = options.processorOptions
    core.mic_setup(this.handle, sampleRate, floor, amount, boost)
    const release = this.port.onmessage
    this.port.onmessage = (e) => {
      if (e.data === 'stop') return release(e)
      if (this.handle) core.mic_setup(this.handle, sampleRate, e.data.floor, e.data.amount, e.data.boost)
    }
  }
  process([input], [out]) {
    if (!this.handle) return false
    const data = this.samples()
    data.fill(0)
    if (input.length) {
      data.set(input[0])
      data.set(input[1] || input[0], 128)
    }
    core.mic_process(this.handle)
    out[0].set(data.subarray(0, 128))
    if (out[1]) out[1].set(data.subarray(128))
    return true
  }
}
registerProcessor('mic-cleaner', MicCleaner)
class Equalizer extends RustProcessor {
  constructor(options) {
    super(options)
    for (const [type, hz, q, gain] of options.processorOptions.bands)
      core.eq_band(this.handle, type, sampleRate, hz, q, gain)
  }
  process([input], [out]) {
    if (!this.handle) return false
    const data = this.samples()
    if (input.length) {
      data.set(input[0])
      data.set(input[1] || input[0], 128)
    } else data.fill(0)
    core.equalize(this.handle)
    out[0].set(data.subarray(0, 128))
    if (out[1]) out[1].set(data.subarray(128))
    return true
  }
}
registerProcessor('moblab-equalizer', Equalizer)

class Ensemble extends RustProcessor {
  constructor(options) {
    super(options)
    const { mode, v } = options.processorOptions
    this.params = [mode, sampleRate, v.Rate, v.Depth, v.Spread, v.Feedback ?? 0]
  }
  process([input], [out]) {
    if (!this.handle) return false
    const samples = this.samples()
    if (input.length) {
      samples.set(input[0])
      samples.set(input[1] || input[0], 128)
    } else samples.fill(0)
    this.wasm.modulate(this.handle, ...this.params)
    out[0].set(samples.subarray(0, 128))
    if (out[1]) out[1].set(samples.subarray(128))
    return true
  }
}
registerProcessor('moblab-ensemble', Ensemble)
class ColorDrive extends RustProcessor {
  constructor(options) {
    super(options)
    const { mode, v } = options.processorOptions
    this.mode = mode
    this.v = v
  }
  process([input], [out]) {
    if (!this.handle) return false
    const data = this.samples()
    data.fill(0)
    if (input.length) {
      data.set(input[0])
      data.set(input[1] || input[0], 128)
    }
    const v = this.v
    core.color(
      this.handle,
      this.mode,
      sampleRate,
      v.Drive,
      v.Tone,
      v.Bias ?? 0,
      v.Focus ?? (this.mode === 19 ? 150 : this.mode === 15 ? 3200 : this.mode === 17 ? 1650 : 375),
    )
    for (let i = 0; i < out.length; i++) out[i].set(data.subarray(i * 128, i * 128 + 128))
    return true
  }
}
registerProcessor('color-drive', ColorDrive)
class VocalTools extends AudioWorkletProcessor {
  constructor({ processorOptions: { v } }) {
    super()
    this.port.onmessage = () => {
      this.done = true
    }
    this.gain = 1
    this.depth = 10 ** (-v.Ducking / 20)
    this.attack = 1 - Math.exp(-1 / (0.003 * sampleRate))
    this.release = 1 - Math.exp(-1 / (0.17 * sampleRate))
  }
  process([wet, side], [out]) {
    if (this.done) return false
    for (let i = 0; i < out[0].length; i++) {
      const peak = Math.max(Math.abs(side[0]?.[i] || 0), Math.abs(side[1]?.[i] || 0))
      const target = 1 - (1 - this.depth) * Math.min(1, peak * 16)
      this.gain += (target - this.gain) * (target < this.gain ? this.attack : this.release)
      for (let c = 0; c < out.length; c++) out[c][i] = (wet[c]?.[i] || 0) * this.gain
    }
    return true
  }
}
registerProcessor('vocal-tools', VocalTools)

class ReverseBuffer extends AudioWorkletProcessor {
  constructor({ processorOptions: { seconds } }) {
    super()
    this.port.onmessage = () => {
      this.done = true
    }
    this.size = Math.max(2, Math.round(sampleRate * seconds))
    this.index = 0
    this.ring = [new Float32Array(this.size * 2), new Float32Array(this.size * 2)]
  }
  process([input], [output]) {
    if (this.done) return false
    for (let i = 0; i < output[0].length; i++) {
      const within = this.index % this.size
      const tail = Math.min(1, within / 120, (this.size - 1 - within) / 120)
      for (let c = 0; c < 2; c++) {
        const a = this.ring[c]
        a[this.index] = input[c]?.[i] ?? input[0]?.[i] ?? 0
        output[c][i] = a[a.length - 1 - this.index] * tail
      }
      this.index = (this.index + 1) % (this.size * 2)
    }
    return true
  }
}
registerProcessor('reverse-buffer', ReverseBuffer)

class Dynamics extends RustProcessor {
  constructor(options) {
    super(options)
    const { mode, v, meter } = options.processorOptions
    if (mode === 3) core.deesser(this.handle, sampleRate, v.Frequency, v['Focus Q'] ?? 1.35, v.Listen ?? 0)
    this.params = [
      mode,
      v.Threshold,
      v.Ratio ?? 5,
      v.Attack ?? 1,
      v.Release ?? 90,
      v.Knee ?? 2,
      v.Makeup ?? 0,
      v.Frequency ?? v['Sidechain HP'] ?? 0,
      v.Reduction ?? v.Range ?? 9,
      v.Hold ?? 0,
      (v.RMS ?? 0) / 100,
      (v.Color ?? 0) / 100,
      v.Ceiling ?? -1,
    ]
    this.meter = meter
    this.count = 0
  }
  process([input], [out]) {
    if (!this.handle) return false
    if (!input.length) return true
    const samples = this.samples()
    samples.set(input[0])
    samples.set(input[1] || input[0], 128)
    const reduction = this.wasm.dynamics(this.handle, sampleRate, ...this.params)
    out[0].set(samples.subarray(0, 128))
    if (out[1]) out[1].set(samples.subarray(128))
    if (this.meter && ++this.count % 16 === 0) this.port.postMessage(reduction)
    return true
  }
}
registerProcessor('moblab-dynamics', Dynamics)

class StudioStrip extends RustProcessor {
  constructor(options) {
    super(options)
    this.meter = 0
    this.configure(options.processorOptions.params)
    const release = this.port.onmessage
    this.port.onmessage = (e) => {
      if (e.data === 'stop') return release(e)
      if (this.handle) this.configure(e.data)
    }
  }
  configure(params) {
    this.samples().set(params)
    core.strip_setup(this.handle, sampleRate)
  }
  process([input], [out]) {
    if (!this.handle) return false
    const data = this.samples()
    if (input.length) {
      data.set(input[0])
      data.set(input[1] || input[0], 128)
    } else data.fill(0)
    const reduction = core.strip_process(this.handle)
    out[0].set(data.subarray(0, 128))
    if (out[1]) out[1].set(data.subarray(128))
    if (++this.meter % 30 === 0) this.port.postMessage(reduction)
    return true
  }
}
registerProcessor('moblab-strip', StudioStrip)
