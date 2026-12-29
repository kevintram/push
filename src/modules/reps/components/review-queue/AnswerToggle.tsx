import { Button } from '~/components/ui'

type AnswerToggleProps = {
	isShown: boolean
	onToggle: () => void
}

/** Shows the answer of the card under review, or hides it again. */
export function AnswerToggle({ isShown, onToggle }: AnswerToggleProps) {
	return (
		<Button onClick={onToggle} shape='round' size='tiny' variant='raised'>
			{isShown ? 'Hide answer' : 'Show answer'}
		</Button>
	)
}
