import Foundation

/// A calendar day with no time or time zone, such as the day a card is due.
/// The backend stores these as `YYYY-MM-DD`.
struct CalendarDate: Hashable, Sendable {
	let year: Int
	let month: Int
	let day: Int

	/// The day `date` falls on where the user is.
	init(_ date: Date, in timeZone: TimeZone = .autoupdatingCurrent) {
		var calendar = Calendar(identifier: .gregorian)
		calendar.timeZone = timeZone
		let parts = calendar.dateComponents([.year, .month, .day], from: date)
		self.init(year: parts.year ?? 0, month: parts.month ?? 0, day: parts.day ?? 0)
	}

	private init(year: Int, month: Int, day: Int) {
		self.year = year
		self.month = month
		self.day = day
	}

	static var today: CalendarDate { CalendarDate(Date()) }

	func adding(days: Int) -> CalendarDate {
		CalendarDate(
			startInUTC.addingTimeInterval(TimeInterval(days) * 86_400), in: Self.utc)
	}

	/// How many days `self` is after `other`. Negative when it is before.
	func days(since other: CalendarDate) -> Int {
		// Days in UTC are all the same length, so daylight saving can't skew this.
		Int((startInUTC.timeIntervalSince(other.startInUTC) / 86_400).rounded())
	}

	/// The start of the day where the user is, for date pickers.
	var startOfDay: Date { start(in: .autoupdatingCurrent) }

	private static let utc = TimeZone(secondsFromGMT: 0)!

	private var startInUTC: Date { start(in: Self.utc) }

	private func start(in timeZone: TimeZone) -> Date {
		var calendar = Calendar(identifier: .gregorian)
		calendar.timeZone = timeZone
		return calendar.date(from: DateComponents(year: year, month: month, day: day))!
	}
}

extension CalendarDate: Comparable {
	static func < (a: CalendarDate, b: CalendarDate) -> Bool {
		(a.year, a.month, a.day) < (b.year, b.month, b.day)
	}
}

extension CalendarDate: LosslessStringConvertible {
	init?(_ description: String) {
		guard let match = description.wholeMatch(of: /(\d{4})-(\d{2})-(\d{2})/),
			let year = Int(match.1), let month = Int(match.2), let day = Int(match.3)
		else { return nil }

		let date = CalendarDate(year: year, month: month, day: day)
		// February 30 would roll over into March.
		guard CalendarDate(date.startInUTC, in: Self.utc) == date else { return nil }
		self = date
	}

	var description: String { String(format: "%04d-%02d-%02d", year, month, day) }
}

extension CalendarDate: Codable {
	init(from decoder: any Decoder) throws {
		let container = try decoder.singleValueContainer()
		let text = try container.decode(String.self)
		guard let date = CalendarDate(text) else {
			throw DecodingError.dataCorruptedError(
				in: container, debugDescription: "\(text) is not a YYYY-MM-DD date")
		}
		self = date
	}

	func encode(to encoder: any Encoder) throws {
		var container = encoder.singleValueContainer()
		try container.encode(description)
	}
}
