import UIKit

extension UIBarButtonItem {
	/// The profile button on every tab, with the account's menu.
	static func profile(session: Session, screen: UIViewController) -> UIBarButtonItem {
		// Deferred, so that it says who is signed in now.
		let menu = UIDeferredMenuElement.uncached { [weak screen] done in
			guard let screen else { return done([]) }
			done(ProfileMenu(session: session, screen: screen).elements)
		}
		let item = UIBarButtonItem(image: Icon.profile.image, menu: UIMenu(children: [menu]))
		item.accessibilityLabel = "Profile"
		return item
	}
}

@MainActor
private struct ProfileMenu {
	let session: Session
	let screen: UIViewController

	var elements: [UIMenuElement] {
		[
			UIMenu(
				title: session.account.emailAddress ?? "", options: .displayInline,
				children: [
					UIAction(title: "Daily reminder", image: Icon.reminder.image) { _ in
						ReminderViewController.present(from: screen)
					},
					UIAction(title: "Sign out", image: Icon.signOut.image) { _ in signOut() },
					UIAction(
						title: "Delete account…", image: Icon.delete.image,
						attributes: .destructive
					) { _ in deleteAccount() },
				])
		]
	}

	private func signOut() {
		Task {
			do {
				try await session.account.signOut()
				await Reminder.shared.turnOff()
			} catch {
				session.messages.show(Message("Couldn’t sign out. Try again."))
			}
		}
	}

	private func deleteAccount() {
		screen.confirm(
			"Delete your account?",
			"Your account and all your collections, cards and reps will be permanently deleted."
		) {
			guard session.connection.isOnline else {
				session.messages.show(.offline("Your account can’t be deleted."))
				return
			}
			// Nothing else can be done until this finishes.
			let progress = UIAlertController(
				title: "Deleting your account…", message: nil, preferredStyle: .alert)
			screen.present(progress, animated: true)
			defer { progress.dismiss(animated: true) }
			do {
				try await session.account.delete()
				await Reminder.shared.turnOff()
			} catch {
				session.messages.show(Message("Couldn’t delete your account. Try again."))
			}
		}
	}
}
