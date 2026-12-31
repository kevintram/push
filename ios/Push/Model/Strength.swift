import Foundation

/// How long a card is likely to be remembered, matching the web app's
/// `src/modules/reps/utils/cardSrs.ts`.
struct Strength: Hashable, Sendable {
	/// Whole days, up to a year.
	let days: Int

	init(stability: Double) {
		days = min(Int(max(0, stability)), 365)
	}

	/// How many of the four bars are filled: a week, a month, half a year, a year.
	var level: Int { [7, 30, 180, 360].count { days >= $0 } }

	/// Days under a month, then whole months: "28d", "3mo".
	var text: String { Self.text(days: days) }

	var explanation: String {
		let (count, unit) = Self.split(days: days)
		return "Estimated to remember for \(pluralize(count, unit == "d" ? "day" : "month"))"
	}

	/// The change since `previous`, such as "+16d", or "new" without one.
	func changeText(since previous: Strength?) -> String {
		guard let previous else { return "new" }
		let change = days - previous.days
		return (change < 0 ? "−" : "+") + Self.text(days: abs(change))
	}

	private static func text(days: Int) -> String {
		let (count, unit) = split(days: days)
		return "\(count)\(unit)"
	}

	private static func split(days: Int) -> (count: Int, unit: String) {
		days < 30 ? (days, "d") : (days / 30, "mo")
	}
}
