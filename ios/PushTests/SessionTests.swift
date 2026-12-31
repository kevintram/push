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

	@Test func readsTheUserOfAToken() {
		// {"sub":"user_1?>"}, which needs both the padding and the URL alphabet.
		#expect(ClerkAccount.userID(in: "e30.eyJzdWIiOiJ1c2VyXzE_PiJ9.x") == "user_1?>")
		#expect(ClerkAccount.userID(in: "not a token") == nil)
	}
}
