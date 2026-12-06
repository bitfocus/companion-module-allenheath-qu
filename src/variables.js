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

	let ca = 5
	for (let i = qu['mixCount']; i < qu['mixStereo'] + qu['mixCount']; i++) {
		add(`level_mix_${96 + i}`, `Mix ${ca}/${ca + 1} Level`)
		add(`ch_name_${96 + i}`, `Mix ${ca}/${ca + 1} Name`, `Mix ${ca}/${ca + 1}`)
		ca = ca + 2
	}

	if (self.config.model != 'QU16') {
		for (let i = 0; i < qu['grpCount']; i++) {
			let ca = 1
			add(`level_mix_${104 + i}`, `Group ${ca}/${ca + 1} Level`)
			add(`ch_name_${104 + i}`, `Group ${ca}/${ca + 1} Name`, `Group ${ca}/${ca + 1}`)
			ca = ca + 2
		}

		for (let i = 0; i < qu['mtxCount']; i++) {
			let ca = 1
			add(`level_mix_${108 + i}`, `Matrix ${ca}/${ca + 1} Level`)
			add(`ch_name_${108 + i}`, `Matrix ${ca}/${ca + 1} Name`, `Matrix ${ca}/${ca + 1}`)
			ca = ca + 2
		}
	}

	for (let i = 0; i < qu['fxsCount']; i++) {
		add(`level_mix_${0 + i}`, `FX Send ${i + 1} Level`)
		add(`ch_name_${0 + i}`, `FX Send ${i + 1} Name`, `FX Snd ${i + 1}`)
	}

	for (let i = 0; i < qu['fxrCount']; i++) {
		add(`level_mix_${8 + i}`, `FX Return ${i + 1} Level`)
		add(`ch_name_${8 + i}`, `FX Return ${i + 1} Name`, `FX Rtn ${i + 1}`)
	}

	for (let i = 0; i < qu['dcaCount']; i++) {
		add(`level_mix_${16 + i}`, `DCA ${i + 1} Level`)
		add(`ch_name_${16 + i}`, `DCA ${i + 1} Name`, `DCA ${i + 1}`)
	}

	for (let i = 0; i < qu['muteGroup']; i++) {
		add(`ch_name_${80 + i}`, `MuteGroup ${i + 1} Name`, `MuteGrp ${i + 1}`)
	}

	add('currentScene', 'Current scene')

	self.setVariableDefinitions(defs)

	// Only fill in defaults for values we have not received from the console yet
	const values = {}
	for (const [id, value] of Object.entries(defaults)) {
		if (self.varCache[id] === undefined) values[id] = value
	}
	if (self.varCache.currentScene === undefined) values.currentScene = 0
	self.setVar(values)
}
