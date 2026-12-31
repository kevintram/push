import * as stylex from '@stylexjs/stylex'

import { Button } from '~/components/ui'
import { appHotkeys } from '~/modules/shortcuts/appHotkeys'
import { ariaKeyShortcuts } from '~/modules/shortcuts/ariaKeyShortcuts'
import { ShortcutKeys } from '~/modules/shortcuts/components/ShortcutKeys'
import { spacing } from '~/styles/tokens.stylex'

// A local string, not a shared constant: StyleX can leave an imported
// at-rule key unresolved in dev, emitting invalid CSS.
const narrow = '@container (width < 480px)'

const styles = stylex.create({
	button: { columnGap: spacing.s6 },
	key: {
		display: {
			default: 'contents',
			[narrow]: 'none',
		},
	},
})

type AnswerToggleProps = {
	isShown: boolean
	onToggle: () => void
}

/** Shows the answer of the card under review, or hides it again. */
export function AnswerToggle({ isShown, onToggle }: AnswerToggleProps) {
	return (
		<Button
			aria-keyshortcuts={ariaKeyShortcuts(appHotkeys.toggleAnswer)}
			onClick={onToggle}
			shape='round'
			size='tiny'
			variant={isShown ? 'outline' : 'primary'}
			xstyle={styles.button}
		>
			{isShown ? 'Hide answer' : 'Show answer'}
			<span {...stylex.props(styles.key)}>
				<ShortcutKeys aria-hidden hotkey={appHotkeys.toggleAnswer} />
			</span>
		</Button>
	)
}
