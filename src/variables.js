/**
 * Build the variable definitions and their default values.
 * Variable ids are identical to the legacy (v1.x) module.
 * @param {import('./main.js').default} self
 */
export function UpdateVariableDefinitions(self) {
	const qu = self.qu
	const defs = {}
	const defaults = {}

	if (!qu) {
		self.variableIds = new Set()
		self.setVariableDefinitions(defs)
		return
	}

	const add = (id, name, value) => {
		defs[id] = { name }
		if (value !== undefined) defaults[id] = value
	}

	for (let i = 0; i < qu['chCount']; i++) {
		add(`level_input_${32 + i}`, `CH ${i + 1} Level`)
		add(`ch_name_${32 + i}`, `CH ${i + 1} Name`, `CH ${i + 1}`)
	}

	for (let i = 0; i < qu['chStereo']; i++) {
		add(`level_stereo_${64 + i}`, `Stereo ${i + 1} Level`)
		add(`ch_name_${64 + i}`, `Stereo ${i + 1} Name`, `ST ${i + 1}`)
	}

	for (let i = 0; i < qu['mixCount']; i++) {
		add(`level_mix_${96 + i}`, `Mix ${i + 1} Level`)
		add(`ch_name_${96 + i}`, `Mix ${i + 1} Name`, `Mix ${i + 1}`)
	}

	add('level_lr_103', 'LR Level')
	add('ch_name_103', 'LR Name', 'LR')

	let ca = 5
	for (let i = qu['mixCount']; i < qu['mixStereo'] + qu['mixCount']; i++) {
		add(`level_mix_${96 + i}`, `Mix ${ca}/${ca + 1} Level`)
		add(`ch_name_${96 + i}`, `Mix ${ca}/${ca + 1} Name`, `Mix ${ca}/${ca + 1}`)
		ca = ca + 2
	}

	if (self.config.model != 'QU16') {
		let ca = 1
		for (let i = 0; i < qu['grpCount']; i++) {
			add(`level_group_${104 + i}`, `Group ${ca}/${ca + 1} Level`)
			add(`level_mix_${104 + i}`, `Group ${ca}/${ca + 1} Level (legacy id)`)
			add(`ch_name_${104 + i}`, `Group ${ca}/${ca + 1} Name`, `Group ${ca}/${ca + 1}`)
			ca = ca + 2
		}

		ca = 1
		for (let i = 0; i < qu['mtxCount']; i++) {
			add(`level_matrix_${108 + i}`, `Matrix ${ca}/${ca + 1} Level`)
			add(`level_mix_${108 + i}`, `Matrix ${ca}/${ca + 1} Level (legacy id)`)
			add(`ch_name_${108 + i}`, `Matrix ${ca}/${ca + 1} Name`, `Matrix ${ca}/${ca + 1}`)
			ca = ca + 2
		}
	}

	for (let i = 0; i < qu['fxsCount']; i++) {
		add(`level_fx_send_${0 + i}`, `FX Send ${i + 1} Level`)
		add(`level_mix_${0 + i}`, `FX Send ${i + 1} Level (legacy id)`)
		add(`ch_name_${0 + i}`, `FX Send ${i + 1} Name`, `FX Snd ${i + 1}`)
	}

	for (let i = 0; i < qu['fxrCount']; i++) {
		add(`level_fx_return_${8 + i}`, `FX Return ${i + 1} Level`)
		add(`level_mix_${8 + i}`, `FX Return ${i + 1} Level (legacy id)`)
		add(`ch_name_${8 + i}`, `FX Return ${i + 1} Name`, `FX Rtn ${i + 1}`)
	}

	for (let i = 0; i < qu['dcaCount']; i++) {
		add(`level_dca_${16 + i}`, `DCA ${i + 1} Level`)
		add(`level_mix_${16 + i}`, `DCA ${i + 1} Level (legacy id)`)
		add(`ch_name_${16 + i}`, `DCA ${i + 1} Name`, `DCA ${i + 1}`)
	}

	for (let i = 0; i < qu['muteGroup']; i++) {
		add(`ch_name_${80 + i}`, `MuteGroup ${i + 1} Name`, `MuteGrp ${i + 1}`)
	}

	/* Send levels: sendlev_<from>_<to>_<from channel>_<to index> */
	const sources = [
		['input', 'CH', 32, qu['chCount']],
		['stereo', 'ST', 64, qu['chStereo']],
		['fx_return', 'FX Rtn', 8, qu['fxrCount']],
	]
	const targets = [['mix', 0, qu['mixCount'] + qu['mixStereo']]]
	if (self.config.model != 'QU16') targets.push(['group', 8, qu['grpCount']])
	targets.push(['fxs', 16, qu['fxsCount']])
	for (const [src, srcLabel, srcBase, srcCount] of sources) {
		for (let i = 0; i < srcCount; i++) {
			for (const [dst, dstBase, dstCount] of targets) {
				for (let j = 0; j < dstCount; j++) {
					add(
						`sendlev_${src}_${dst}_${srcBase + i}_${dstBase + j}`,
						`${srcLabel} ${i + 1} send level to ${sendTargetLabel(dst, j, qu)}`,
					)
				}
			}
		}
	}

	add('currentScene', 'Current scene')

	self.variableIds = new Set(Object.keys(defs))
	self.setVariableDefinitions(defs)

	// Only fill in defaults for values we have not received from the console yet
	const values = {}
	for (const [id, value] of Object.entries(defaults)) {
		if (self.varCache[id] === undefined) values[id] = value
	}
	if (self.varCache.currentScene === undefined) values.currentScene = 0
	self.setVar(values)
}

function sendTargetLabel(dst, j, qu) {
	if (dst === 'mix')
		return j < qu['mixCount'] ? `Mix ${j + 1}` : `Mix ${5 + (j - qu['mixCount']) * 2}/${6 + (j - qu['mixCount']) * 2}`
	if (dst === 'group') return `Group ${1 + j * 2}/${2 + j * 2}`
	return `FX Send ${j + 1}`
}
