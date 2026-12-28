import { Button } from '~/components/ui'

type AnswerToggleProps = {
	isShown: boolean
	/** Omit when there is nothing to hide, which leaves the button out. */
	onToggle?: () => void
}

/** Shows a card's answer in hide mode, or hides it again. */
export function AnswerToggle({ isShown, onToggle }: AnswerToggleProps) {
	if (!onToggle) return null

	return (
		<Button onClick={onToggle} shape='round' size='tiny' variant='raised'>
			{isShown ? 'Hide answer' : 'Show answer'}
		</Button>
	)
}
