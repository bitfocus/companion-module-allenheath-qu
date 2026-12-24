import { CreateConvertToBooleanFeedbackUpgradeScript } from '@companion-module/base'
import { LEGACY_COLOR_FEEDBACKS } from './feedbacks.js'

export const UpgradeScripts = [
	/*
	 * Place your upgrade scripts here
	 * Remember that once it has been added it cannot be removed!
	 */

	// v2.0.0: mute/PAFL feedbacks changed from 'advanced' (fg/bg options) to 'boolean'
	CreateConvertToBooleanFeedbackUpgradeScript(
		Object.fromEntries(LEGACY_COLOR_FEEDBACKS.map((id) => [id, { fg: 'color', bg: 'bgcolor' }])),
	),
]
