import { combineRgb } from '@companion-module/base'
import { MUTE_STYLE, PAFL_STYLE } from './feedbacks.js'

/**
 * Register the preset definitions
 * @param {import('./main.js').default} self
 */
export function UpdatePresets(self) {
	const qu = self.qu
	const structure = []
	const presets = {}

	if (!qu) {
		/* Scenes */
		const simple = (sectionId, sectionName, id, name, text, actionId, options) => {
			presets[id] = {
				type: 'simple',
				name,
				style: { text, size: 'auto', color: combineRgb(255, 255, 255), bgcolor: combineRgb(0, 0, 0) },
				steps: [{ down: [{ actionId, options }], up: [] }],
				feedbacks: [],
			}
			section(sectionId, sectionName).definitions.push(id)
		}
		simple('scene', 'Scenes', 'scene_prev', 'Previous scene', `Scene -1\n$(${self.label}:currentScene)`, 'scene_step', {
			scene: -1,
		})
		simple('scene', 'Scenes', 'scene_next', 'Next scene', `Scene +1\n$(${self.label}:currentScene)`, 'scene_step', {
			scene: 1,
		})

		/* Transport (MMC) */
		const transport = [
			['Play', 2],
			['Stop', 1],
			['Pause', 9],
			['Rewind', 5],
			['Fast Forward', 4],
		]
		for (const [label, action] of transport) {
			simple('transport', 'Transport (MMC)', `mmc_${action}`, `Transport ${label}`, label, 'mmc', { action })
		}

		self.setPresetDefinitions(structure, presets)
		return
	}

	const sections = {}
	const section = (id, name) => {
		if (!sections[id]) {
			sections[id] = { id, name, definitions: [] }
			structure.push(sections[id])
		}
		return sections[id]
	}

	/**
	 * Toggle button with feedback, same layout as the v1.x presets
	 * @param {string} sectionId
	 * @param {string} sectionName
	 * @param {string} groupName category name (v1.x)
	 * @param {string} label
	 * @param {string} typ action and feedback id
	 * @param {string} optKey 'mute' or 'pafl'
	 * @param {string} text second line of text
	 * @param {number} cnt number of buttons
	 * @param {number} ofs first Qu channel number (for the channel name variable)
	 * @param {number} first first channel option value
	 */
	const createToggle = (sectionId, sectionName, groupName, label, typ, optKey, text, cnt, ofs, first = 0) => {
		if (cnt <= 0) return
		const group = { id: `${sectionId}_${groupName}`, type: 'simple', name: groupName, presets: [] }
		section(sectionId, sectionName).definitions.push(group)

		for (let i = 0; i < cnt; i++) {
			const channel = first + i
			const id = `${typ}_${channel}`
			presets[id] = {
				type: 'simple',
				name: `${label} ${i + 1}`,
				style: {
					text: `$(${self.label}:ch_name_${ofs + i})\n${text}`,
					size: 'auto',
					color: combineRgb(255, 255, 255),
					bgcolor: combineRgb(0, 0, 0),
				},
				steps: [
					{
						down: [{ actionId: typ, options: { channel, [optKey]: 0 } }],
						up: [],
					},
				],
				feedbacks: [{ feedbackId: typ, options: { channel }, style: optKey === 'mute' ? MUTE_STYLE : PAFL_STYLE }],
			}
			group.presets.push(id)
		}
	}

	const notQu16 = self.config.model != 'QU16'

	/* MUTE */
	const mute = (cat, lab, typ, cnt, ofs, first) =>
		createToggle('mute', 'Mute', cat, lab, typ, 'mute', 'Mute', cnt, ofs, first)
	mute('Mute Input', 'Input channel', 'mute_input', qu['chCount'], 32)
	mute('Mute Stereo', 'Stereo channel', 'mute_stereo', qu['chStereo'], 64)
	mute('Mute LR', 'LR', 'mute_lr', 1, 103)
	mute('Mute Mix', 'Mix', 'mute_mix', qu['mixCount'], 96)
	mute('Mute Stereo Mix', 'Mix', 'mute_mix', qu['mixStereo'], 100, qu['mixCount'])
	if (notQu16) {
		mute('Mute Group', 'Group', 'mute_group', qu['grpCount'], 104)
		mute('Mute Matrix', 'Matrix', 'mute_matrix', qu['mtxCount'], 108)
	}
	mute('Mute FX Send', 'FX Send', 'mute_fx_send', qu['fxsCount'], 0)
	mute('Mute FX Return', 'FX Return', 'mute_fx_return', qu['fxrCount'], 8)
	mute('Mute DCA', 'DCA', 'mute_dca', qu['dcaCount'], 16)
	mute('Mute MuteGroup', 'MuteGroup', 'mute_mutegroup', qu['muteGroup'], 80)

	/* PAFL */
	const pafl = (cat, lab, typ, cnt, ofs, first) =>
		createToggle('pafl', 'PAFL', cat, lab, typ, 'pafl', 'PAFL', cnt, ofs, first)
	pafl('PAFL Input', 'Input channel', 'pafl_input', qu['chCount'], 32)
	pafl('PAFL Stereo', 'Stereo channel', 'pafl_stereo', qu['chStereo'], 64)
	pafl('PAFL LR', 'LR', 'pafl_lr', 1, 103)
	pafl('PAFL Mix', 'Mix', 'pafl_mix', qu['mixCount'], 96)
	pafl('PAFL Stereo Mix', 'Mix', 'pafl_mix', qu['mixStereo'], 100, qu['mixCount'])
	if (notQu16) {
		pafl('PAFL Group', 'Group', 'pafl_group', qu['grpCount'], 104)
		pafl('PAFL Matrix', 'Matrix', 'pafl_matrix', qu['mtxCount'], 108)
	}
	pafl('PAFL FX Send', 'FX Send', 'pafl_fx_send', qu['fxsCount'], 0)
	pafl('PAFL FX Return', 'FX Return', 'pafl_fx_return', qu['fxrCount'], 8)
	pafl('PAFL DCA', 'DCA', 'pafl_dca', qu['dcaCount'], 16)

	/* Scenes */
	const simple = (sectionId, sectionName, id, name, text, actionId, options) => {
		presets[id] = {
			type: 'simple',
			name,
			style: { text, size: 'auto', color: combineRgb(255, 255, 255), bgcolor: combineRgb(0, 0, 0) },
			steps: [{ down: [{ actionId, options }], up: [] }],
			feedbacks: [],
		}
		section(sectionId, sectionName).definitions.push(id)
	}
	simple('scene', 'Scenes', 'scene_prev', 'Previous scene', `Scene -1\n$(${self.label}:currentScene)`, 'scene_step', {
		scene: -1,
	})
	simple('scene', 'Scenes', 'scene_next', 'Next scene', `Scene +1\n$(${self.label}:currentScene)`, 'scene_step', {
		scene: 1,
	})

	/* Transport (MMC) */
	const transport = [
		['Play', 2],
		['Stop', 1],
		['Pause', 9],
		['Rewind', 5],
		['Fast Forward', 4],
	]
	for (const [label, action] of transport) {
		simple('transport', 'Transport (MMC)', `mmc_${action}`, `Transport ${label}`, label, 'mmc', { action })
	}

	self.setPresetDefinitions(structure, presets)
}
