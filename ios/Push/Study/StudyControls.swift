import UIKit

/// The bottom of the study screen: the card's details, Show answer, and the
/// guess with its ratings.
final class StudyControls: UIStackView {
	var onGuess: ((String) -> Void)?
	var onToggleAnswer: (() -> Void)?
	var onRate: ((Rating) -> Void)?

	private let chips: CardChips
	private let toggle = UIButton()
	private let details = UIStackView(.horizontal, spacing: 8, alignment: .center)
	private let guess = GrowingTextView(placeholder: "Add guess…", font: .text(.body))
	private let ratings = RatingTray()
	private let offline = UIView()

	init(session: Session, screen: UIViewController) {
		chips = CardChips(session: session, screen: screen)
		super.init(frame: .zero)
		axis = .vertical
		spacing = 8

		toggle.accessibilityIdentifier = "toggleAnswer"
		toggle.addAction(
			UIAction { [weak self] _ in self?.onToggleAnswer?() }, for: .primaryActionTriggered)
		toggle.setContentCompressionResistancePriority(.required, for: .horizontal)
		let width = toggle.widthAnchor.constraint(equalToConstant: 132)
		width.priority = .defaultLow
		width.isActive = true
		toggle.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true

		for view in [chips, UIView(), toggle] { details.addArrangedSubview(view) }
		details.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true

		let offlineLabel = UILabel("You’re offline. Reps can’t be saved.", font: .text(.callout))
		let offlineIcon = UIImageView(image: Icon.offline.image)
		offlineIcon.tintColor = .textSecondary
		offlineIcon.setContentHuggingPriority(.required, for: .horizontal)
		offlineIcon.setContentCompressionResistancePriority(.required, for: .horizontal)
		offline.backgroundColor = UIColor(
			light: .white, dark: UIColor(red: 0.165, green: 0.165, blue: 0.176, alpha: 1))
		offline.layer.cornerRadius = 26
		offline.layer.cornerCurve = .continuous
		offline.addFilling(
			UIStackView(
				.horizontal, spacing: 10, alignment: .center, [offlineIcon, offlineLabel]),
			insets: .init(top: 15, leading: 20, bottom: 15, trailing: 20))

		addArrangedSubview(offline)
		addArrangedSubview(details)
		addArrangedSubview(makeComposer())

		guess.accessibilityIdentifier = "guess"
		guess.accessibilityLabel = "Guess"
		guess.placeholderColor = .textSecondary
		guess.onChange = { [weak self] in self?.onGuess?($0) }
		ratings.onPick = { [weak self] in self?.onRate?($0) }

		registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _) in
			self.updateAxis()
		}
		updateAxis()
	}

	@available(*, unavailable)
	required init(coder: NSCoder) { fatalError() }

	/// Text size that leaves no room beside the details goes below them.
	private func updateAxis() {
		let isLarge = traitCollection.preferredContentSizeCategory >= .extraExtraExtraLarge
		details.axis = isLarge ? .vertical : .horizontal
		details.alignment = isLarge ? .leading : .center
	}

	private func makeComposer() -> UIView {
		let composer = UIView()
		composer.backgroundColor = UIColor(
			light: UIColor(red: 0.922, green: 0.922, blue: 0.933, alpha: 0.95),
			dark: UIColor(red: 0.161, green: 0.161, blue: 0.173, alpha: 0.95))
		composer.layer.cornerRadius = 36
		composer.layer.cornerCurve = .continuous
		composer.layer.shadowOpacity = 0.08
		composer.layer.shadowRadius = 14
		composer.layer.shadowOffset = CGSize(width: 0, height: 8)

		guess.textContainerInset = UIEdgeInsets(top: 9, left: 12, bottom: 9, right: 12)
		guess.heightAnchor.constraint(greaterThanOrEqualToConstant: 40).isActive = true
		// A long guess scrolls instead of pushing the card off the screen.
		guess.maximumHeight = 160
		composer.addFilling(
			UIStackView(.vertical, spacing: 8, [guess, ratings]),
			insets: .init(top: 8, leading: 8, bottom: 8, trailing: 8))
		return composer
	}

	func show(
		_ card: Card, guess text: String, hasAnswer: Bool, isAnswerShown: Bool, isOnline: Bool
	) {
		chips.show(card)
		if guess.text != text { guess.show(text) }

		toggle.isHidden = !hasAnswer
		var configuration = isAnswerShown ? UIButton.Configuration.glass() : .prominentGlass()
		configuration.cornerStyle = .capsule
		configuration.contentInsets = .init(top: 10, leading: 10, bottom: 10, trailing: 10)
		configuration.baseBackgroundColor = isAnswerShown ? nil : .brand
		configuration.attributedTitle = AttributedString(
			isAnswerShown ? "Hide answer" : "Show answer",
			attributes: AttributeContainer([
				.font: UIFont.text(.body, isAnswerShown ? .regular : .medium),
				.foregroundColor: isAnswerShown ? UIColor.textPrimary : .white,
			]))
		configuration.titleLineBreakMode = .byTruncatingTail
		toggle.configuration = configuration

		ratings.isEnabled = isAnswerShown && isOnline
		offline.isHidden = isOnline
	}
}
