import UIKit

extension UISwipeActionsConfiguration {
	/// Offers to delete a row. `delete` should ask first.
	static func delete(_ delete: @escaping () -> Void) -> UISwipeActionsConfiguration {
		.withoutFullSwipe([.delete(delete)])
	}

	/// Swiping too far does nothing, so that nobody deletes by accident.
	static func withoutFullSwipe(_ actions: [UIContextualAction]) -> UISwipeActionsConfiguration {
		let swipe = UISwipeActionsConfiguration(actions: actions)
		swipe.performsFirstActionWithFullSwipe = false
		return swipe
	}
}

extension UIContextualAction {
	static func delete(_ delete: @escaping () -> Void) -> UIContextualAction {
		// Not `.destructive`, which takes the row away before the user confirms.
		UIContextualAction("Delete", .delete, .fill(for: .miss), action: delete)
	}

	convenience init(
		_ title: String, _ icon: Icon, _ color: UIColor, action: @escaping () -> Void
	) {
		self.init(style: .normal, title: title) { _, _, done in
			done(true)
			action()
		}
		image = icon.image
		backgroundColor = color
	}
}
