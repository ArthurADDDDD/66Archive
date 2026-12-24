/**
 * 首页那条路的音效：几段方波，当场合成；几句台词是直播里的原声，走起来以后才去取（见 loadWalkVoices）。
 * 只在读者自己按了键、点了东西之后才会响（浏览器也只允许这样），音量压得很低；
 * 开关和背景音乐放在一起，记在本机。
 */
const OFF_KEY = '66archive:walk-sound-off:v1'
export const WALK_SOUND_EVENT = '66archive:walk-sound'

export type WalkSound = 'jump' | 'again' | 'land' | 'talk' | 'join' | 'clear' | 'coin' | 'ending' | 'drawer' | 'warp' | 'slime' | 'dress' | 'meow' | 'meowBack' | 'splash' | 'shoot' | 'hit' | 'meso' | 'crumble' | 'roar' | 'fall' | 'win'

/** 每段是一串 [起始毫秒, 频率, 时长毫秒, 滑到的频率?] */
type Note = readonly [at: number, hz: number, ms: number, to?: number]
const TUNES: Record<WalkSound, readonly Note[]> = {
  jump: [[0, 260, 150, 620]],
  // 空中再跳一次，高一点、短一点
  again: [[0, 420, 120, 940]],
  land: [[0, 130, 50, 90]],
  talk: [[0, 520, 34], [62, 470, 34], [124, 560, 34], [186, 500, 34]],
  join: [[0, 523, 80], [90, 659, 80], [180, 784, 80], [270, 1047, 170]],
  clear: [[0, 523, 90], [100, 523, 90], [200, 523, 90], [300, 698, 210], [520, 659, 90], [620, 698, 90], [720, 880, 300]],
  coin: [[0, 988, 80], [85, 1319, 280]],
  drawer: [[0, 150, 60], [70, 190, 60], [140, 240, 110]],
  // 掉进时光隧道：一路滑上去再滑下来
  warp: [[0, 180, 700, 1100], [700, 1100, 900, 220], [1650, 220, 700, 660]],
  // 小涡叫一声；她学一声，低一点、拖长一点
  meow: [[0, 620, 90, 940], [90, 940, 210, 560]],
  meowBack: [[0, 470, 110, 760], [110, 760, 330, 430]],
  // 史莱姆弹一下
  slime: [[0, 300, 90, 640], [95, 640, 120, 420]],
  // 跳进水里
  splash: [[0, 900, 60, 200], [50, 260, 160, 90], [130, 700, 50, 1100], [200, 620, 50, 980]],
  // 打扎昆：放箭、打中、钱袋子炸开、手碎掉、它吼一声、倒下、打完了
  shoot: [[0, 900, 45, 340]],
  hit: [[0, 210, 40, 110]],
  meso: [[0, 1500, 36, 2100], [34, 190, 90, 60]],
  crumble: [[0, 170, 120, 60], [90, 120, 160, 45]],
  roar: [[0, 82, 520, 50], [40, 123, 520, 66]],
  fall: [[0, 260, 1200, 40], [200, 130, 1200, 36]],
  win: [[0, 523, 90], [100, 659, 90], [200, 784, 90], [300, 1047, 260], [600, 880, 90], [700, 1047, 420]],
  dress: [[0, 784, 55], [60, 988, 55], [120, 1175, 55], [180, 1568, 120]],
  // 飞出隧道、看见夜空时慢慢响的一小段
  ending: [[0, 523, 380], [400, 659, 380], [800, 784, 380], [1200, 1047, 760], [2000, 880, 380], [2400, 784, 380], [2800, 659, 760], [3600, 698, 380], [4000, 659, 380], [4400, 587, 380], [4800, 523, 1100]],
}

/** 一句话里响好几声的、打起来一串一串的，要更轻 */
const QUIET: Partial<Record<WalkSound, number>> = { talk: 0.018, shoot: 0.012, hit: 0.01, meso: 0.014, crumble: 0.026 }

let context: AudioContext | null = null

export function walkSoundOn(): boolean {
  try {
    return window.localStorage.getItem(OFF_KEY) !== '1'
  } catch {
    return true
  }
}

