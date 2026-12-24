import { InstanceBase, InstanceStatus, TCPHelper } from '@companion-module/base'
import { UpgradeScripts } from './upgrades.js'
import { UpdateActions } from './actions.js'
import { UpdateFeedbacks } from './feedbacks.js'
import { UpdateVariableDefinitions } from './variables.js'
import { UpdatePresets } from './presets.js'
import { buildChoices } from './choices.js'
import {
	MIDI_PORT,
	MidiParser,
	SysexHeader,
	getChannel,
	getLevel,
	getModelConfig,
	getNameRequests,
	getSend,
	stepLevel,
} from './protocol.js'

export { UpgradeScripts }

export default class QuInstance extends InstanceBase {
	constructor(internal) {
		super(internal)

		/** Mute / PAFL state, keyed `mute_<qu channel>` / `pafl_<qu channel>` */
		this.fdbState = {}
		/** Last value set for every variable */
		this.varCache = {}
		this.parser = new MidiParser()
		this.nrpn = { ch: 0, id: 0, va: 0 }
		this.config = {}
	}

	async init(config) {
		this.config = config
		this.applyConfig()
	}

	async destroy() {
		this.stopTcp()
		this.log('debug', `destroyed ${this.id}`)
	}

	async configUpdated(config) {
		this.config = config
		this.applyConfig()
	}

	getConfigFields() {
		return [
			{
				type: 'static-text',
				id: 'info',
				width: 12,
				label: 'Information',
				value: 'This module is for the Allen & Heath QU',
			},
			{
				type: 'textinput',
				id: 'host',
				label: 'Target IP or hostname',
				width: 6,
				default: '192.168.0.6',
				minLength: 1,
			},
			{
				type: 'dropdown',
				id: 'model',
				label: 'Console Type',
				width: 6,
				default: 'QU16',
				choices: [
					{ id: 'QU16', label: 'QU 16' },
					{ id: 'QU24', label: 'QU 24' },
					{ id: 'QU32', label: 'QU 32' },
					{ id: 'QUSB', label: 'QU SB' },
					{ id: 'QUPAC', label: 'QU Pac' },
				],
			},
		]
	}

	applyConfig() {
		this.qu = getModelConfig(this.config.model)
		this.choices = this.qu ? buildChoices(this.qu) : undefined

		this.updateVariableDefinitions()
		this.updateActions()
		this.updateFeedbacks()
		this.updatePresets()

		if (!this.qu) {
			this.stopTcp()
			this.updateStatus(InstanceStatus.BadConfig, 'Unknown console model')
			return
		}
		this.initTcp()
	}

	updateActions() {
		UpdateActions(this)
	}

	updateFeedbacks() {
		UpdateFeedbacks(this)
	}

	updateVariableDefinitions() {
		UpdateVariableDefinitions(this)
	}

	updatePresets() {
		UpdatePresets(this)
	}

	/**
	 * Set one variable (id, value) or several ({ id: value })
	 */
	setVar(id, value) {
		const values = typeof id === 'object' ? { ...id } : { [id]: value }
		for (const [key, val] of Object.entries(values)) {
			// v1.x defined the level variables of these channels as level_mix_<ch>; keep those ids updated too
			const m = /^level_(fx_send|fx_return|dca|group|matrix)_(\d+)$/.exec(key)
			if (m) values[`level_mix_${m[2]}`] = val
		}
		Object.assign(this.varCache, values)

		// Companion only accepts values for defined variables
		const defined = {}
		let any = false
		for (const [key, val] of Object.entries(values)) {
			if (this.variableIds?.has(key)) {
				defined[key] = val
				any = true
			}
		}
		if (any) this.setVariableValues(defined)
	}

	/**
	 * Send raw MIDI bytes to the console
	 * @param {Buffer} buf
	 */
	sendMidi(buf) {
		// Never write while disconnected (the Qu drops idle links, see Active Sensing)
		if (this.socket === undefined || this.socket.isConnected === false || this.socket.isDestroyed) return false
		try {
			return this.socket.send(buf)
		} catch (e) {
			this.log('debug', `MIDI send failed: ${e.message}`)
			return false
		}
	}

	stopActiveSense() {
		if (this.activeSenseTimer) {
			clearInterval(this.activeSenseTimer)
			delete this.activeSenseTimer
		}
	}

	getLevel(rc) {
		return getLevel(rc)
	}

	setScene(val) {
		const qu = this.qu
		let scn = parseInt(this.varCache.currentScene) - 1 + parseInt(val)
		if (scn < 0) scn = 0
		if (scn >= qu['sceneCount']) scn = qu['sceneCount'] - 1
		return scn
	}

