import { LEVELS } from './protocol.js'

/**
 * Build the dropdown choice lists for a model.
 * Choice ids are identical to the legacy (v1.x) module so saved buttons keep working.
 * @param {object} qu model config from quconfig.json
 */
export function buildChoices(qu) {
	const c = {}

	c.INPUT_CHANNEL = []
	for (let i = 0; i < qu['chCount']; i++) {
		c.INPUT_CHANNEL.push({ label: `CH ${i + 1}`, id: i })
	}

	c.STEREO_CHANNEL = []
	for (let i = 0; i < qu['chStereo']; i++) {
		c.STEREO_CHANNEL.push({ label: `ST ${i + 1}`, id: i })
	}

	c.FX_RETURN = []
	for (let i = 0; i < qu['fxrCount']; i++) {
		c.FX_RETURN.push({ label: `FX ${i + 1}`, id: i })
	}

	c.FX_SEND = []
	for (let i = 0; i < qu['fxsCount']; i++) {
		c.FX_SEND.push({ label: `FX ${i + 1}`, id: i })
	}

	c.FADER = []
	c.FADER.push({ label: `Step fader +1 dB`, id: 999 })
	c.FADER.push({ label: `Step fader -1 dB`, id: 998 })
	for (const [dbStr, raw] of LEVELS) {
		c.FADER.push({ label: `${dbStr} dB`, id: raw })
	}

	c.PAN = []
	for (let i = 0; i <= 74; i++) {
		const pos = i - 37 < 0 ? 'L' : i - 37 > 0 ? 'R' : 'C'
		const val = ((100 / 37) * Math.abs(i - 37)).toFixed(0)
		c.PAN.push({ label: `${val}% ${pos}`, id: i })
	}

	let ch = 1
	c.GROUP = []
	for (let i = 0; i < qu['grpCount']; i++) {
		c.GROUP.push({ label: `Group ${ch}/${ch + 1}`, id: i })
		ch = ch + 2
	}

	ch = 1
	c.MATRIX = []
	for (let i = 0; i < qu['mtxCount']; i++) {
		c.MATRIX.push({ label: `Matrix ${ch}/${ch + 1}`, id: i })
		ch = ch + 2
	}

	c.MIX = []
	for (let i = 0; i < qu['mixCount']; i++) {
		c.MIX.push({ label: `Mix ${i}`, id: i })
	}

	ch = 5
	for (let i = 4; i < qu['mixCount'] + qu['mixStereo']; i++) {
		c.MIX.push({ label: `Mix ${ch}/${ch + 1}`, id: i })
		ch = ch + 2
	}

	c.LR = [{ label: `LR`, id: 0 }]

	c.MUTEGROUP = []
	for (let i = 0; i < qu['muteGroup']; i++) {
		c.MUTEGROUP.push({ label: `MuteGroup ${i}`, id: i })
	}

	c.DCA = []
	for (let i = 0; i < qu['dcaCount']; i++) {
		c.DCA.push({ label: `DCA ${i}`, id: i })
	}

	c.SCENES = []
	for (let i = 0; i < qu['sceneCount']; i++) {
		c.SCENES.push({ label: `SCENE ${i + 1}`, id: i })
	}

	return c
}

/**
 * Build the list of target choices used by the legacy option builders.
 * qty "mono" entries numbered 1..qty, then (if 0 < st < 99) st stereo entries 5/6, 7/8...
 * If st == 99 all entries are stereo pairs 1/2, 3/4...
 */
function targetChoices(name, qty, ofs, st, chStart) {
	let i
	let ch = chStart
	const choices = []
	for (i = 1; i <= qty; i++) {
		const ele = st < 99 ? i : `${ch}/${ch + 1}`
		choices.push({ label: `${name} ${ele}`, id: i + ofs })
		ch = ch + 2
	}

	if (st > 0 && st < 99) {
		let ch = 5
		for (let j = i; j <= qty + st; j++) {
			choices.push({ label: `${name} ${ch}/${ch + 1}`, id: j + ofs })
			ch = ch + 2
		}
	}
	return choices
}

const toggleChoices = [
	{ label: 'Toggle', id: 0 },
	{ label: 'On', id: 1 },
	{ label: 'Off', id: 2 },
]

export function muteOptions(name, qty, ofs, st = 0) {
	return [
		{
			type: 'dropdown',
			label: name,
			id: 'channel',
			default: 1 + ofs,
			choices: targetChoices(name, qty, ofs, st, 1),
			minChoicesForSearch: 0,
		},
		{
			type: 'dropdown',
			label: 'Mute',
			id: 'mute',
			default: 0,
			choices: toggleChoices,
		},
	]
}

export function paflOptions(name, qty, ofs, st = 0) {
	return [
		{
			type: 'dropdown',
			label: name,
			id: 'channel',
			default: 1 + ofs,
			choices: targetChoices(name, qty, ofs, st, 1),
			minChoicesForSearch: 0,
		},
		{
			type: 'dropdown',
			label: 'PAFL',
			id: 'pafl',
			default: 0,
			choices: toggleChoices,
		},
	]
}

export function faderOptions(choices, name, qty, ofs, st = 0) {
	return [
		{
			type: 'dropdown',
			label: name,
			id: 'channel',
			default: 1 + ofs,
			choices: targetChoices(name, qty, ofs, st),
			minChoicesForSearch: 0,
		},
		{
			type: 'dropdown',
			label: 'Level',
			id: 'level',
			default: 98,
			choices: choices.FADER,
			minChoicesForSearch: 0,
		},
	]
}

export function panOptions(choices, name, qty, ofs, st = 0, chs, lev = false) {
	return [
		{
			type: 'dropdown',
			label: chs[0],
			id: 'channel',
			default: 0,
			choices: chs[1],
			minChoicesForSearch: 0,
		},
		{
			type: 'dropdown',
			label: name,
			id: 'mix',
			default: 1 + ofs,
			choices: targetChoices(name, qty, ofs, st),
			minChoicesForSearch: 0,
		},
		{
			type: 'dropdown',
			label: lev ? 'Level' : 'Pan',
			id: 'level',
			default: lev ? 98 : 37,
			choices: lev ? choices.FADER : choices.PAN,
			minChoicesForSearch: 0,
		},
	]
}

export function lrAssignOptions(chs) {
	return [
		{
			type: 'dropdown',
			label: chs[0],
			id: 'channel',
			default: 0,
			choices: chs[1],
			minChoicesForSearch: 0,
		},
		{
			type: 'checkbox',
			label: 'Assign',
			id: 'assign',
			default: true,
		},
	]
}

export function mixAssignOptions(name, qty, ofs, st = 0, chs) {
	return [
		{
			type: 'dropdown',
			label: chs[0],
			id: 'channel',
			default: 0,
			choices: chs[1],
			minChoicesForSearch: 0,
		},
		{
			type: 'dropdown',
			label: name,
			id: 'mix',
			default: 1 + ofs,
			choices: targetChoices(name, qty, ofs, st),
			minChoicesForSearch: 0,
		},
		{
			type: 'checkbox',
			label: 'Assign',
			id: 'assign',
			default: true,
		},
	]
}
