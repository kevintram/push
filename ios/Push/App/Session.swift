import UIKit

/// A signed-in user's data, and what every screen needs to work with it.
@MainActor
@Observable
final class Session {
	@ObservationIgnored let account: any Account
	@ObservationIgnored let backend: any Backend
	@ObservationIgnored let connection: Connection
	@ObservationIgnored let messages = MessageCenter()

	/// Every collection. Many screens read this, so they share it.
	@ObservationIgnored let collections: LiveQuery<[CardCollection]>

	/// Follows the calendar, so that queues roll over at midnight.
	private(set) var today = CalendarDate.today
	private(set) var queues: [Queue: LiveQuery<[Card]>]

	init(account: any Account, backend: any Backend) {
		self.account = account
		self.backend = backend
		connection = account.connection
		collections = LiveQuery { backend.collections() }
		queues = Self.makeQueues(backend, today: .today)
		forgetDeletedPages()

		for name in [
			UIApplication.significantTimeChangeNotification,
			UIApplication.willEnterForegroundNotification,
		] {
			NotificationCenter.default.addObserver(
				self, selector: #selector(updateToday), name: name, object: nil)
		}
	}

	@objc private func updateToday() {
		guard today != .today else { return }
		today = .today
		// Yesterday's cards stay until today's arrive.
		queues = Self.makeQueues(backend, today: today, showing: queues.mapValues(\.value))
	}

	private static func makeQueues(
		_ backend: any Backend, today: CalendarDate, showing cards: [Queue: [Card]?] = [:]
	) -> [Queue: LiveQuery<[Card]>] {
		Dictionary(
			uniqueKeysWithValues: Queue.allCases.map { queue in
				(
					queue,
					LiveQuery(cards[queue] ?? nil) { backend.cards(in: queue, today: today) }
				)
			})
	}

	// MARK: Collections

	func collection(_ id: CardCollection.ID) -> CardCollection? {
		collections.value?.first { $0.id == id }
	}

	/// The titles from the top level down to a collection.
	func titles(to id: CardCollection.ID) -> [String] {
		guard let collection = collection(id) else { return [] }
		return (collection.path + [id]).compactMap { self.collection($0)?.displayTitle }
	}

	/// Collections opened lately, the last one last. They stay up to date, so that
	/// going back to one shows its cards right away.
	@ObservationIgnored private var recentPages: [CollectionPage] = []

	func page(of id: CardCollection.ID) -> CollectionPage {
		let page =
			recentPages.first { $0.id == id }
			?? CollectionPage(
				id: id, sections: LiveQuery { [backend] in backend.sections(in: id) },
				cards: LiveQuery { [backend] in backend.cards(in: id) })
		page.sections.retryIfFailed()
		page.cards.retryIfFailed()
		recentPages.removeAll { $0.id == id }
		recentPages.append(page)
		if recentPages.count > 5 { recentPages.removeFirst() }
		return page
	}

	/// Stops keeping the pages of deleted collections up to date. The backend
	/// refuses to send them, and they would keep asking.
	private func forgetDeletedPages() {
		let latest = Observations { [weak self] in self?.collections.value }
		Task { [weak self] in
			var known: Set<CardCollection.ID> = []
			for await collections in latest {
				guard let collections else { continue }
				let ids = Set(collections.map(\.id))
				// A new collection can be opened before it is known.
				let deleted = known.subtracting(ids)
				self?.recentPages.removeAll { deleted.contains($0.id) }
				known = ids
			}
		}
	}

	// MARK: Card text

	@ObservationIgnored private var cardTexts: [Card.ID: EditSaver<CardText>] = [:]

	/// A card's question and answer, with any edits that aren't saved yet.
	func text(of card: Card) -> CardText {
		let latest = CardText(prompt: card.prompt, answer: card.answer)
		return cardTexts[card.id]?.value(given: latest) ?? latest
	}

	/// Saves edits to a card. Every screen that edits it shares one.
	func textSaver(for card: Card) -> EditSaver<CardText> {
		if let saver = cardTexts[card.id] {
			_ = text(of: card)
			return saver
		}
		let saver = EditSaver(text(of: card), session: self) { [backend] text in
			try await backend.updateCard(card.id, prompt: text.prompt, answer: text.answer)
		}
		cardTexts[card.id] = saver
		return saver
	}

	/// Forgets edits to a card that was deleted.
	func discardText(of id: Card.ID) {
		cardTexts.removeValue(forKey: id)?.discard()
	}

	// MARK: Section names

	@ObservationIgnored private var sectionNames: [CardSection.ID: EditSaver<String>] = [:]

	/// A section's name, with any edit that isn't saved yet.
	func name(of section: CardSection) -> String {
		sectionNames[section.id]?.value(given: section.title) ?? section.title
	}

	func nameSaver(for section: CardSection) -> EditSaver<String> {
		if let saver = sectionNames[section.id] { return saver }
		let saver = EditSaver(section.title, session: self) { [backend] in
			try await backend.renameSection(section.id, to: $0)
		}
		sectionNames[section.id] = saver
		return saver
	}

	/// Forgets an edit to the name of a section that was deleted.
	func discardName(of id: CardSection.ID) {
		sectionNames.removeValue(forKey: id)?.discard()
	}

	// MARK: Changes

	/// Makes a change right away, or tells the user why it can't be made.
	/// Returns nil if it wasn't.
	@discardableResult
	func change<Value>(_ body: () async throws -> Value) async -> Value? {
		guard connection.isOnline else {
			messages.show(.offline("Changes can’t be saved."))
			return nil
		}
		do {
			return try await body()
		} catch {
			messages.show(.couldNotSave)
			return nil
		}
	}

	/// Takes back a change. If that fails, the user can try again.
	func undoButton(
		titled title: String = "Undo", _ undo: @escaping () async throws -> Void,
		then: @escaping () -> Void = {}
	) -> Message.Button {
		.init(title: title) { [self] in
			guard connection.isOnline else {
				var message = Message.offline("You can undo once you’re back online.")
				message.button = undoButton(undo, then: then)
				message.wait = connection.waitUntilOnline
				return messages.show(message)
			}
			Task {
				do {
					try await undo()
					then()
				} catch {
					var message = Message("Couldn’t undo.")
					message.button = undoButton(titled: "Try again", undo, then: then)
					messages.show(message)
				}
			}
		}
	}
}

/// What a collection's page shows.
@MainActor
struct CollectionPage {
	let id: CardCollection.ID
	let sections: LiveQuery<[CardSection]>
	let cards: LiveQuery<[Card]>

	var isLoaded: Bool { sections.value != nil && cards.value != nil }
	/// Whether something is still to arrive, and nothing went wrong.
	var isLoading: Bool {
		!isLoaded && (sections.value != nil || sections.isLoading)
			&& (cards.value != nil || cards.isLoading)
	}
}
