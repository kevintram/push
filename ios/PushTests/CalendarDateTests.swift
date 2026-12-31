import Foundation
import Testing

@testable import Push

struct CalendarDateTests {
	private func day(_ text: String) -> CalendarDate { CalendarDate(text)! }

	@Test(arguments: ["2027-02-30", "2027-1-5", "", "tomorrow", "2027-01-05T00:00"])
	func rejectsTextThatIsNotADay(text: String) {
		#expect(CalendarDate(text) == nil)
	}

	@Test func countsDaysAcrossMonthsAndYears() {
		#expect(day("2028-03-01").days(since: day("2028-02-28")) == 2)
		#expect(day("2026-12-31").adding(days: 1) == day("2027-01-01"))
		#expect(day("2026-12-31") < day("2027-01-01"))
	}

	@Test func dependsOnWhereTheUserIs() {
		let date = Date(timeIntervalSince1970: 1_798_675_200)  // 2026-12-31 00:00 UTC

		#expect(CalendarDate(date, in: TimeZone(identifier: "Asia/Tokyo")!) == day("2026-12-31"))
		#expect(
			CalendarDate(date, in: TimeZone(identifier: "America/New_York")!) == day("2026-12-30"))
	}

	@Test(arguments: [
		("2026-12-30", "Today"), ("2026-12-31", "Tomorrow"), ("2026-12-29", "Yesterday"),
		("2026-12-28", "2d ago"), ("2026-12-23", "7d ago"), ("2026-12-22", "Dec 22"),
		("2027-01-06", "in 7d"), ("2027-01-07", "Jan 7"), ("2027-12-01", "Dec 1, 2027"),
	])
	func readsRelativeToToday(date: String, text: String) {
		#expect(day(date).relativeText(today: day("2026-12-30")) == text)
	}

	@Test func dueStatusSaysWhenACardIsDue() {
		let today = day("2026-12-30")
		func status(_ date: String?, isRetired: Bool = false) -> DueStatus? {
			DueStatus(dueDate: date.map(day), isRetired: isRetired, today: today)
		}

		#expect(status("2027-01-02")?.text == "In 3d")
		#expect(status("2027-01-02")?.tone == .normal)
		#expect(status("2026-12-30")?.tone == .today)
		#expect(status("2026-12-29")?.tone == .late)
		#expect(status("2026-12-29", isRetired: true)?.text == "Retired")
		#expect(status(nil) == nil)
	}
}
