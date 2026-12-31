import Testing

@testable import Push

struct StrengthTests {
	@Test(arguments: [
		(0.4, "0d", 0), (6.9, "6d", 0), (7, "7d", 1), (29.9, "29d", 1), (30, "1mo", 2),
		(100, "3mo", 2), (180, "6mo", 3), (4000, "12mo", 4),
	])
	func showsDaysThenMonths(stability: Double, text: String, level: Int) {
		let strength = Strength(stability: stability)

		#expect(strength.text == text)
		#expect(strength.level == level)
	}

	@Test func showsTheChangeSinceTheLastRep() {
		#expect(Strength(stability: 28).changeText(since: Strength(stability: 12)) == "+16d")
		#expect(Strength(stability: 1).changeText(since: Strength(stability: 70)) == "−2mo")
		#expect(Strength(stability: 3).changeText(since: nil) == "new")
	}

	@Test func explainsItself() {
		#expect(Strength(stability: 1).explanation == "Estimated to remember for 1 day")
		#expect(Strength(stability: 95).explanation == "Estimated to remember for 3 months")
	}
}
