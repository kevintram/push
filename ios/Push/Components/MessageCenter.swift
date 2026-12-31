import UIKit

/// A short message over the bottom of the screen, about something that just
/// happened.
@MainActor
struct Message {
	struct Button {
		let title: String
		let action: () -> Void
	}

	/// Shown beside the message.
	var icon: UIImage?
	/// `**bold**` marks what the message is about.
	var text: AttributedString
	/// A second line under the text.
	var detail: UIView?
	/// What VoiceOver reads for `detail`.
	var detailLabel: String?
	var button: Button?
	/// Something to wait for before the message starts to run out.
	var wait: (() async -> Void)?

	init(_ text: AttributedString, button: Button? = nil) {
		self.text = text
		self.button = button
	}

	init(_ text: String, button: Button? = nil) {
		self.init(AttributedString(text), button: button)
	}

	static let couldNotSave = Message("Couldn’t save. Try again.")

	static func offline(_ detail: String) -> Message {
		var message = Message("You’re offline. \(detail)")
		message.icon = Icon.offline.image
		return message
	}
}

extension AttributedString {
	/// A name in bold, cut short if it is long.
	static func name(_ name: String) -> AttributedString {
		var text = AttributedString(name.shortened)
		text.inlinePresentationIntent = .stronglyEmphasized
		return text
	}
}

/// A screen that puts something else at the bottom, for messages to sit above.
@MainActor
protocol MessageAnchoring: UIViewController {
	/// Nil when the screen has nothing there right now.
	var messageAnchor: UIView? { get }
}

/// Shows one message at a time, for eight seconds unless it has to wait.
@MainActor
final class MessageCenter {
	/// Where messages show when nothing is open on top.
	weak var tabs: UITabBarController?

	private var messageView: MessageView?
	private var position: [NSLayoutConstraint] = []
	private var countdown: Task<Void, Never>?

	func show(_ message: Message) {
		remove(messageView)
		countdown?.cancel()

		let view = MessageView(message) { [weak self] in self?.dismiss() }
		messageView = view
		place(view)
		guard view.superview != nil else { return }
		view.superview?.layoutIfNeeded()
		view.alpha = 0
		if !UIAccessibility.isReduceMotionEnabled {
			view.transform = CGAffineTransform(translationX: 0, y: 16)
		}
		UIView.animate(springDuration: 0.35) {
			view.alpha = 1
			view.transform = .identity
		}
		UIAccessibility.post(notification: .announcement, argument: view.spokenText)

		countdown = Task { [weak self] in
			await message.wait?()
			// VoiceOver users need longer to reach the button.
			let seconds = UIAccessibility.isVoiceOverRunning && message.button != nil ? 30 : 8
			try? await Task.sleep(for: .seconds(seconds))
			if !Task.isCancelled { self?.dismiss() }
		}
	}

	func dismiss() {
		countdown?.cancel()
		let view = messageView
		messageView = nil
		UIView.animate(springDuration: 0.25) {
			view?.alpha = 0
		} completion: { [weak self] _ in
			self?.remove(view)
		}
	}

	/// Moves the message when the screen under it changes.
	func screenChanged(animated: Bool = false) {
		guard let messageView else { return }
		place(messageView)
		if animated {
			UIView.animate(springDuration: 0.35) { messageView.superview?.layoutIfNeeded() }
		}
	}

	private func remove(_ view: UIView?) { view?.removeFromSuperview() }

	private func place(_ view: MessageView) {
		guard let tabs else { return }
		var host: UIViewController = tabs
		while let next = host.presentedViewController, !next.isBeingDismissed,
			!(next is UIAlertController), next.modalPresentationStyle != .popover
		{
			host = next
		}

		if view.superview !== host.view {
			view.removeFromSuperview()
			host.view.addSubview(view)
			view.translatesAutoresizingMaskIntoConstraints = false
			NSLayoutConstraint.activate([
				view.leadingAnchor.constraint(equalTo: host.view.leadingAnchor, constant: 12),
				view.trailingAnchor.constraint(equalTo: host.view.trailingAnchor, constant: -12),
				view.bottomAnchor.constraint(
					lessThanOrEqualTo: host.view.keyboardLayoutGuide.topAnchor, constant: -8),
				view.topAnchor.constraint(
					greaterThanOrEqualTo: host.view.safeAreaLayoutGuide.topAnchor, constant: 52),
			])
		}

		NSLayoutConstraint.deactivate(position)
		position = []
		guard host === tabs else {
			position = [
				view.bottomAnchor.constraint(
					equalTo: host.view.safeAreaLayoutGuide.bottomAnchor, constant: -8)
			]
			position[0].priority = .defaultHigh
			position[0].isActive = true
			return
		}
		let screen = (tabs.selectedViewController as? UINavigationController)?.topViewController
		let anchor = (screen as? any MessageAnchoring)?.messageAnchor
		let bottom =
			if let anchor, anchor.window != nil {
				view.bottomAnchor.constraint(equalTo: anchor.topAnchor, constant: -8)
			} else if screen?.hidesBottomBarWhenPushed == true {
				view.bottomAnchor.constraint(
					equalTo: tabs.view.safeAreaLayoutGuide.bottomAnchor, constant: -8)
			} else {
				view.bottomAnchor.constraint(equalTo: tabs.tabBar.topAnchor, constant: -8)
			}
		bottom.priority = .defaultHigh
		bottom.isActive = true
		position = [bottom]
	}
}

