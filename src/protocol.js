import level from './level.json' with { type: 'json' }
import quconfig from './quconfig.json' with { type: 'json' }

/** TCP port of the Qu MIDI interface */
export const MIDI_PORT = 51325

/** Qu Sysex header, MIDI channel 0 */
export const SysexHeader = [0xf0, 0x00, 0x00, 0x1a, 0x50, 0x11, 0x01, 0x00, 0x00]

/** level.json table: [dB string, raw MIDI value] */
export const LEVELS = level.level.map(([db, hex]) => [db, parseInt(hex, 16)])

/**
 * Get the model configuration (channel counts etc.) for a config model id
 * @param {string} model
 */
export function getModelConfig(model) {
	return quconfig.config[model]
}

/**
 * Convert a raw MIDI fader/send value to the dB string from level.json
 * @param {number} rc raw value 0-127
 * @returns {string | undefined}
 */
export function getLevel(rc) {
	const lv = LEVELS
	let rt

	for (let i = 0; i < lv.length; i++) {
		const j = i + 1 < lv.length ? i + 1 : 0
		const db = lv[i][0]
		const vl = lv[i][1]

		if ((j == 0 && rc < vl) || (j == 1 && rc > vl) || rc == vl) {
			rt = db
			break
		} else if (j > 0) {
			const zx = lv[j][1]

			if (vl > rc && rc > zx) {
				if (vl - rc <= rc - zx) {
					rt = db
				} else {
					rt = lv[j][0]
				}

				break
			}
		}
	}

	return rt
}

/**
 * Step a dB value by +/-1 dB and return the nearest table entry.
 * Port of the upstream getStepLevel() arithmetic.
 * @param {string|number} current current dB value ('-inf' allowed)
 * @param {number} step 998 = -1 dB, 999 = +1 dB
 * @returns {{ raw: number, db: string } | undefined}
 */
export function stepLevel(current, step) {
	if (current === undefined || current === null || current === '') return undefined

	let res = current
	if (res == '-inf') res = -56
	res = parseFloat(res.toString().replace(/^[+]?/g, '')) + (step == 998 ? -1 : 1)
	if (isNaN(res)) return undefined

	if (res > -45 && res < -40) res = step == 998 ? -45 : -40
	if (res > -50 && res < -45) res = step == 998 ? -50 : -45
	if (res > -55 && res < -50) res = step == 998 ? -55 : -50
	if (res < -55) res = step == 998 ? '-inf' : -55

	if (res == '-inf') return { raw: 0, db: '-inf' }

	const lv = LEVELS
	for (let i = 0; i < lv.length; i++) {
		const j = i + 1 < lv.length ? i + 1 : 0
		const v1 = parseFloat(lv[i][0].replace(/^[+]?/g, ''))
		const v2 = lv[i][1]

		if ((j == 0 && res < v1) || (j == 1 && res > v1) || res == v1) {
			return { raw: v2, db: lv[i][0] }
		} else if (j > 0) {
			const zx = parseFloat(lv[j][0].replace(/^[+]?/g, ''))

			if (v1 > res && res > zx) {
				if (v1 - res <= res - zx) {
					return { raw: v2, db: lv[i][0] }
				} else {
					return { raw: lv[j][1], db: lv[j][0] }
				}
			}
		}
	}

	return undefined
}

/**
 * Map a Qu channel number (NRPN MSB / note number) to its type and index
 * @param {number} ch
 * @returns {[string | undefined, number | undefined]}
 */
export function getChannel(ch) {
	let val, chr
	ch = parseInt(ch)

	switch (true) {
		case ch <= 0x03:
			val = 'fx_send'
			chr = ch - 0
			break
		case ch <= 0x0b:
			val = 'fx_return'
			chr = ch - 8
			break
		case ch <= 0x13:
			val = 'dca'
			chr = ch - 16
			break
		case ch <= 0x3f:
			val = 'input'
			chr = ch - 32
			break
		case ch <= 0x42:
			val = 'stereo'
			chr = ch - 64
			break
		case ch <= 0x53:
			val = 'mutegroup'
			chr = ch - 80
			break
		case ch <= 0x66:
			val = 'mix'
			chr = ch - 96
			break
		case ch <= 0x67:
			val = 'lr'
			chr = ch - 103
			break
		case ch <= 0x6b:
			val = 'group'
			chr = ch - 104
			break
		case ch <= 0x6d:
			val = 'matrix'
			chr = ch - 108
			break
	}

	return [val, chr]
}

