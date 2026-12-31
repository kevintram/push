import Foundation

/// A document's ID in the backend. `Owner` keeps one kind of ID from being
/// used as another.
struct Identifier<Owner>: Hashable, Sendable, Codable, ExpressibleByStringLiteral {
	let rawValue: String

	init(_ rawValue: String) { self.rawValue = rawValue }
	init(stringLiteral value: String) { rawValue = value }

	init(from decoder: any Decoder) throws {
		rawValue = try decoder.singleValueContainer().decode(String.self)
	}

	func encode(to encoder: any Encoder) throws {
		var container = encoder.singleValueContainer()
		try container.encode(rawValue)
	}
}

// Named `CardCollection` and `CardSection` because Swift has a `Collection`
// and SwiftUI a `Section`.

struct CardCollection: Identifiable, Hashable, Sendable, Decodable {
	typealias ID = Identifier<CardCollection>

	let id: ID
	let creationTime: Double
	var title: String
	var description: String
	var parentID: ID?
	/// Its ancestors, from the top level down.
	var path: [ID]
	/// Includes the cards in its subcollections.
	var totalCardCount: Int
	/// Epoch milliseconds.
	var modifiedAt: Double

	enum CodingKeys: String, CodingKey {
		case id = "_id"
		case creationTime = "_creationTime"
		case parentID = "parentId"
		case title, description, path, totalCardCount, modifiedAt
	}

	var displayTitle: String { title.nonBlank ?? "Untitled" }
}

struct CardSection: Identifiable, Hashable, Sendable, Decodable, Ranked {
	typealias ID = Identifier<CardSection>

	let id: ID
	let creationTime: Double
	var collectionID: CardCollection.ID
	var title: String
	var rank: String?

	enum CodingKeys: String, CodingKey {
		case id = "_id"
		case creationTime = "_creationTime"
		case collectionID = "collectionId"
		case title, rank
	}

	var displayTitle: String { title.nonBlank ?? "Untitled section" }
}

struct Card: Identifiable, Hashable, Sendable, Decodable, Ranked {
	typealias ID = Identifier<Card>

	let id: ID
	let creationTime: Double
	var collectionID: CardCollection.ID
	var sectionID: CardSection.ID?
	var rank: String?
	var prompt: String
	var answer: String
	/// Epoch milliseconds. Nil when the card isn't flagged.
	var flaggedAt: Double?
	/// Epoch milliseconds. Nil when the card isn't retired.
	var retiredAt: Double?
	var stability: Double?
	var dueDate: CalendarDate?
	var repCount: Int

	enum CodingKeys: String, CodingKey {
		case id = "_id"
		case creationTime = "_creationTime"
		case collectionID = "collectionId"
		case sectionID = "sectionId"
		case rank, prompt, answer, flaggedAt, retiredAt, stability, dueDate, repCount
	}
}

struct Rep: Identifiable, Hashable, Sendable, Decodable {
	typealias ID = Identifier<Rep>

	let id: ID
	let creationTime: Double
	let cardID: Card.ID
	var rating: Rating
	var date: CalendarDate
	var guess: String
	var stabilityBefore: Double?
	var stabilityAfter: Double?

	enum CodingKeys: String, CodingKey {
		case id = "_id"
		case creationTime = "_creationTime"
		case cardID = "cardId"
		case rating, date, guess, stabilityBefore, stabilityAfter
	}
}

enum Rating: String, CaseIterable, Hashable, Sendable, Codable {
	case miss, hard, good, easy

	var title: String { rawValue.capitalized }
}

struct CollectionSearchResult: Identifiable, Hashable, Sendable, Decodable {
	let id: CardCollection.ID
	let title: String
	let description: String
	/// The titles of the collections it is in, from the top level down.
	let pathTitles: [String]

	enum CodingKeys: String, CodingKey {
		case id = "_id"
		case title, description, pathTitles
	}
}

struct CardSearchResult: Identifiable, Hashable, Sendable, Decodable {
	let id: Card.ID
	let collectionID: CardCollection.ID
	let prompt: String
	let answer: String
	let repCount: Int
	let dueDate: CalendarDate?
	let stability: Double?
	let flaggedAt: Double?
	let retiredAt: Double?
	/// The titles of the collections it is in, from the top level down.
	let pathTitles: [String]

	enum CodingKeys: String, CodingKey {
		case id = "_id"
		case collectionID = "collectionId"
		case prompt, answer, repCount, dueDate, stability, flaggedAt, retiredAt, pathTitles
	}
}

/// What lists show about a card, for a whole card or a search result.
protocol CardDetails {
	var id: Card.ID { get }
	var prompt: String { get }
	var dueDate: CalendarDate? { get }
	var stability: Double? { get }
	var repCount: Int { get }
	var flaggedAt: Double? { get }
	var retiredAt: Double? { get }
}

extension CardDetails {
	var displayPrompt: String { prompt.nonBlank ?? "Untitled" }
	var isFlagged: Bool { flaggedAt != nil }
	var isRetired: Bool { retiredAt != nil }
	var strength: Strength? { stability.map(Strength.init) }
}

extension Card: CardDetails {}
extension CardSearchResult: CardDetails {}

extension Queue {
	/// The same rules as the backend's queues.
	func contains(_ card: Card, today: CalendarDate) -> Bool {
		if self == .flagged { return card.isFlagged }
		guard !card.isRetired else { return false }
		return switch self {
		case .new: card.dueDate == nil
		case .due: card.dueDate == today
		case .late: card.dueDate.map { $0 < today } ?? false
		case .flagged: false
		}
	}
}

/// Something with a place in a list, which the backend stores as a key.
protocol Ranked {
	var rank: String? { get }
	var creationTime: Double { get }
}

extension Sequence where Element: Ranked {
	/// In display order: anything not placed yet, then by key, then oldest first.
	func inOrder() -> [Element] {
		sorted { a, b in
			if a.rank == b.rank { return a.creationTime < b.creationTime }
			guard let first = a.rank else { return true }
			guard let second = b.rank else { return false }
			// By code unit, as the backend orders them.
			return first.utf8.lexicographicallyPrecedes(second.utf8)
		}
	}
}

extension String {
	/// The text without spaces around it, or nil if there is nothing else.
	var nonBlank: String? {
		let trimmed = trimmingCharacters(in: .whitespacesAndNewlines)
		return trimmed.isEmpty ? nil : trimmed
	}
}
