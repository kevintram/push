import Testing

@testable import Push

@MainActor
struct SessionTests {
	/// One that stayed could save the last user's text after they sign out.
	@Test func goesAwayAfterACardWasEdited() async throws {
		weak var ended: Session?
		do {
			let (session, _) = Session.sample()
			ended = session
			try await eventually { session.queues[.due]?.value != nil }
			let card = try #require(session.queues[.due]?.value?.first)
			session.textSaver(for: card).edit(CardText(prompt: "Edited", answer: ""))
			session.textSaver(for: card).saveNow()
		}
		try await eventually { ended == nil }
	}

	@Test func aQueryStartsAgainAfterItFails() async throws {
		var attempts = 0
		let query = LiveQuery<Int>(firstWait: .milliseconds(10)) {
			attempts += 1
			let attempt = attempts
			return Updates { updates in
				updates.yield(attempt)
				if attempt == 1 { updates.finish(throwing: CancellationError()) }
			}
		}
		try await eventually { query.value == 2 }
	}

	@Test func aQueryKeepsAnEarlierValueUntilTheFirstOneArrives() async throws {
		let (updates, answer) = Updates<Int>.makeStream()
		let query = LiveQuery(1) { updates }
		#expect(query.value == 1)
		answer.yield(2)
		try await eventually { query.value == 2 }
	}

	@Test func aCollectionOpenedAgainStillHasItsCards() async throws {
		let (session, _) = Session.sample()
		try await eventually { session.collections.value != nil }
		let ids = try #require(session.collections.value).map(\.id)
		let page = session.page(of: ids[0])
		try await eventually { page.isLoaded }
		_ = session.page(of: ids[1])
		#expect(session.page(of: ids[0]).isLoaded)
	}

	@Test func aDeletedCollectionIsNoLongerKeptUpToDate() async throws {
		let (session, backend) = Session.sample()
		try await eventually { session.collections.value != nil }
		let id = try #require(session.collections.value?.first).id
		weak var cards: LiveQuery<[Card]>?
		do {
			let page = session.page(of: id)
			try await eventually { page.isLoaded }
			cards = page.cards
		}
		#expect(cards != nil)
		try await backend.deleteCollection(id)
		try await eventually { cards == nil }
	}

	@Test func aSectionKeepsItsNewNameUntilItIsSaved() async throws {
		let (session, _) = Session.sample()
		try await eventually { session.collections.value != nil }
		let id = try #require(session.collections.value?.first { $0.title == "Biology" }).id
		let page = session.page(of: id)
		try await eventually { page.isLoaded }
		let section = try #require(page.sections.value?.first)
		session.connection.networkChanged(isAvailable: false)
		session.nameSaver(for: section).pick("Renamed")
		#expect(session.name(of: section) == "Renamed")

		session.connection.networkChanged(isAvailable: true)
		try await eventually {
			page.sections.value?.contains { $0.id == section.id && $0.title == "Renamed" } == true
		}
	}

	@Test func anUndoWaitsForTheConnection() async throws {
		let (session, _) = Session.sample()
		var undone = 0
		let button = session.undoButton { undone += 1 }
		session.connection.networkChanged(isAvailable: false)
		button.action()
		try await Task.sleep(for: .milliseconds(50))
		#expect(undone == 0)

		session.connection.networkChanged(isAvailable: true)
		button.action()
		try await eventually { undone == 1 }
	}

	@Test func readsTheUserOfAToken() {
		// {"sub":"user_1?>"}, which needs both the padding and the URL alphabet.
		#expect(ClerkAccount.userID(in: "e30.eyJzdWIiOiJ1c2VyXzE_PiJ9.x") == "user_1?>")
		#expect(ClerkAccount.userID(in: "not a token") == nil)
	}
}
