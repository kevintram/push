import { Button } from '~/components/ui'
import { iconSizes } from '~/styles/tokens.stylex'

import type { Rating } from '../types/rep.types'
import { RatingIcon } from './RatingIcon'
import { RatingMenu } from './RatingMenu'
import { unrated } from './repRatings'

type RatingPickerProps = {
	onSetRating: (rating: Rating) => void
	rating: Rating | undefined
}

export function RatingPicker({ onSetRating, rating }: RatingPickerProps) {
	return (
		<RatingMenu
			onSetRating={onSetRating}
			rating={rating}
			trigger={
				<Button iconOnly shape='round' size='micro' variant='ghost' />
			}
		>
			{rating ? (
				<RatingIcon rating={rating} />
			) : (
				<unrated.Icon aria-hidden='true' size={iconSizes.sm} />
			)}
		</RatingMenu>
	)
}
