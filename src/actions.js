import { faderOptions, lrAssignOptions, mixAssignOptions, muteOptions, panOptions, paflOptions } from './choices.js'
import { SysexHeader, localGainToMidi } from './protocol.js'

/**
 * Base Qu channel number (NRPN MSB / note number) for every channel-based action id
 */
const ACTION_CHANNEL_BASE = {}
const setBase = (base, ids) => ids.forEach((id) => (ACTION_CHANNEL_BASE[id] = base))

setBase(0x20, [
	'mute_input',
	'level_input',
	'pan_input_mix',
	'pan_input_lr',
	'pan_input_group',
	'lr_assign_input',
	'mix_assign_input',
	'fxs_assign_input',
	'grp_assign_input',
	'mutegrp_assign_input',
	'dcagrp_assign_input',
	'pafl_input',
	'sendlev_input_mix',
	'sendlev_input_group',
	'preloc_48_input',
])
setBase(0x40, [
	'mute_stereo',
	'level_stereo',
	'pan_stereo_mix',
	'pan_stereo_lr',
	'pan_stereo_group',
	'lr_assign_stereo',
	'mix_assign_stereo',
	'fxs_assign_stereo',
	'grp_assign_stereo',
	'mutegrp_assign_stereo',
	'dcagrp_assign_stereo',
	'pafl_stereo',
	'sendlev_stereo_mix',
	'sendlev_stereo_group',
])
setBase(0x67, ['mute_lr', 'level_lr', 'mutegrp_assign_lr', 'dcagrp_assign_lr', 'pafl_lr'])
setBase(0x60, ['mute_mix', 'level_mix', 'mutegrp_assign_mix', 'dcagrp_assign_mix', 'pafl_mix'])
setBase(0x68, [
	'mute_group',
	'level_group',
	'lr_assign_grp',
	'fxs_assign_grp',
	'mutegrp_assign_grp',
	'dcagrp_assign_grp',
	'pafl_group',
])
setBase(0x6c, ['mute_matrix', 'level_matrix', 'lr_assign_mtx', 'fxs_assign_mtx', 'pafl_matrix'])
setBase(0x00, ['mute_fx_send', 'level_fx_send', 'mutegrp_assign_fxs', 'dcagrp_assign_fxs', 'pafl_fx_send'])
setBase(0x08, [
	'mute_fx_return',
	'level_fx_return',
	'pan_fxr_mix',
	'pan_fxr_lr',
	'pan_fxr_group',
	'lr_assign_fxr',
	'mix_assign_fxr',
	'fxs_assign_fxr',
	'grp_assign_fxr',
	'mutegrp_assign_fxr',
	'dcagrp_assign_fxr',
	'pafl_fx_return',
	'sendlev_fx_return_mix',
	'sendlev_fx_return_group',
	'sendlev_fx_return_fxs',
])
setBase(0x10, ['mute_dca', 'level_dca', 'pafl_dca'])
setBase(0x50, ['mute_mutegroup'])

/** NRPN message: BN 63 CH, BN 62 ID, BN 06 VA, BN 26 VX (MIDI channel 0) */
const nrpn = (ch, id, va, vx) => Buffer.from([0xb0, 0x63, ch, 0xb0, 0x62, id, 0xb0, 0x06, va, 0xb0, 0x26, vx])

/**
 * Build and send the MIDI bytes for an action. Port of the legacy `action()` method.
 * Everything is synchronous so the bytes are sent before the callback returns.
 * @param {import('./main.js').default} self
 * @param {string} actionId
 * @param {Record<string, any>} opt
 */
