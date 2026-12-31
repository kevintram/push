import Foundation
import Observation
import UserNotifications

/// A notification at the same time every day. Kept on this phone.
@MainActor
@Observable
final class Reminder {
	static let shared = Reminder()
	static let identifier = "daily-reminder"

	private(set) var isOn: Bool
	/// Minutes after midnight.
	private(set) var time: Int
	/// Whether the user turned the app's notifications off in Settings.
	private(set) var isBlocked = false

	@ObservationIgnored private let defaults: UserDefaults

	init(defaults: UserDefaults = .standard) {
		self.defaults = defaults
		isOn = defaults.bool(forKey: "reminderIsOn")
		time = defaults.object(forKey: "reminderTime") as? Int ?? 19 * 60
	}

	func checkPermission() async {
		let status = await UNUserNotificationCenter.current().notificationSettings()
			.authorizationStatus
		isBlocked = status == .denied
	}

	/// Asks for permission the first time. Stays off without it.
	func turnOn() async {
		let isAllowed =
			(try? await UNUserNotificationCenter.current()
				.requestAuthorization(options: [.alert, .sound])) ?? false
		await checkPermission()
		guard isAllowed else { return }
		isOn = true
		await save()
	}

	func turnOff() async {
		isOn = false
		await save()
	}

	func setTime(_ time: Int) async {
		self.time = time
		await save()
	}

	private func save() async {
		defaults.set(isOn, forKey: "reminderIsOn")
		defaults.set(time, forKey: "reminderTime")

		let center = UNUserNotificationCenter.current()
		center.removePendingNotificationRequests(withIdentifiers: [Self.identifier])
		guard isOn else { return }
		let content = UNMutableNotificationContent()
		content.title = "Time to review your cards"
		content.sound = .default
		let trigger = UNCalendarNotificationTrigger(
			dateMatching: DateComponents(hour: time / 60, minute: time % 60), repeats: true)
		try? await center.add(
			UNNotificationRequest(identifier: Self.identifier, content: content, trigger: trigger))
	}
}
