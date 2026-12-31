import Foundation

/// Values that keep arriving as the data changes, until the reader stops.
typealias Updates<Value> = AsyncThrowingStream<Value, any Error>

/// The signed-in user's data. `ConvexBackend` is the real one, and
/// `SampleBackend` keeps sample data in memory for tests and previews.
@MainActor
protocol Backend: AnyObject {
	func collections() -> Updates<[CardCollection]>
	func sections(in collection: CardCollection.ID) -> Updates<[CardSection]>
	/// In no particular order; see `Sequence.inOrder`.
	func cards(in collection: CardCollection.ID) -> Updates<[Card]>
	func card(_ id: Card.ID) -> Updates<Card>
	func cards(in queue: Queue, today: CalendarDate) -> Updates<[Card]>
	/// Newest first.
	func reps(of card: Card.ID) -> Updates<[Rep]>
	func searchCollections(_ query: String) -> Updates<[CollectionSearchResult]>
	func searchCards(_ query: String) -> Updates<[CardSearchResult]>

	func createCollection(in parent: CardCollection.ID?) async throws -> CardCollection.ID
	func updateCollection(_ id: CardCollection.ID, title: String?, description: String?)
		async throws
	/// Moves a collection into another, or to the top level.
	func moveCollection(_ id: CardCollection.ID, to parent: CardCollection.ID?) async throws
	/// Also deletes everything inside it.
	func deleteCollection(_ id: CardCollection.ID) async throws

	/// Adds a section after another, or first.
	func createSection(
		title: String, in collection: CardCollection.ID, after: CardSection.ID?
	) async throws -> CardSection.ID
	func renameSection(_ id: CardSection.ID, to title: String) async throws
	/// Places a section after another in its collection, or first.
	func moveSection(_ id: CardSection.ID, after: CardSection.ID?) async throws
	func convertSectionToCollection(_ id: CardSection.ID) async throws -> CardCollection.ID

	/// Adds a blank card to the end of a section, or of the cards without one.
	func createCard(in collection: CardCollection.ID, section: CardSection.ID?) async throws
		-> Card.ID
	func updateCard(_ id: Card.ID, prompt: String?, answer: String?) async throws
	/// Sets when each card was flagged or retired, or that it no longer is.
	func setStatus(_ status: CardStatus, of cards: [Card.ID: Double?]) async throws
	/// Places a card after another in a section of its collection, or first.
	func moveCard(_ id: Card.ID, to section: CardSection.ID?, after: Card.ID?) async throws

	/// Moves sections, with their cards, and cards to the end of a collection.
	func move(_ items: CollectionItems, to collection: CardCollection.ID) async throws
	/// Puts sections and cards back exactly where they were.
	func restorePlaces(sections: [CardSection], cards: [Card]) async throws
	/// Deletes sections, with their cards, and cards.
	func delete(_ items: CollectionItems) async throws

	func createRep(card: Card.ID, rating: Rating, date: CalendarDate, guess: String)
		async throws -> CreatedRep
	func updateRep(_ id: Rep.ID, rating: Rating?, date: CalendarDate?, guess: String?)
		async throws
	func deleteRep(_ id: Rep.ID) async throws

	/// Deletes the user's data and their account.
	func deleteAccount() async throws
}

enum Queue: String, CaseIterable, Hashable, Sendable {
	case due, new, late, flagged

	var title: String { rawValue.capitalized }
}

enum CardStatus: Sendable {
	case flagged, retired
}

struct CollectionItems: Hashable, Sendable {
	var sections: [CardSection.ID] = []
	var cards: [Card.ID] = []
}

/// A new rep, and its card as the rep scheduled it.
struct CreatedRep: Sendable, Decodable {
	let rep: Rep
	let card: Card
}

/// A failure the backend explains in words meant for the user.
struct BackendError: Error, Equatable {
	let message: String
}
