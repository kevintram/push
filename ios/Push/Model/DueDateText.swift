import Foundation

// How dates read. They match the web app's `src/utils/date.ts`, except that dates
// early next year leave out the year, which phones have no room for.
extension CalendarDate {
	/// A day near today by name, such as "Yesterday" or "in 3d", and any other
	/// as `shortText`.
	func relativeText(today: CalendarDate = .today) -> String {
		switch days(since: today) {
		case 0: "Today"
		case 1: "Tomorrow"
		case -1: "Yesterday"
		case let days where (-7 ... -2).contains(days): "\(-days)d ago"
		case let days where (2...7).contains(days): "in \(days)d"
		default: shortText(today: today)
		}
	}

	/// "Today", or the month and day, plus the year when it could be unclear.
	func shortText(today: CalendarDate = .today) -> String {
		if self == today { return "Today" }
		let isSoon = (0..<330).contains(days(since: today))
		return year == today.year || isSoon ? "\(monthName) \(day)" : fullText
	}

	/// The month, day and year, such as "Jan 25, 2027".
	var fullText: String { "\(monthName) \(day), \(year)" }

	// The app is only in English, so its dates are too.
	private var monthName: String {
		[
			"Jan", "Feb", "Mar", "Apr", "May", "Jun",
			"Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
		][month - 1]
	}
}

/// When a card is due, as its details row shows it.
struct DueStatus: Equatable {
	enum Tone { case normal, today, late, muted }

	let text: String
	let tone: Tone

	/// Nil when the card isn't scheduled.
	init?(dueDate: CalendarDate?, isRetired: Bool, today: CalendarDate = .today) {
		if isRetired {
			self.text = "Retired"
			self.tone = .muted
		} else if let dueDate {
			let text = dueDate.relativeText(today: today)
			self.text = text.prefix(1).uppercased() + text.dropFirst()
			self.tone = dueDate < today ? .late : dueDate == today ? .today : .normal
		} else {
			return nil
		}
	}
}

/// "1 card", "3 cards".
func pluralize(_ count: Int, _ noun: String) -> String {
	"\(count) \(noun)\(count == 1 ? "" : "s")"
}
