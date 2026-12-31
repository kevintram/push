import Observation

/// Which card of a queue is being studied, and the rep being made.
@MainActor
@Observable
final class StudyModel {
	private struct Draft {
		var guess = ""
		var isAnswerShown = false
	}

	let queue: Queue
	/// The cards left to study.
	private(set) var cards: [Card] = []
	private(set) var current: Card?
	private var draft = Draft()

	@ObservationIgnored private let session: Session
	/// Where `current` is, to take the card that moves up when it leaves.
	@ObservationIgnored private var index = 0
	/// Rated cards that the backend still has in the queue.
	@ObservationIgnored private var rated: Set<Card.ID> = []
	/// A card to go back to once it is in the queue again.
	@ObservationIgnored private var returning: Card.ID?
	/// What had been done on the cards that left.
	@ObservationIgnored private var leftDrafts: [Card.ID: Draft] = [:]
	/// Cards that start over if they come up again.
	@ObservationIgnored private var finished: Set<Card.ID> = []
	@ObservationIgnored private var watch: Task<Void, Never>?

	init(queue: Queue, session: Session) {
		self.queue = queue
		self.session = session
		if let cards = session.queues[queue]?.value { receive(cards) }
		let latest = Observations { [weak session] in session?.queues[queue]?.value }
		watch = Task { [weak self] in
			for await cards in latest {
				guard let self else { return }
				if let cards { receive(cards) }
			}
		}
	}

	deinit { watch?.cancel() }

	var guess: String {
		get { draft.guess }
		set { draft.guess = newValue }
	}

	/// A card without an answer has nothing to hide.
	var hasAnswer: Bool {
		current.map { session.text(of: $0).answer.nonBlank != nil } ?? false
	}

	var isAnswerShown: Bool { draft.isAnswerShown || !hasAnswer }

	func toggleAnswer() { draft.isAnswerShown.toggle() }

	/// Goes to a card in the queue, starting it over.
	func select(_ id: Card.ID) { open(id, Draft()) }

	/// Goes back to a card that left, as it was. Waits if it isn't back yet.
	func goBack(to id: Card.ID) {
		rated.remove(id)
		finished.remove(id)
		returning = id
		if let all = session.queues[queue]?.value { receive(all) }
	}

	// MARK: Rating

	/// Saves a rep and moves on right away. If it can't be saved, the card and
	/// the guess come back.
	func rate(_ rating: Rating) async {
		guard let card = current, isAnswerShown, session.connection.isOnline else { return }
		let guess = draft.guess.nonBlank ?? ""
		leftDrafts[card.id] = draft
		finished.insert(card.id)

		if queue == .flagged {
			// Rating doesn't take a card out of this one.
			let next = index + 1 < cards.count ? cards[index + 1] : card
			open(next.id, Draft())
		} else {
			rated.insert(card.id)
			if let all = session.queues[queue]?.value { receive(all) }
		}

		let created = await session.change { [backend = session.backend, today = session.today] in
			try await backend.createRep(card: card.id, rating: rating, date: today, guess: guess)
		}
		guard let created else { return goBack(to: card.id) }
		if queue.contains(created.card, today: session.today) { rated.remove(card.id) }

		session.messages.show(
			.rated(card, created) { [weak self, session] in
				Task {
					let undone: Void? = await session.change {
						try await session.backend.deleteRep(created.rep.id)
					}
					if undone != nil { self?.goBack(to: card.id) }
				}
			})
	}

	// MARK: Following the queue

	private func receive(_ all: [Card]) {
		rated.formIntersection(all.map(\.id))
		cards = all.filter { !rated.contains($0.id) }

		if let id = returning, cards.contains(where: { $0.id == id }) {
			returning = nil
			open(id, leftDrafts[id] ?? Draft())
		} else if let position = cards.firstIndex(where: { $0.id == current?.id }) {
			index = position
			current = cards[position]
		} else {
			if let current { leftDrafts[current.id] = draft }
			index = max(0, min(index, cards.count - 1))
			current = cards.isEmpty ? nil : cards[index]
			draft =
				current.flatMap { finished.contains($0.id) ? nil : leftDrafts[$0.id] } ?? Draft()
		}
	}

	private func open(_ id: Card.ID, _ draft: Draft) {
		guard let position = cards.firstIndex(where: { $0.id == id }) else { return }
		if let current, current.id != id { leftDrafts[current.id] = self.draft }
		index = position
		current = cards[position]
		self.draft = draft
	}
}
