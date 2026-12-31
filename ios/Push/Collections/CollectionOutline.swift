/// A collection's cards in display order: those without a section, then each
/// section's.
struct CollectionOutline {
	struct Group {
		let section: CardSection?
		let cards: [Card]
	}

	let groups: [Group]

	init(sections: [CardSection], cards: [Card]) {
		let sections = sections.inOrder()
		let known = Set(sections.map(\.id))
		// A section deleted a moment ago can still have cards.
		let bySection = Dictionary(grouping: cards) { card in
			card.sectionID.flatMap { known.contains($0) ? $0 : nil }
		}
		groups =
			[Group(section: nil, cards: (bySection[nil] ?? []).inOrder())]
			+ sections.map { Group(section: $0, cards: (bySection[$0.id] ?? []).inOrder()) }
	}

	var cards: [Card] { groups.flatMap(\.cards) }
}
