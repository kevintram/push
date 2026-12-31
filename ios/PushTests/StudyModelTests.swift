import Testing

@testable import Push

@MainActor
struct StudyModelTests {
	private let session: Session
	private let backend: SampleBackend

	init() { (session, backend) = Session.sample() }

	private func study(_ queue: Queue) async throws -> StudyModel {
		let model = StudyModel(queue: queue, session: session)
		try await eventually { model.current != nil }
		return model
	}

	@Test func ratingMovesOnAndUndoingBringsTheCardBackAsItWas() async throws {
		let model = try await study(.due)
		let count = model.cards.count
		let first = try #require(model.current)
		model.guess = "A guess"
		model.toggleAnswer()

		await model.rate(.good)
		#expect(model.cards.count == count - 1)
		#expect(model.current?.id != first.id)
		#expect(model.guess.isEmpty)
		#expect(!model.isAnswerShown)

		let reps = LiveQuery { [backend] in backend.reps(of: first.id) }
		try await eventually { reps.value != nil }
		let rep = try #require(reps.value?.first)
		#expect(rep.guess == "A guess")
		try await backend.deleteRep(rep.id)
		model.goBack(to: first.id)

		try await eventually { model.current?.id == first.id }
		#expect(model.guess == "A guess")
		#expect(model.isAnswerShown)
	}

	@Test func goingBackKeepsTheGuessOnTheNextCard() async throws {
		let model = try await study(.due)
		let cards = model.cards
		model.toggleAnswer()
		await model.rate(.good)
		model.guess = "Next guess"

		let reps = LiveQuery { [backend] in backend.reps(of: cards[0].id) }
		try await eventually { reps.value != nil }
		try await backend.deleteRep(try #require(reps.value?.first).id)
		model.goBack(to: cards[0].id)
		try await eventually { model.current?.id == cards[0].id }

		await model.rate(.good)
		#expect(model.current?.id == cards[1].id)
		#expect(model.guess == "Next guess")
	}

	@Test func aRepThatCannotBeSavedBringsTheCardBack() async throws {
		let model = try await study(.due)
		let first = try #require(model.current)
		model.guess = "A guess"
		model.toggleAnswer()

		backend.failure = CancellationError()
		await model.rate(.good)

		#expect(model.current?.id == first.id)
		#expect(model.guess == "A guess")
		#expect(model.isAnswerShown)
	}

	@Test func doesNotRateWithTheAnswerHiddenOrOffline() async throws {
		let model = try await study(.due)
		let first = model.current?.id
		await model.rate(.good)
		#expect(model.current?.id == first)

		model.toggleAnswer()
		session.connection.networkChanged(isAvailable: false)
		await model.rate(.good)
		#expect(model.current?.id == first)
	}

	@Test func theLastFlaggedCardStaysAfterItIsRated() async throws {
		let model = try await study(.flagged)
		let only = model.current?.id
		#expect(model.cards.count == 1)
		model.guess = "A guess"
		model.toggleAnswer()

		await model.rate(.good)

		#expect(model.current?.id == only)
		#expect(model.guess.isEmpty)
		#expect(!model.isAnswerShown)
	}

	@Test func aCardThatLeavesIsReplacedByTheNextOne() async throws {
		let model = try await study(.due)
		let cards = model.cards
		model.select(cards[1].id)

		try await backend.setStatus(.retired, of: [cards[1].id: 1])

		try await eventually { model.current?.id == cards[2].id }
	}

	@Test func aCardWithoutAnAnswerCanBeRatedRightAway() async throws {
		let model = try await study(.due)
		let card = try #require(model.current)
		try await backend.updateCard(card.id, prompt: nil, answer: "")

		try await eventually { !model.hasAnswer }
		#expect(model.isAnswerShown)
	}
}