export function runAction(self, actionId, opt) {
	const channel = parseInt(opt.channel)
	const CH = ACTION_CHANNEL_BASE[actionId]
	let buffers = []
	let sceneNumber

	switch (actionId) {
		case 'scene_recall':
			buffers = [Buffer.from([0xb0, 0x00, 0x00, 0xc0, parseInt(opt.scene)])]
			self.setVar('currentScene', parseInt(opt.scene) + 1)
			break

		case 'scene_step':
			sceneNumber = self.setScene(opt.scene)
			self.setVar('currentScene', parseInt(sceneNumber) + 1)
			buffers = [Buffer.from([0xb0, 0x00, 0x00, 0xc0, parseInt(sceneNumber)])]
			break

		case 'scene_recall_number': {
			const scene = Math.round(Number(opt.scene))
			if (!Number.isFinite(scene) || scene < 1 || scene > self.qu['sceneCount']) {
				self.log('warn', `Scene recall: invalid scene number "${opt.scene}"`)
				break
			}
			buffers = [Buffer.from([0xb0, 0x00, 0x00, 0xc0, scene - 1])]
			self.setVar('currentScene', scene)
			break
		}

		case 'preloc_gain_input': {
			const db = Number(opt.gain)
			if (!Number.isFinite(db)) break
			buffers = [nrpn(0x20 + channel, 0x19, localGainToMidi(db), 0x07)]
			break
		}

		case 'mmc':
			buffers = [Buffer.from([0xf0, 0x7f, 0x7f, 0x06, parseInt(opt.action), 0xf7])]
			break

		case 'channel_name':
			// Ask the console for the input channel name, the reply updates ch_name_<ch>
			buffers = [Buffer.from(SysexHeader.concat([0x01, 0x20 + channel, 0xf7]))]
			break

		case 'shutdown':
			buffers = [Buffer.from([0xb0, 0x63, 0x00, 0xb0, 0x62, 0x5f, 0xb0, 0x06, 0x00, 0xb0, 0x26, 0x00])]
			break
	}

	if (buffers.length == 0 && CH !== undefined) {
		const key = CH + channel

		if (actionId.slice(0, 4) == 'mute') {
			if (parseInt(opt.mute) > 0) {
				self.fdbState['mute_' + key] = parseInt(opt.mute) == 1
			} else {
				self.fdbState['mute_' + key] = self.fdbState['mute_' + key] != true
			}

			self.checkFeedbacks(actionId)
			buffers = [Buffer.from([0x90, key, self.fdbState['mute_' + key] ? 0x7f : 0x3f, 0x80, key, 0x00])]
		}

		if (actionId.slice(0, 5) == 'level') {
			let lev = parseInt(opt.level)
			if (lev >= 998) {
				lev = self.getStepLevel(actionId, key, lev)
			} else {
				self.setVar(`${actionId}_${key}`, self.getLevel(lev))
			}
			// Unknown current level: do nothing rather than jumping to -inf
			if (lev !== undefined) buffers = [nrpn(key, 0x17, lev, 0x07)]
		}

		if (actionId.slice(0, 3) == 'pan') {
			buffers = [nrpn(key, 0x16, parseInt(opt.level), parseInt(opt.mix))]
		}

		if (actionId.slice(0, 9) == 'lr_assign') {
			buffers = [nrpn(key, 0x18, opt.assign ? 1 : 0, 0x07)]
		}

		// mix_assign_*, fxs_assign_*, grp_assign_*
		if (actionId.slice(3, 10) == '_assign') {
			buffers = [nrpn(key, 0x55, opt.assign ? 1 : 0, parseInt(opt.mix))]
		}

		if (actionId.slice(0, 11) == 'mutegrp_ass') {
			buffers = [nrpn(key, 0x5c, (opt.assign ? 0x40 : 0x00) + parseInt(opt.mix), 0x07)]
		}

		if (actionId.slice(0, 10) == 'dcagrp_ass') {
			buffers = [nrpn(key, 0x40, (opt.assign ? 0x40 : 0x00) + parseInt(opt.mix), 0x07)]
		}

		if (actionId.slice(0, 4) == 'pafl') {
			if (parseInt(opt.pafl) > 0) {
				self.fdbState['pafl_' + key] = parseInt(opt.pafl) == 1
			} else {
				self.fdbState['pafl_' + key] = self.fdbState['pafl_' + key] != true
			}

			self.checkFeedbacks(actionId)
			buffers = [nrpn(key, 0x51, self.fdbState['pafl_' + key] ? 1 : 0, 0x07)]
		}

		if (actionId.slice(0, 7) == 'sendlev') {
			let mix = parseInt(opt.mix)
			// v1.x stored FX Send 1-4 as 10-13 for this action, the protocol uses VX 10-13 hex (16-19)
			if (actionId == 'sendlev_fx_return_fxs' && mix >= 10 && mix <= 13) mix += 6
			let lev = parseInt(opt.level)
			if (lev >= 998) {
				lev = self.getStepLevel(actionId, key, lev, mix)
			} else {
				self.setVar(`${actionId}_${key}_${mix}`, self.getLevel(lev))
			}
			if (lev !== undefined) buffers = [nrpn(key, 0x20, lev, mix)]
		}

		if (actionId.slice(0, 9) == 'preloc_48') {
			buffers = [nrpn(key, 0x69, opt.active ? 1 : 0, 0x07)]
		}
	}

	for (const buf of buffers) {
		self.sendMidi(buf)
	}
}

