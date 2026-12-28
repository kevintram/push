import { Popover as PopoverPrimitive } from '@base-ui/react/popover'

export { PopoverContent, type PopoverContentProps } from './PopoverContent'

export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger
export const PopoverTitle = PopoverPrimitive.Title
export {
	PopoverHoldContext,
	useHoldablePopover,
	useHoldPopoverOpen,
} from './PopoverHold'
