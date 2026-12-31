import UIKit

/// The four ratings, side by side.
final class RatingTray: UIView {
	private static let largestText = UIContentSizeCategory.accessibilityLarge
	var onPick: ((Rating) -> Void)?

	private var buttons: [Rating: UIButton] = [:]

	var selected: Rating? {
		didSet { for button in buttons.values { button.setNeedsUpdateConfiguration() } }
	}

	var isEnabled = true {
		didSet { for button in buttons.values { button.isEnabled = isEnabled } }
	}

	override init(frame: CGRect) {
		super.init(frame: frame)
		backgroundColor = UIColor(
			light: .white.withAlphaComponent(0.9),
			dark: UIColor(red: 0.282, green: 0.282, blue: 0.294, alpha: 0.9))
		layer.cornerRadius = 28
		layer.cornerCurve = .continuous
		// Four labels have to share the width of the screen.
		maximumContentSizeCategory = Self.largestText

		let row = UIStackView(.horizontal)
		row.distribution = .fillEqually
		for rating in Rating.allCases {
			let button = makeButton(rating)
			buttons[rating] = button
			row.addArrangedSubview(button)
		}
		addFilling(row, insets: .init(top: 4, leading: 4, bottom: 4, trailing: 4))
		heightAnchor.constraint(greaterThanOrEqualToConstant: 56).isActive = true
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	private func makeButton(_ rating: Rating) -> UIButton {
		var configuration = UIButton.Configuration.plain()
		configuration.image = .rating(rating, upTo: Self.largestText)
		configuration.imagePadding = 5
		configuration.cornerStyle = .capsule
		configuration.contentInsets = NSDirectionalEdgeInsets(
			top: 4, leading: 2, bottom: 4, trailing: 2)
		configuration.titleLineBreakMode = .byTruncatingTail
		let button = UIButton(configuration: configuration)
		button.addTarget(self, action: #selector(pick), for: .primaryActionTriggered)
		button.configurationUpdateHandler = { [weak self] button in
			let isSelected = self?.selected == rating
			let isLarge =
				button.traitCollection.preferredContentSizeCategory >= .extraExtraExtraLarge
			button.configuration?.imagePlacement = isLarge ? .top : .leading
			button.configuration?.attributedTitle = AttributedString(
				rating.title,
				attributes: AttributeContainer([
					.font: UIFont.text(.subheadline, isSelected ? .semibold : .regular),
					.foregroundColor: UIColor.textPrimary,
				]))
			button.configuration?.background.backgroundColor =
				isSelected || button.isHighlighted ? .selection : .clear
			button.alpha = button.isEnabled ? 1 : 0.4
			button.accessibilityTraits = isSelected ? [.button, .selected] : .button
		}
		button.accessibilityIdentifier = rating.rawValue
		return button
	}

	@objc private func pick(_ button: UIButton, _ event: UIEvent?) {
		// The first tap may have moved on to another card, which the second one
		// of a double tap isn't meant for.
		if let taps = event?.allTouches?.map(\.tapCount).max(), taps > 1 { return }
		guard let rating = buttons.first(where: { $0.value === button })?.key else { return }
		onPick?(rating)
	}
}