/**
 * Register the action definitions
 * @param {import('./main.js').default} self
 */
export function UpdateActions(self) {
	const qu = self.qu
	if (!qu) {
		self.setActionDefinitions({})
		return
	}
	const c = self.choices
	const notQu16 = self.config.model != 'QU16'
	const actions = {}

	const def = (id, name, options = [], description = undefined) => {
		actions[id] = {
			name,
			description,
			options,
			callback: (event) => runAction(self, id, event.options),
		}
	}

	/* MUTE */
	def('mute_input', 'Mute Input', muteOptions('Input Channel', qu['chCount'], -1))
	def('mute_stereo', 'Mute Stereo', muteOptions('Stereo Channel', qu['chStereo'], -1))
	def('mute_lr', 'Mute LR', muteOptions('LR', 1, -1))
	def('mute_mix', 'Mute Mix', muteOptions('Mix', qu['mixCount'], -1, qu['mixStereo']))
	def('mute_fx_send', 'Mute FX Send', muteOptions('FX Send', qu['fxsCount'], -1))
	def('mute_fx_return', 'Mute FX Return', muteOptions('FX Return', qu['fxrCount'], -1))
	def('mute_dca', 'Mute DCA', muteOptions('DCA', qu['dcaCount'], -1))
	def('mute_mutegroup', 'Mute MuteGroup', muteOptions('Mute MuteGroup', qu['muteGroup'], -1))
	if (notQu16) {
		def('mute_group', 'Mute Group', muteOptions('Group', qu['grpCount'], -1, 99))
		def('mute_matrix', 'Mute Matrix', muteOptions('Matrix', qu['mtxCount'], -1, 99))
	}

	/* FADER LEVEL */
	def('level_input', 'Input Fader Level', faderOptions(c, 'Input Channel', qu['chCount'], -1))
	def('level_stereo', 'Stereo Fader Level', faderOptions(c, 'Stereo Channel', qu['chStereo'], -1))
	def('level_lr', 'LR Fader Level', faderOptions(c, 'LR', 1, -1))
	def('level_mix', 'Mix Fader Level', faderOptions(c, 'Mix', qu['mixCount'], -1, qu['mixStereo']))
	def('level_fx_send', 'FX Send Fader Level', faderOptions(c, 'FX Send', qu['fxsCount'], -1))
	def('level_fx_return', 'FX Return Fader Level', faderOptions(c, 'FX Return', qu['fxrCount'], -1))
	def('level_dca', 'DCA Fader Level', faderOptions(c, 'DCA', qu['dcaCount'], -1))
	if (notQu16) {
		def('level_group', 'Group Fader Level', faderOptions(c, 'Group', qu['grpCount'], -1, 99))
		def('level_matrix', 'Matrix Fader Level', faderOptions(c, 'Matrix', qu['mtxCount'], -1, 99))
	}

	/* PAN */
	const IN = ['Input channel', c.INPUT_CHANNEL]
	const ST = ['Stereo', c.STEREO_CHANNEL]
	const FXR = ['FX Return', c.FX_RETURN]
	def('pan_input_mix', 'Pan Input to Mix', panOptions(c, 'Mix', 0, 3, qu['mixStereo'], IN))
	def('pan_input_lr', 'Pan Input to LR', panOptions(c, 'LR', 1, 6, 0, IN))
	if (notQu16)
		def('pan_input_group', 'Pan Input to Group (Mix mode)', panOptions(c, 'Group', qu['grpCount'], 7, 99, IN))
	def('pan_stereo_mix', 'Pan Stereo to Mix', panOptions(c, 'Mix', 0, 3, qu['mixStereo'], ST))
	def('pan_stereo_lr', 'Pan Stereo to LR', panOptions(c, 'LR', 1, 6, 0, ST))
	if (notQu16)
		def('pan_stereo_group', 'Pan Stereo to Group (Mix mode)', panOptions(c, 'Group', qu['grpCount'], 7, 99, ST))
	def('pan_fxr_mix', 'Pan FX Return to Mix', panOptions(c, 'Mix', 0, 3, qu['mixStereo'], FXR))
	def('pan_fxr_lr', 'Pan FX Return to LR', panOptions(c, 'LR', 1, 6, 0, FXR))
	if (notQu16)
		def('pan_fxr_group', 'Pan FX Return to Group (Mix mode)', panOptions(c, 'Group', qu['grpCount'], 7, 99, FXR))

	/* LR Assign */
	def('lr_assign_input', 'Assign Input to LR', lrAssignOptions(IN))
	def('lr_assign_stereo', 'Assign Stereo to LR', lrAssignOptions(ST))
	def('lr_assign_fxr', 'Assign FX Return to LR', lrAssignOptions(FXR))
	if (notQu16) {
		def('lr_assign_grp', 'Assign Group to LR', lrAssignOptions(['Group', c.GROUP]))
		def('lr_assign_mtx', 'Assign Matrix to LR', lrAssignOptions(['Matrix', c.MATRIX]))
	}

	/* MIX Assign */
	def('mix_assign_input', 'Assign Input to Mix', mixAssignOptions('Mix', qu['mixCount'], -1, qu['mixStereo'], IN))
	def('mix_assign_stereo', 'Assign Stereo to Mix', mixAssignOptions('Mix', qu['mixCount'], -1, qu['mixStereo'], ST))
	def('mix_assign_fxr', 'Assign FX Return to Mix', mixAssignOptions('Mix', qu['mixCount'], -1, qu['mixStereo'], FXR))
	def('fxs_assign_input', 'Assign Input to FX Send', mixAssignOptions('FX Send', qu['fxsCount'], 15, 0, IN))
	def('fxs_assign_stereo', 'Assign Stereo to FX Send', mixAssignOptions('FX Send', qu['fxsCount'], 15, 0, ST))
	def('fxs_assign_fxr', 'Assign FX Return to FX Send', mixAssignOptions('FX Send', qu['fxsCount'], 15, 0, FXR))
	if (notQu16) {
		def(
			'fxs_assign_grp',
			'Assign Group to FX Send',
			mixAssignOptions('FX Send', qu['fxsCount'], 15, 0, ['Group', c.GROUP]),
		)
		def(
			'fxs_assign_mtx',
			'Assign Matrix to FX Send',
			mixAssignOptions('FX Send', qu['fxsCount'], 15, 0, ['Matrix', c.MATRIX]),
		)
		def('grp_assign_input', 'Assign Input to Group', mixAssignOptions('Group', qu['grpCount'], 7, 99, IN))
		def('grp_assign_stereo', 'Assign Stereo to Group', mixAssignOptions('Group', qu['grpCount'], 7, 99, ST))
		def('grp_assign_fxr', 'Assign FX Return to Group', mixAssignOptions('Group', qu['grpCount'], 7, 99, FXR))
	}

	/* MuteGroup Assign */
	const mg = (chs) => mixAssignOptions('MuteGroup', qu['muteGroup'], -1, 0, chs)
	def('mutegrp_assign_input', 'Assign Input to MuteGroup', mg(['Input Channel', c.INPUT_CHANNEL]))
	def('mutegrp_assign_stereo', 'Assign Stereo to MuteGroup', mg(ST))
	def('mutegrp_assign_fxs', 'Assign FX Send to MuteGroup', mg(['FX Send', c.FX_SEND]))
	def('mutegrp_assign_fxr', 'Assign FX Return to MuteGroup', mg(FXR))
	def('mutegrp_assign_mix', 'Assign Mix to MuteGroup', mg(['Mix', c.MIX]))
	def('mutegrp_assign_lr', 'Assign LR to MuteGroup', mg(['LR', c.LR]))
	if (notQu16) def('mutegrp_assign_grp', 'Assign Group to MuteGroup', mg(['Group', c.GROUP]))

	/* DCA Group Assign */
	const dg = (chs) => mixAssignOptions('DCA', qu['dcaCount'], -1, 0, chs)
	def('dcagrp_assign_input', 'Assign Input to DCA', dg(['Input Channel', c.INPUT_CHANNEL]))
	def('dcagrp_assign_stereo', 'Assign Stereo to DCA', dg(ST))
	def('dcagrp_assign_fxs', 'Assign FX Send to DCA', dg(['FX Send', c.FX_SEND]))
	def('dcagrp_assign_fxr', 'Assign FX Return to DCA', dg(FXR))
	def('dcagrp_assign_mix', 'Assign Mix to DCA', dg(['Mix', c.MIX]))
	def('dcagrp_assign_lr', 'Assign LR to DCA', dg(['LR', c.LR]))
	if (notQu16) def('dcagrp_assign_grp', 'Assign Group to DCA', dg(['Group', c.GROUP]))

	/* Send Level */
	def('sendlev_input_mix', 'Level Input to Mix', panOptions(c, 'Mix', qu['mixCount'], -1, qu['mixStereo'], IN, true))
	if (notQu16)
		def(
			'sendlev_input_group',
			'Level Input to Group (Mix mode)',
			panOptions(c, 'Group', qu['grpCount'], 7, 99, IN, true),
		)
	def('sendlev_stereo_mix', 'Level Stereo to Mix', panOptions(c, 'Mix', qu['mixCount'], -1, qu['mixStereo'], ST, true))
	if (notQu16)
		def(
			'sendlev_stereo_group',
			'Level Stereo to Group (Mix mode)',
			panOptions(c, 'Group', qu['grpCount'], 7, 99, ST, true),
		)
	def(
		'sendlev_fx_return_mix',
		'Level FX Return to Mix',
		panOptions(c, 'Mix', qu['mixCount'], -1, qu['mixStereo'], FXR, true),
	)
	if (notQu16)
		def(
			'sendlev_fx_return_group',
			'Level FX Return to Group (Mix mode)',
			panOptions(c, 'Group', qu['grpCount'], 7, 99, FXR, true),
		)
	def('sendlev_fx_return_fxs', 'Level FX Return to FX Send', panOptions(c, 'FX Send', qu['fxsCount'], 9, 0, FXR, true))

	/* PAFL Select */
	def('pafl_input', 'PAFL Input', paflOptions('Input Channel', qu['chCount'], -1, 0))
	def('pafl_stereo', 'PAFL Stereo', paflOptions('Stereo Channel', qu['chStereo'], -1, 0))
	def('pafl_lr', 'PAFL LR', paflOptions('LR', 1, -1, 0))
	def('pafl_mix', 'PAFL Mix', paflOptions('Mix', qu['mixCount'], -1, qu['mixStereo']))
	def('pafl_fx_send', 'PAFL FX Send', paflOptions('FX Send', qu['fxsCount'], -1, 0))
	def('pafl_fx_return', 'PAFL FX Return', paflOptions('FX Return', qu['fxrCount'], -1, 0))
	def('pafl_dca', 'PAFL DCA', paflOptions('DCA', qu['dcaCount'], -1, 0))
	if (notQu16) {
		def('pafl_group', 'PAFL Group', paflOptions('Group', qu['grpCount'], -1, 99))
		def('pafl_matrix', 'PAFL Matrix', paflOptions('Matrix', qu['mtxCount'], -1, 99))
	}

	/* Scene Recall */
	def('scene_recall', 'Scene recall', [
		{
			type: 'dropdown',
			label: 'Scene Number',
			id: 'scene',
			default: '0',
			choices: c.SCENES,
			minChoicesForSearch: 0,
		},
	])
	def('scene_step', 'Scene step', [
		{
			type: 'number',
			label: 'Scene +/-',
			id: 'scene',
			default: 1,
			min: -10,
			max: 10,
		},
	])

	def('channel_name', 'Channel name (refresh name variable)', [
		{
			type: 'dropdown',
			label: 'Channel',
			id: 'channel',
			default: '0',
			choices: c.INPUT_CHANNEL,
			minChoicesForSearch: 0,
		},
	])

	/* Local Preamp */
	def('preloc_48_input', 'Preamp Input 48V', [
		{
			type: 'dropdown',
			label: 'Input channel',
			id: 'channel',
			default: 0,
			choices: c.INPUT_CHANNEL,
			minChoicesForSearch: 0,
		},
		{
			type: 'checkbox',
			label: 'Activate',
			id: 'active',
			default: true,
		},
	])

	def('scene_recall_number', 'Scene recall by number (variables/expressions)', [
		{
			type: 'number',
			label: 'Scene number (1-' + qu['sceneCount'] + ')',
			id: 'scene',
			default: 1,
			min: 1,
			max: qu['sceneCount'],
			asInteger: true,
			description: 'Can be an expression, e.g. a custom variable holding the scene number',
		},
	])

	def('preloc_gain_input', 'Preamp Input Gain (local)', [
		{
			type: 'dropdown',
			label: 'Input channel',
			id: 'channel',
			default: 0,
			choices: c.INPUT_CHANNEL,
			minChoicesForSearch: 0,
		},
		{
			type: 'number',
			label: 'Gain (dB, -5 to +60)',
			id: 'gain',
			default: 0,
			min: -5,
			max: 60,
			step: 1,
			clampValues: true,
			description: 'Rear panel (local) preamps only, not dSNAKE/AR inputs',
		},
	])

	/* MMC */
	def(
		'mmc',
		'MMC Transport Control (QuDrive / DAW)',
		[
			{
				type: 'dropdown',
				label: 'Transport',
				id: 'action',
				default: 1,
				choices: [
					{ label: `Stop`, id: 1 },
					{ label: `Play`, id: 2 },
					{ label: `Fast Forward`, id: 4 },
					{ label: `Rewind`, id: 5 },
					{ label: `Record Strobe`, id: 6 },
					{ label: `Pause`, id: 9 },
				],
				minChoicesForSearch: 0,
			},
		],
		'Sends a MIDI Machine Control transport message (F0 7F 7F 06 TC F7), as listed in the Qu MIDI protocol. Use it for QuDrive / DAW transport.',
	)

	/* Shutdown */
	def('shutdown', 'Shutdown')

	self.setActionDefinitions(actions)
}
