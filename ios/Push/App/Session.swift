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
		queues = Self.makeQueues(backend, today: today)
	}

	private static func makeQueues(_ backend: any Backend, today: CalendarDate)
		-> [Queue: LiveQuery<[Card]>]
	{
		Dictionary(
			uniqueKeysWithValues: Queue.allCases.map { queue in
				(queue, LiveQuery { backend.cards(in: queue, today: today) })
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

	// MARK: Card text

	@ObservationIgnored private var cardTexts: [Card.ID: TextSaver<CardText>] = [:]

	/// A card's question and answer, with any edits that aren't saved yet.
	func text(of card: Card) -> CardText {
		let latest = CardText(prompt: card.prompt, answer: card.answer)
		return cardTexts[card.id]?.text(given: latest) ?? latest
	}

	/// Saves edits to a card. Every screen that edits it shares one.
	func textSaver(for card: Card) -> TextSaver<CardText> {
		if let saver = cardTexts[card.id] {
			_ = text(of: card)
			return saver
		}
		let saver = TextSaver(text(of: card), session: self) { [backend] text in
			try await backend.updateCard(card.id, prompt: text.prompt, answer: text.answer)
		}
		cardTexts[card.id] = saver
		return saver
	}

	/// Forgets edits to a card that was deleted.
	func discardText(of id: Card.ID) {
		cardTexts.removeValue(forKey: id)?.discard()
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
}