	/**
	 * Step a fader / send level by +/-1 dB from the last known level.
	 * @returns {number | undefined} raw MIDI value, or undefined if the current level is unknown
	 */
	getStepLevel(act, ch, step, mix = 999) {
		const name = `${act}_${ch}` + (mix != 999 ? `_${mix}` : '')
		const res = stepLevel(this.varCache[name], step)
		if (res === undefined) return undefined
		this.setVar(name, res.db)
		return res.raw
	}

	stopTcp() {
		this.stopActiveSense()
		if (this.socket !== undefined) {
			this.socket.destroy()
			delete this.socket
		}
	}

	initTcp() {
		this.stopTcp()
		this.parser.reset()

		if (!this.config.host) {
			this.updateStatus(InstanceStatus.BadConfig, 'Target IP not set')
			return
		}

		this.updateStatus(InstanceStatus.Connecting)
		this.socket = new TCPHelper(this.config.host, MIDI_PORT)

		this.socket.on('status_change', (status, message) => {
			this.updateStatus(status, message)
			if (status !== InstanceStatus.Ok) this.stopActiveSense()
		})

		// Errors (e.g. EPIPE / ECONNRESET when the console drops the link) are logged;
		// TCPHelper reconnects on its own and 'connect' re-requests the console state
		this.socket.on('error', (err) => {
			this.log('error', 'MIDI error: ' + err.message)
		})

		this.socket.on('end', () => {
			this.stopActiveSense()
			this.parser.reset()
		})

		this.socket.on('connect', () => {
			this.log('debug', `MIDI Connected to ${this.config.host}`)
			this.parser.reset()
			this.nrpn = { ch: 0, id: 0, va: 0 }

			// Get System State (Qu pushes the current parameter state)
			this.sendMidi(Buffer.from(SysexHeader.concat([0x10, 1, 0xf7])))
			for (const buf of getNameRequests()) {
				this.sendMidi(buf)
			}

			this.stopActiveSense()
			this.activeSenseTimer = setInterval(() => {
				this.sendMidi(Buffer.from([0xfe]))
			}, 1000)
		})

		this.socket.on('data', (data) => {
			this.handleData(data)
		})
	}

	/**
	 * Handle bytes received from the console
	 * @param {Buffer} data
	 */
	handleData(data) {
		for (const msg of this.parser.push(data)) {
			if (msg.type === 'sysex') {
				this.handleSysex(msg.bytes)
			} else {
				this.handleChannelMessage(msg.status, msg.data)
			}
		}
	}

	handleSysex(vl) {
		for (let i = 0; i < SysexHeader.length; i++) {
			if (vl[i] !== SysexHeader[i]) return
		}

		/* Channel Name: header, 02, CH, <name>, F7 */
		if (vl[9] == 2) {
			let str = ''
			for (let i = 11; i < vl.length - 1; i++) {
				str += String.fromCharCode(vl[i])
			}

			// Names can be NUL-terminated or NUL-padded
			str = str.split('\0')[0]
			if (str) this.setVar('ch_name_' + vl[10], str)
		}
	}

	handleChannelMessage(status, data) {
		// The Qu functions use MIDI channel N = 0 (DAW strips use N+1 and are ignored)
		if ((status & 0x0f) !== 0) return

		switch (status & 0xf0) {
			case 0x90: {
				/* Mute */
				const [ch, vel] = data
				if (vel > 0) {
					this.fdbState['mute_' + ch] = vel >= 64
					this.checkFeedbacks('mute_' + getChannel(ch)[0])
				}
				break
			}
			case 0xb0: {
				const [cc, val] = data
				if (cc === 0x63) this.nrpn.ch = val
				else if (cc === 0x62) this.nrpn.id = val
				else if (cc === 0x06) this.nrpn.va = val
				else if (cc === 0x26) this.handleNrpn(this.nrpn.ch, this.nrpn.id, this.nrpn.va, val)
				break
			}
			case 0xc0: {
				/* Scene */
				const ss = data[0]
				if (0 <= ss && ss <= 99) this.setVar('currentScene', ss + 1)
				break
			}
		}
	}

	handleNrpn(ch, id, va, vx) {
		const rt = getChannel(ch)

		switch (id) {
			case 0x17:
				/* Fader Level */
				this.setVar(`level_${rt[0]}_${ch}`, getLevel(va))
				break
			case 0x20: {
				/* Send Level */
				const sx = getSend(vx)
				this.setVar(`sendlev_${rt[0]}_${sx[0]}_${ch}_${vx}`, getLevel(va))
				break
			}
			case 0x51:
				/* PAFL */
				this.fdbState['pafl_' + ch] = va == 1
				this.checkFeedbacks('pafl_' + rt[0])
				break
		}
	}
}
