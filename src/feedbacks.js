import { combineRgb } from '@companion-module/base'

export const MUTE_STYLE = { color: combineRgb(255, 255, 255), bgcolor: combineRgb(153, 0, 51) }
export const PAFL_STYLE = { color: combineRgb(0, 0, 0), bgcolor: combineRgb(255, 153, 51) }

/**
 * Ids of the feedbacks which were 'advanced' feedbacks with fg/bg colour options in v1.x
 */
export const LEGACY_COLOR_FEEDBACKS = [
	'mute_input',
	'mute_stereo',
	'mute_lr',
	'mute_mix',
	'mute_fx_return',
	'mute_fx_send',
	'mute_group',
	'mute_matrix',
	'mute_dca',
	'mute_mutegroup',
	'pafl_input',
	'pafl_stereo',
	'pafl_lr',
	'pafl_mix',
	'pafl_fx_return',
	'pafl_fx_send',
	'pafl_group',
	'pafl_matrix',
	'pafl_dca',
]

/**
 * Register the feedback definitions
 * @param {import('./main.js').default} self
 */
export function UpdateFeedbacks(self) {
	const feedbacks = {}
	if (!self.qu) {
		self.setFeedbackDefinitions(feedbacks)
		return
	}
	const c = self.choices

	const create = (id, typ, lab, style, chs, ofs) => {
		feedbacks[id] = {
			type: 'boolean',
			name: `${typ} ${lab}`,
			description: `True when the ${lab} is ${typ === 'Mute' ? 'muted' : 'selected for PAFL'}`,
			defaultStyle: style,
			options: [
				{
					type: 'dropdown',
					label: lab,
					id: 'channel',
					default: 0,
					choices: chs,
					minChoicesForSearch: 0,
				},
			],
			callback: (feedback) => {
				return !!self.fdbState[`${typ.toLowerCase()}_` + (parseInt(feedback.options.channel) + ofs)]
			},
		}
	}

	/* Mute */
	create('mute_input', 'Mute', 'Input', MUTE_STYLE, c.INPUT_CHANNEL, 0x20)
	create('mute_stereo', 'Mute', 'Stereo', MUTE_STYLE, c.STEREO_CHANNEL, 0x40)
	create('mute_lr', 'Mute', 'LR', MUTE_STYLE, c.LR, 0x67)
	create('mute_mix', 'Mute', 'Mix', MUTE_STYLE, c.MIX, 0x60)
	create('mute_fx_return', 'Mute', 'FX Return', MUTE_STYLE, c.FX_RETURN, 0x08)
	create('mute_fx_send', 'Mute', 'FX Send', MUTE_STYLE, c.FX_SEND, 0x00)
	if (self.config.model != 'QU16') {
		create('mute_group', 'Mute', 'Group', MUTE_STYLE, c.GROUP, 0x68)
		create('mute_matrix', 'Mute', 'Matrix', MUTE_STYLE, c.MATRIX, 0x6c)
	}
	create('mute_dca', 'Mute', 'DCA', MUTE_STYLE, c.DCA, 0x10)
	create('mute_mutegroup', 'Mute', 'MuteGroup', MUTE_STYLE, c.MUTEGROUP, 0x50)

	/* PAFL */
	create('pafl_input', 'PAFL', 'Input', PAFL_STYLE, c.INPUT_CHANNEL, 0x20)
	create('pafl_stereo', 'PAFL', 'Stereo', PAFL_STYLE, c.STEREO_CHANNEL, 0x40)
	create('pafl_lr', 'PAFL', 'LR', PAFL_STYLE, c.LR, 0x67)
	create('pafl_mix', 'PAFL', 'Mix', PAFL_STYLE, c.MIX, 0x60)
	create('pafl_fx_return', 'PAFL', 'FX Return', PAFL_STYLE, c.FX_RETURN, 0x08)
	create('pafl_fx_send', 'PAFL', 'FX Send', PAFL_STYLE, c.FX_SEND, 0x00)
	if (self.config.model != 'QU16') {
		create('pafl_group', 'PAFL', 'Group', PAFL_STYLE, c.GROUP, 0x68)
		create('pafl_matrix', 'PAFL', 'Matrix', PAFL_STYLE, c.MATRIX, 0x6c)
	}
	create('pafl_dca', 'PAFL', 'DCA', PAFL_STYLE, c.DCA, 0x10)

	self.setFeedbackDefinitions(feedbacks)
}
