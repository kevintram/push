import { usageError } from './errors'

/** The fields a record type offers. */
export type FieldSet = {
	all: ReadonlyArray<string>
	defaults: ReadonlyArray<string>
}

/** The fields `--fields` selects, in the order given. */
export function selectFields(
	spec: string | undefined,
	fieldSet: FieldSet,
): Array<string> {
	if (spec === undefined) return [...fieldSet.defaults]
	const selected: Array<string> = []
	for (const token of spec.split(',').map(part => part.trim())) {
		const expanded = token === 'all' ? fieldSet.all : [token]
		for (const field of expanded) {
			if (!fieldSet.all.includes(field)) {
				throw usageError(
					`Unknown field "${field}". Fields: ${fieldSet.all.join(', ')}`,
				)
			}
			if (!selected.includes(field)) selected.push(field)
		}
	}
	return selected
}
