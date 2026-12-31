import Testing

@testable import Push

@MainActor
struct CollectionsTests {
	private let session: Session
	private let backend: SampleBackend

	init() { (session, backend) = Session.sample() }

	@Test func showsWhatIsInsideExpandedCollectionsOnly() async throws {
		try await eventually { session.collections.value != nil }
		let collections = try #require(session.collections.value)
		let tree = CollectionTree(collections)
		let biology = try #require(collections.first { $0.title == "Biology" })

		#expect(
			tree.rows(expanded: []).map(\.collection.title)
				== ["Biology", "Languages", "Music theory"])

		let rows = tree.rows(expanded: [biology.id])
		#expect(
			rows.map(\.collection.title) == ["Biology", "Genetics", "Languages", "Music theory"])
		#expect(rows.map(\.depth) == [0, 1, 0, 0])
		#expect(rows.map(\.hasChildren) == [true, false, true, false])
	}

	@Test func groupsCardsBySection() async throws {
		try await eventually { session.collections.value != nil }
		let biology = try #require(session.collections.value?.first { $0.title == "Biology" })
		let sections = LiveQuery { [backend] in backend.sections(in: biology.id) }
		let cards = LiveQuery { [backend] in backend.cards(in: biology.id) }
		try await eventually { sections.value != nil && cards.value != nil }

		let all = CollectionOutline(sections: sections.value!, cards: cards.value!)
		#expect(all.groups.map { $0.section?.title } == [nil, "Interphase", "Mitosis"])
		#expect(all.groups.map(\.cards.count) == [2, 3, 2])

		// Cards of a section that is gone still show.
		let orphaned = CollectionOutline(sections: [], cards: cards.value!)
		#expect(orphaned.groups.map(\.cards.count) == [7])
	}

	@Test func shortensLongPaths() {
		#expect(pathText(["A", " ", "C"]) == "A / Untitled / C")
		#expect(pathText(["A", "B", "C", "D"]) == "A / … / D")
	}

	@Test func findsTheCardThatWasDragged() {
		typealias Snapshot = CollectionViewController.Snapshot
		func snapshot(_ first: [Card.ID], _ second: [Card.ID]) -> Snapshot {
			var snapshot = Snapshot()
			for (section, cards) in [("A", first), ("B", second)] {
				let group = CollectionViewController.Group.section(.init(section))
				snapshot.appendSections([group])
				snapshot.appendItems(cards.map { .card($0) }, toSection: group)
			}
			return snapshot
		}
		func moved(_ first: [Card.ID], _ second: [Card.ID]) -> Card.ID? {
			CollectionViewController.movedCard(
				from: snapshot([a1, a2], [b1, b2]), to: snapshot(first, second))
		}
		let (a1, a2) = (Card.ID("a1"), Card.ID("a2"))
		let (b1, b2) = (Card.ID("b1"), Card.ID("b2"))

		// Between the same two cards as before, but in the other section.
		#expect(moved([a1], [a2, b1, b2]) == a2)
		#expect(moved([a1], [b1, a2, b2]) == a2)
		#expect(moved([a1, a2, b1], [b2]) == b1)
		#expect(moved([a1, a2], [b1, b2]) == nil)
		#expect([a1, a2].contains(moved([a2, a1], [b1, b2])))
	}
}