export function setWalkSound(on: boolean) {
  try {
    if (on) window.localStorage.removeItem(OFF_KEY)
    else window.localStorage.setItem(OFF_KEY, '1')
  } catch {
    // 记不住只影响这一次浏览
  }
  if (!on) hushWalkVoice()
  window.dispatchEvent(new Event(WALK_SOUND_EVENT))
}

/** 启动声音要卡住页面一两百毫秒：趁她还没跳先备好，别等到第一次起跳那一下 */
export function warmWalkSound() {
  if (context || !walkSoundOn()) return
  const make = () => { if (typeof AudioContext !== 'undefined') context ??= new AudioContext() }
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(make, { timeout: 1200 })
  else window.setTimeout(make, 60)
}

/** 手指刚抬起来：趁这一下把声音叫醒，之后按下去的那一瞬间就能响 */
export function wakeWalkSound() {
  if (context && context.state !== 'running') ready()
}

/** 声音开着、读者也动过手，才给一个能用的上下文 */
function ready(): AudioContext | null {
  if (!walkSoundOn() || !navigator.userActivation?.hasBeenActive) return null
  context ??= new AudioContext()
  if (context.state !== 'running') void context.resume()
  return context
}

/** 原声比方波响得多，压一压，不吓人 */
const VOICE_VOLUME = 0.6
const voices = new Map<string, Promise<ArrayBuffer>>()
let speaking: AudioBufferSourceNode | null = null
/** 走开了就作废：迟到的那一句不再出声 */
let turn = 0

/** 出发以后把几句原声先取回来，到了那一站才不会迟一拍。关着声音就不取。 */
export function loadWalkVoices(files: readonly string[]) {
  if (!walkSoundOn()) return
  for (const file of files) {
    if (voices.has(file)) continue
    const clip = fetch(file).then((response) => {
      if (!response.ok) throw new Error(String(response.status))
      return response.arrayBuffer()
    })
    clip.catch(() => voices.delete(file))
    voices.set(file, clip)
  }
}

/** 放一句原声，放完（或者放不出来）才算数；放不出来就退回那几声「嘟嘟」。同一时刻只有一个人说话。 */
export async function playWalkVoice(file: string): Promise<void> {
  try {
    const audio = ready()
    if (!audio) return
    loadWalkVoices([file])
    const clip = voices.get(file)
    if (!clip) return
    hushWalkVoice()
    const mine = turn
    try {
      const buffer = await audio.decodeAudioData((await clip).slice(0))
      if (mine !== turn) return
      const source = audio.createBufferSource()
      source.buffer = buffer
      const volume = audio.createGain()
      volume.gain.value = VOICE_VOLUME
      source.connect(volume).connect(audio.destination)
      speaking = source
      await new Promise<void>((resolve) => {
        source.onended = () => { if (speaking === source) speaking = null; resolve() }
        source.start()
      })
    } catch {
      if (mine === turn) playWalkSound('talk')
    }
  } catch {
    // 没有声音也能玩
  }
}

export function hushWalkVoice() {
  turn += 1
  speaking?.stop()
  speaking = null
}

export function playWalkSound(name: WalkSound) {
  play(TUNES[name], QUIET[name] ?? 0.032)
}

function play(notes: readonly Note[], loud: number) {
  try {
    const context = ready()
    if (!context) return
    const now = context.currentTime + 0.01
    for (const [at, hz, ms, to] of notes) {
      const from = now + at / 1000
      const until = from + ms / 1000
      const tone = context.createOscillator()
      const gain = context.createGain()
      tone.type = 'square'
      tone.frequency.setValueAtTime(hz, from)
      if (to) tone.frequency.exponentialRampToValueAtTime(to, until)
      gain.gain.setValueAtTime(loud, from)
      gain.gain.exponentialRampToValueAtTime(0.0005, until)
      tone.connect(gain).connect(context.destination)
      tone.start(from)
      tone.stop(until + 0.02)
    }
  } catch {
    // 没有声音也能玩
  }
}