/**
 * Map a send index (NRPN VX) to the send destination type
 * @param {number} ch
 * @returns {[string | undefined, number | undefined]}
 */
export function getSend(ch) {
	let val, chr
	ch = parseInt(ch)

	switch (true) {
		case ch <= 0x06:
			val = 'mix'
			chr = ch - 0
			break
		case ch <= 0x0b:
			val = 'group'
			chr = ch - 8
			break
		case ch <= 0x0d:
			val = 'matrix'
			chr = ch - 12
			break
		case ch <= 0x13:
			val = 'fxs'
			chr = ch - 16
			break
	}

	return [val, chr]
}

/**
 * Build the channel-name request messages sent after connecting
 * @returns {Buffer[]}
 */
export function getNameRequests() {
	const ranges = [
		[0, 3],
		[8, 11],
		[16, 19],
		[32, 63],
		[64, 66],
		[80, 83],
		[96, 102],
		[103, 103],
		[104, 107],
		[108, 109],
	]
	const cmd = []
	for (const [from, to] of ranges) {
		for (let i = from; i <= to; i++) {
			cmd.push(Buffer.from(SysexHeader.concat([0x01, i, 0xf7])))
		}
	}
	return cmd
}

/**
 * Incremental MIDI byte stream parser.
 * Handles messages split across TCP packets, running status, interleaved
 * real-time bytes (e.g. Active Sensing 0xFE) and Sysex.
 */
export class MidiParser {
	constructor() {
		this.reset()
	}

	reset() {
		this.status = 0
		this.data = []
		this.sysex = null
	}

	/**
	 * Feed bytes, returns an array of complete messages
	 * @param {Buffer | Uint8Array | number[]} chunk
	 * @returns {Array<{ type: 'sysex', bytes: number[] } | { type: 'channel', status: number, data: number[] }>}
	 */
	push(chunk) {
		const out = []
		for (const b of chunk) {
			if (b >= 0xf8) {
				// Real-time message (clock, active sensing...) can appear anywhere, ignore
				continue
			}

			if (b === 0xf0) {
				this.sysex = [b]
				this.status = 0
				continue
			}

			if (b === 0xf7) {
				if (this.sysex) {
					this.sysex.push(b)
					out.push({ type: 'sysex', bytes: this.sysex })
				}
				this.sysex = null
				continue
			}

			if (b >= 0x80) {
				// New status byte; aborts any unterminated sysex
				this.sysex = null
				if (b >= 0xf1) {
					// System common, not used by the Qu; clear running status
					this.status = 0
				} else {
					this.status = b
				}
				this.data = []
				continue
			}

			// Data byte
			if (this.sysex) {
				this.sysex.push(b)
				continue
			}
			if (!this.status) continue

			this.data.push(b)
			const kind = this.status & 0xf0
			const needed = kind === 0xc0 || kind === 0xd0 ? 1 : 2
			if (this.data.length === needed) {
				out.push({ type: 'channel', status: this.status, data: this.data })
				this.data = []
			}
		}
		return out
	}
}

/**
 * Local preamp gain table from the Qu MIDI Protocol V1.9 reference table
 * ("Local Gain", NRPN ID 19): [dB, raw value]
 */
const LOCAL_GAIN_TABLE = [
	[-5, 0x00],
	[0, 0x0a],
	[5, 0x13],
	[10, 0x1d],
	[20, 0x30],
	[30, 0x44],
	[40, 0x57],
	[50, 0x6b],
	[60, 0x7f],
]

/**
 * Convert a local preamp gain in dB (-5 to +60) to the raw MIDI value,
 * interpolating linearly between the points of the protocol table.
 * @param {number} db
 * @returns {number}
 */
export function localGainToMidi(db) {
	const t = LOCAL_GAIN_TABLE
	if (!(db > t[0][0])) return t[0][1]
	if (db >= t[t.length - 1][0]) return t[t.length - 1][1]
	for (let i = 1; i < t.length; i++) {
		if (db <= t[i][0]) {
			const [d0, v0] = t[i - 1]
			const [d1, v1] = t[i]
			return Math.round(v0 + ((db - d0) * (v1 - v0)) / (d1 - d0))
		}
	}
	return t[t.length - 1][1]
}
