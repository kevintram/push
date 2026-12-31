import UIKit

@MainActor
extension UIContentUnavailableConfiguration {
	/// What to show in place of `noun`, such as "collections", until it loads.
	/// Nil once there is something to show.
	static func waiting<Value>(
		for query: LiveQuery<Value>, _ noun: String, connection: Connection
	) -> UIContentUnavailableConfiguration? {
		if query.value != nil { return nil }
		if !connection.isOnline {
			return .offline("Your \(noun) will load when you’re back online.")
		}
		if case .failed = query.state {
			return .note("Could not load \(noun).", button: "Try again") { query.retry() }
		}
		return .loading()
	}

	static func offline(_ detail: String) -> UIContentUnavailableConfiguration {
		var content = empty()
		content.text = "You’re offline"
		content.textProperties.font = .text(.body, .semibold)
		content.textProperties.color = .textPrimary
		content.secondaryText = detail
		content.secondaryTextProperties.font = .text(.body)
		content.secondaryTextProperties.color = .textSecondary
		return content
	}

	/// One line of text, with a button under it if there is something to do.
	static func note(
		_ text: String, button title: String? = nil, action: (() -> Void)? = nil
	) -> UIContentUnavailableConfiguration {
		var content = empty()
		content.text = text
		content.textProperties.font = .text(.body)
		content.textProperties.color = .textSecondary
		if let title, let action {
			var button = UIButton.Configuration.filled()
			button.title = title
			button.cornerStyle = .capsule
			button.baseBackgroundColor = .chip
			button.baseForegroundColor = .textPrimary
			button.contentInsets = NSDirectionalEdgeInsets(
				top: 11, leading: 20, bottom: 11, trailing: 20)
			content.button = button
			content.buttonProperties.primaryAction = UIAction { _ in action() }
		}
		return content
	}
}
