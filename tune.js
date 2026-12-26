// All processors on this audio thread use one WASM heap. Rust owns each
// processor's delay lines and filter state until the node is disconnected.
let core
class RustProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super()
    core ??= new WebAssembly.Instance(options.processorOptions.module).exports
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
class VoiceTune extends RustProcessor {
  constructor(options) {
    super(options)
    const release = this.port.onmessage
    this.port.onmessage = (event) => {
      if (event.data === 'stop') release(event)
      else if (this.handle) this.configure(event.data)
    }
    this.count = 0
    this.configure(options.processorOptions.settings)
  }
  configure(settings) {
    this.settings = settings
    const v = settings.vocal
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
    const note = this.wasm.tune(this.handle, sampleRate, p.mask, p.amount, p.speed, p.shift, p.grain)
    for (let c = 0; c < out.length; c++) out[c].set(data.subarray(c * 128, (c + 1) * 128))
    if (++this.count % 20 === 0) this.port.postMessage(note)
    return true
  }
}
registerProcessor('voice-tune', VoiceTune)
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
    out[1].set(data.subarray(128))
    return true
  }
}
registerProcessor('moblab-equalizer', Equalizer)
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
