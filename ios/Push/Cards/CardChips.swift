import UIKit

/// The buttons for when a card is due, how strong it is and its reps. Each
/// opens a popover.
final class CardChips: UIStackView {
	static let largestText = UIContentSizeCategory.accessibilityMedium
	private let session: Session
	private weak var screen: UIViewController?
	private var card: Card?

	private let due = ChipButton()
	private let strength = ChipButton()
	private let reps = ChipButton()

	init(session: Session, screen: UIViewController) {
		self.session = session
		self.screen = screen
		super.init(frame: .zero)
		spacing = 6
		// Larger than this, they don't fit in a row. Their popovers say the same.
		maximumContentSizeCategory = Self.largestText
		for chip in [due, strength, reps] { addArrangedSubview(chip) }
		due.addAction(
			UIAction { [weak self] _ in self?.explainDue() }, for: .primaryActionTriggered)
		strength.addAction(
			UIAction { [weak self] _ in self?.explainStrength() }, for: .primaryActionTriggered)
		reps.addAction(UIAction { [weak self] _ in self?.showReps() }, for: .primaryActionTriggered)
		due.accessibilityIdentifier = "due"
		strength.accessibilityIdentifier = "strength"
		reps.accessibilityIdentifier = "reps"
	}

	@available(*, unavailable)
	required init(coder: NSCoder) { fatalError() }

	func show(_ card: Card) {
		self.card = card
		let status = DueStatus(
			dueDate: card.dueDate, isRetired: card.isRetired, today: session.today)
		due.isHidden = status == nil
		if let status { due.show(nil, status.text, color: status.tone.color) }
		due.accessibilityLabel = card.isRetired ? "Retired" : dueTitle

		strength.isHidden = card.strength == nil
		if let value = card.strength {
			strength.show(
				.strengthBars(level: value.level, empty: .emptyBarOnChip, upTo: Self.largestText),
				value.text)
			strength.accessibilityLabel = "Strength, \(value.text)"
		}

		if card.repCount == 0 {
			reps.show(Icon.new.image, "New")
		} else {
			reps.show(.repMark, "\(card.repCount)")
		}
		reps.accessibilityLabel =
			card.repCount == 0 ? "New, no reps" : pluralize(card.repCount, "rep")
	}

	/// How much room they need to be read in full.
	var naturalWidth: CGFloat {
		let widths = [due, strength, reps].filter { !$0.isHidden }.map(\.intrinsicContentSize.width)
		return widths.reduce(0, +) + spacing * CGFloat(widths.count - 1)
	}

	private var dueTitle: String {
		guard let date = card?.dueDate else { return "" }
		let text = date.relativeText(today: session.today)
		return "Due "
			+ (["Today", "Tomorrow", "Yesterday"].contains(text) ? text.lowercased() : text)
	}

	private func explainDue() {
		guard let card else { return }
		if card.isRetired {
			present(NotePopover("Retired", "This card won’t come up for review."), from: due)
		} else if let date = card.dueDate {
			present(NotePopover(dueTitle, date.fullText), from: due)
		}
	}

	private func explainStrength() {
		guard let value = card?.strength else { return }
		present(NotePopover("Strength", value.explanation), from: strength)
	}

	private func showReps() {
		guard let card, let screen else { return }
		present(RepsPopover(card: card.id, session: session, opener: screen), from: reps)
	}

	private func present(_ popover: UIViewController, from chip: UIView) {
		popover.modalPresentationStyle = .popover
		popover.popoverPresentationController?.sourceView = chip
		popover.popoverPresentationController?.permittedArrowDirections = [.up, .down]
		popover.popoverPresentationController?.delegate = PopoverOnPhone.shared
		screen?.present(popover, animated: true)
	}
}

/// Keeps popovers as popovers, which phones otherwise turn into sheets.
private final class PopoverOnPhone: NSObject, UIPopoverPresentationControllerDelegate {
	static let shared = PopoverOnPhone()

	func adaptivePresentationStyle(
		for controller: UIPresentationController, traitCollection: UITraitCollection
	) -> UIModalPresentationStyle { .none }
}

/// A small rounded button in a card's details.
final class ChipButton: UIButton {
	init() {
		super.init(frame: .zero)
		var chip = UIButton.Configuration.filled()
		chip.cornerStyle = .capsule
		chip.imagePadding = 6
		chip.contentInsets = NSDirectionalEdgeInsets(top: 7, leading: 11, bottom: 7, trailing: 11)
		chip.background.backgroundColor = .chip
		chip.titleLineBreakMode = .byTruncatingTail
		configuration = chip
		configurationUpdateHandler = { button in
			button.configuration?.background.backgroundColor =
				button.isHighlighted ? .chipPressed : .chip
		}
		setContentCompressionResistancePriority(.required, for: .horizontal)
		heightAnchor.constraint(greaterThanOrEqualToConstant: 36).isActive = true
		widthAnchor.constraint(greaterThanOrEqualToConstant: 36).isActive = true
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ image: UIImage?, _ title: String? = nil, color: UIColor = .textPrimary) {
		configuration?.image = image
		configuration?.preferredSymbolConfigurationForImage = .init(textStyle: .subheadline)
		configuration?.attributedTitle = title.map {
			AttributedString(
				$0,
				attributes: AttributeContainer([
					.font: UIFont.text(.callout), .foregroundColor: color,
				]))
		}
		configuration?.baseForegroundColor = title == nil ? color : .textSecondary
	}

	// 36 points is a small target, so the space around it counts too.
	override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
		bounds.insetBy(dx: -3, dy: -4).contains(point)
	}
}

/// A title and a sentence.
private final class NotePopover: UIViewController {
	private let heading: String
	private let detail: String

	init(_ heading: String, _ detail: String) {
		self.heading = heading
		self.detail = detail
		super.init(nibName: nil, bundle: nil)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		let lines = UIStackView(
			.vertical, spacing: 2,
			[
				UILabel(heading, font: .text(.body, .semibold)),
				UILabel(detail, font: .text(.subheadline), color: .textSecondary),
			])
		let insets = NSDirectionalEdgeInsets(top: 16, leading: 20, bottom: 16, trailing: 20)
		view.addSubview(lines)
		lines.translatesAutoresizingMaskIntoConstraints = false
		NSLayoutConstraint.activate([
			lines.centerYAnchor.constraint(equalTo: view.safeAreaLayoutGuide.centerYAnchor),
			lines.leadingAnchor.constraint(
				equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: insets.leading),
			lines.trailingAnchor.constraint(
				equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -insets.trailing),
		])
		let natural = lines.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
		let width = min(max(natural.width, 160), 290)
		let size = lines.systemLayoutSizeFitting(
			CGSize(width: width, height: 0), withHorizontalFittingPriority: .required,
			verticalFittingPriority: .fittingSizeLevel)
		preferredContentSize = CGSize(width: width + 40, height: size.height + 32)
	}
}
