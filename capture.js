// PCM capture on the audio clock. The output is deliberately silent.
class Capture extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super()
    this.mode = processorOptions.mode
    this.channels = this.mode === 'Stereo' ? 2 : 1
    this.start = Infinity
    this.end = Infinity
    this.count = 0
    this.missing = 0
    this.paused = false
    this.resumeFrame = 0
    this.changeFrame = Infinity
    this.blockSize = processorOptions.blockSize === 2048 ? 2048 : 4096
    this.peak = 0
    this.allocate()
    this.port.onmessage = ({ data }) => {
      if (data.type === 'arm') {
        this.start = data.frame
        this.beats = data.beats ?? 0
        this.beatFrames = data.beatFrames
        this.downbeat = data.downbeat
      }
      if (data.type === 'cancel') this.done = true
      if (data.type === 'pause' && !this.done) {
        this.changeFrame = Math.max(currentFrame, Math.round(data.frame))
      }
      if (data.type === 'resume' && !this.done) {
        this.changeFrame = Infinity
        this.resumeFrame = Math.max(currentFrame, Math.round(data.frame))
        this.paused = false
      }
      if (data.type === 'stop') {
        this.end = data.frame
        if (currentFrame >= this.end || this.end <= this.start) this.finish()
      }
    }
    this.port.postMessage({ type: 'ready' })
  }
  allocate() {
    this.block = Array.from({ length: this.channels }, () => new Float32Array(this.blockSize))
    this.index = 0
  }
  flush() {
    if (!this.index) return
    const channels = this.block.map((c) => (this.index === c.length ? c : c.slice(0, this.index)))
    this.port.postMessage(
      { type: 'pcm', channels, peak: this.peak },
      channels.map((c) => c.buffer),
    )
    this.peak = 0
    this.allocate()
  }
  finish() {
    if (this.done) return
    this.flush()
    this.port.postMessage({ type: 'done', frames: this.count, missing: this.missing })
    this.done = true
  }
  process([input], [out]) {
    if (this.done) return false
    const frames = out[0].length
    while (this.beats > 0 && currentFrame + frames > this.downbeat - (this.beats - 1) * this.beatFrames) {
      this.port.postMessage({ type: 'count', left: --this.beats })
    }
    const begin = Math.max(0, this.start - currentFrame, this.resumeFrame - currentFrame)
    const until = Math.min(frames, this.end - currentFrame, this.changeFrame - currentFrame)
    for (let i = begin; !this.paused && i < until; i++) {
      if (!input.length) this.missing++
      const left = input[0]?.[i] ?? 0
      const right = input[1]?.[i] ?? left
      const first = this.mode === 'Right' ? right : this.mode === 'Mono' ? (left + right) * 0.5 : left
      this.block[0][this.index] = first
      if (this.channels === 2) this.block[1][this.index] = right
      this.peak = Math.max(this.peak, Math.abs(first), this.channels === 2 ? Math.abs(right) : 0)
      this.count++
      if (++this.index === this.blockSize) this.flush()
    }
    if (!this.paused && currentFrame + frames >= this.changeFrame) {
      this.paused = true
      this.flush()
      this.port.postMessage({ type: 'paused', frames: this.count })
    }
    if (currentFrame + frames >= this.end) this.finish()
    return !this.done
  }
}
registerProcessor('moblab-capture', Capture)
