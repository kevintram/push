import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
	func application(
		_ application: UIApplication,
		didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?
	) -> Bool {
		UNUserNotificationCenter.current().delegate = self
		return true
	}
}

extension AppDelegate: @preconcurrency UNUserNotificationCenterDelegate {
	/// The user tapped the daily reminder.
	func userNotificationCenter(
		_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
	) async {
		for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
			(scene.keyWindow?.rootViewController as? RootViewController)?.showStudy()
		}
	}
}
