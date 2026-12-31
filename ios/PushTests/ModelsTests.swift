import Foundation
import Testing

@testable import Push

struct ModelsTests {
	/// The backend leaves out empty fields, and writes whole numbers as `4.0`.
	@Test func readsACardFromTheBackend() throws {
		let json = """
			{"_id": "c1", "_creationTime": 1.5, "collectionId": "k1", "ownerId": "u1",
			"prompt": "Q", "answer": "A", "state": "REVIEW", "stability": 12.25,
			"dueDate": "2027-01-05", "repCount": 4.0, "searchText": "Q A"}
			"""
		let card = try JSONDecoder().decode(Card.self, from: Data(json.utf8))

		#expect(card.id == "c1")
		#expect(card.collectionID == "k1")
		#expect(card.sectionID == nil)
		#expect(card.repCount == 4)
		#expect(card.dueDate == CalendarDate("2027-01-05"))
		#expect(!card.isFlagged && !card.isRetired)
	}

	@Test func ordersByKeyThenAge() {
		struct Item: Ranked, Equatable {
			let rank: String?
			let creationTime: Double
		}
		let items = [
			Item(rank: "a1", creationTime: 1), Item(rank: "Zz", creationTime: 2),
			Item(rank: "a0", creationTime: 4), Item(rank: "a0", creationTime: 3),
			Item(rank: nil, creationTime: 5),
		]

		#expect(items.inOrder().map(\.creationTime) == [5, 2, 3, 4, 1])
	}
}