final class MessageView: UIView {
	static let largestText = UIContentSizeCategory.accessibilityMedium
	private let message: Message

	var spokenText: String {
		[String(message.text.characters), message.detailLabel].compactMap(\.self)
			.joined(separator: ". ")
	}

	init(_ message: Message, dismiss: @escaping () -> Void) {
		self.message = message
		super.init(frame: .zero)
		// Larger than this, it would cover the screen it is about.
		maximumContentSizeCategory = Self.largestText

		let background = UIView()
		background.backgroundColor = UIColor(
			light: .white.withAlphaComponent(0.97),
			dark: UIColor(red: 0.165, green: 0.165, blue: 0.176, alpha: 0.97))
		background.layer.cornerRadius = 26
		background.layer.cornerCurve = .continuous
		background.layer.borderWidth = 0.5
		background.layer.borderColor = UIColor.gray.withAlphaComponent(0.2).cgColor
		layer.shadowOpacity = 0.16
		layer.shadowRadius = 16
		layer.shadowOffset = CGSize(width: 0, height: 10)

		let hasDetail = message.detail != nil
		let isLarge = UIApplication.shared.preferredContentSizeCategory.isAccessibilityCategory
		let label = UILabel(
			font: .text(hasDetail ? .subheadline : .callout), lines: hasDetail && !isLarge ? 1 : 3)
		label.attributedText = Self.style(message.text, hasDetail ? .subheadline : .callout)

		let lines = UIStackView(arrangedSubviews: [label])
		lines.axis = .vertical
		lines.spacing = 3
		if let detail = message.detail { lines.addArrangedSubview(detail) }
		lines.isAccessibilityElement = true
		lines.accessibilityLabel = spokenText

		let row = UIStackView()
		row.alignment = .center
		row.spacing = hasDetail ? 8 : 10
		row.isLayoutMarginsRelativeArrangement = true
		row.directionalLayoutMargins = NSDirectionalEdgeInsets(
			top: 13, leading: hasDetail ? 16 : 20, bottom: 13, trailing: 20)
		if let icon = message.icon {
			let iconView = UIImageView(image: icon)
			iconView.tintColor = .textSecondary
			iconView.setContentHuggingPriority(.required, for: .horizontal)
			iconView.setContentCompressionResistancePriority(.required, for: .horizontal)
			if hasDetail { row.alignment = .firstBaseline }
			row.addArrangedSubview(iconView)
		}
		row.addArrangedSubview(lines)

		if let button = message.button {
			var configuration = UIButton.Configuration.plain()
			configuration.attributedTitle = AttributedString(
				button.title, attributes: AttributeContainer([.font: UIFont.text(.body, .medium)]))
			configuration.baseForegroundColor = .brandText
			configuration.contentInsets = NSDirectionalEdgeInsets(
				top: 11, leading: 12, bottom: 11, trailing: 12)
			let view = UIButton(
				configuration: configuration,
				primaryAction: UIAction { _ in
					dismiss()
					button.action()
				})
			view.setContentCompressionResistancePriority(.required, for: .horizontal)
			view.setContentHuggingPriority(.required, for: .horizontal)
			let content = UIStackView(arrangedSubviews: [row, view])
			content.alignment = isLarge ? .leading : .center
			content.axis = isLarge ? .vertical : .horizontal
			row.directionalLayoutMargins.trailing = 0
			content.isLayoutMarginsRelativeArrangement = true
			content.directionalLayoutMargins.trailing = 8
			content.directionalLayoutMargins.leading = 0
			content.directionalLayoutMargins.top = 0
			content.directionalLayoutMargins.bottom = 0
			background.addFilling(content)
		} else {
			background.addFilling(row)
		}
		addFilling(background)
		heightAnchor.constraint(greaterThanOrEqualToConstant: 52).isActive = true
		accessibilityIdentifier = "message"
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	private static func style(_ text: AttributedString, _ style: UIFont.TextStyle)
		-> NSAttributedString
	{
		var text = text
		for run in text.runs {
			let isBold = run.inlinePresentationIntent == .stronglyEmphasized
			text[run.range].font = .text(
				style, isBold ? .semibold : .regular, upTo: largestText)
			text[run.range].foregroundColor = .textPrimary
		}
		return NSAttributedString(text)
	}
}

extension String {
	/// One line, cut short to fit in a title.
	var shortened: String {
		let line = split(whereSeparator: \.isWhitespace).joined(separator: " ")
		return line.count > 32 ? line.prefix(32) + "…" : line
	}
}
