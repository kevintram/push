import type { Id } from '../../../convex/_generated/dataModel'
import type { Card, CardSearchResult } from '../../../convex/validators/cards'
import type {
	CollectionDetail,
	CollectionListItem,
	CollectionSearchResult,
} from '../../../convex/validators/collections'
import type { Rep } from '../../../convex/validators/reps'
import type { Section } from '../../../convex/validators/sections'
import type { FieldSet } from '../output/fields'
import type { Row } from '../output/render'
import { collectionPath } from './resolver'

export const CARD_FIELDS: FieldSet = {
	defaults: ['id', 'prompt', 'path', 'state', 'dueDate', 'lastRating'],
	all: [
		'id',
		'prompt',
		'path',
		'state',
		'dueDate',
		'lastRating',
		'answer',
		'collectionId',
		'sectionId',
		'repCount',
		'lastRepDate',
		'flaggedAt',
		'retiredAt',
		'stability',
		'difficulty',
	],
}

export const REP_FIELDS: FieldSet = {
	defaults: ['id', 'date', 'rating', 'guess', 'dueDateAfter'],
	all: [
		'id',
		'cardId',
		'date',
		'rating',
		'guess',
		'dueDateAfter',
		'dueDateBefore',
		'stateAfter',
		'stabilityAfter',
		'difficultyAfter',
	],
}

export const COLLECTION_FIELDS: FieldSet = {
	defaults: ['id', 'title', 'path', 'totalCardCount'],
	all: [
		'id',
		'title',
		'description',
		'parentId',
		'path',
		'totalCardCount',
		'modifiedAt',
	],
}

export const SECTION_FIELDS: FieldSet = {
	defaults: ['id', 'title', 'collectionId'],
	all: ['id', 'title', 'collectionId', 'rank'],
}

export const SEARCH_FIELDS: FieldSet = {
	defaults: ['type', 'id', 'title', 'path'],
	all: [
		'type',
		'id',
		'title',
		'path',
		'description',
		'answer',
		'dueDate',
		'repCount',
	],
}

export function cardRecord(card: Card, path: string): Row {
	return {
		id: card._id,
		prompt: card.prompt,
		path,
		state: card.state,
		dueDate: card.dueDate ?? null,
		lastRating: card.lastRep?.rating ?? null,
		answer: card.answer,
		collectionId: card.collectionId,
		sectionId: card.sectionId ?? null,
		repCount: card.repCount,
		lastRepDate: card.lastRep?.date ?? null,
		flaggedAt: card.flaggedAt ?? null,
		retiredAt: card.retiredAt ?? null,
		stability: card.stability ?? null,
		difficulty: card.difficulty ?? null,
	}
}

export function repRecord(rep: Rep): Row {
	return {
		id: rep._id,
		cardId: rep.cardId,
		date: rep.date,
		rating: rep.rating,
		guess: rep.guess,
		dueDateAfter: rep.dueDateAfter ?? null,
		dueDateBefore: rep.dueDateBefore ?? null,
		stateAfter: rep.stateAfter ?? null,
		stabilityAfter: rep.stabilityAfter ?? null,
		difficultyAfter: rep.difficultyAfter ?? null,
	}
}

export function collectionListRecord(
	collection: CollectionListItem,
	byId: ReadonlyMap<Id<'collections'>, CollectionListItem>,
): Row {
	return {
		id: collection._id,
		title: collection.title,
		description: collection.description,
		parentId: collection.parentId ?? null,
		path: collectionPath(collection._id, byId),
		totalCardCount: collection.totalCardCount,
		modifiedAt: collection.modifiedAt,
	}
}

export function collectionDetailRecord(
	collection: CollectionDetail,
	totalCardCount?: number,
): Row {
	const ancestors = collection.path
		.map(entry => (typeof entry === 'string' ? entry : entry.title))
		.filter(Boolean)
	const path = [...ancestors, collection.title].join(' / ')
	return {
		id: collection._id,
		title: collection.title,
		description: collection.description,
		parentId: collection.parentId ?? null,
		path,
		totalCardCount: totalCardCount ?? collection.cardCount ?? null,
		modifiedAt: collection.modifiedAt ?? collection._creationTime,
	}
}

export function sectionRecord(section: Section): Row {
	return {
		id: section._id,
		title: section.title,
		collectionId: section.collectionId,
		rank: section.rank ?? null,
	}
}

export function collectionSearchRecord(item: CollectionSearchResult): Row {
	return {
		type: 'collection',
		id: item._id,
		title: item.title,
		path: [...item.pathTitles, item.title].join(' / '),
		description: item.description,
		answer: null,
		dueDate: null,
		repCount: null,
	}
}

export function cardSearchRecord(item: CardSearchResult): Row {
	return {
		type: 'card',
		id: item._id,
		title: item.prompt,
		path: item.pathTitles.join(' / '),
		description: null,
		answer: item.answer,
		dueDate: item.dueDate ?? null,
		repCount: item.repCount,
	}
}
