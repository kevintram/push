import type { StyleXStyles } from '@stylexjs/stylex'
import * as stylex from '@stylexjs/stylex'

import type { ButtonSize } from '~/components/ui'
import { fontSizes } from '~/styles/tokens.stylex'

import type { Rep } from '../types/rep.types'
import { StrengthSignal } from './StrengthSignal'

const sizeVariants = stylex.create({
	micro: { fontSize: fontSizes.sm },
	tiny: { fontSize: fontSizes.sm },
	small: { fontSize: fontSizes.md },
	medium: { fontSize: fontSizes.md },
	large: { fontSize: fontSizes.md },
})

type RepStrengthProps = {
	rep: Rep
	changeXstyle?: StyleXStyles
	size?: ButtonSize
}

export function RepStrength({
	rep,
	changeXstyle,
	size = 'medium',
}: RepStrengthProps) {
	return (
		<StrengthSignal
			stability={rep.stabilityAfter ?? null}
			changeXstyle={changeXstyle}
			stabilityBefore={rep.stabilityBefore ?? null}
			xstyle={sizeVariants[size]}
		/>
	)
}
