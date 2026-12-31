import UIKit

/// A card on its collection's page. Selecting it lets its text be edited in
/// place and turns its details into buttons.
final class CardCell: ListCell {
	struct Handlers {
		/// The text that was tapped, and where in it.
		var onTap: (GrowingTextView, CGPoint) -> Void
		var onBeginEditing: () -> Void
		var onEdit: (CardText) -> Void
		/// Whether Return in the question goes on to the answer.
		var returnGoesToAnswer: () -> Bool
	}

	let question = GrowingTextView(placeholder: "Question", font: .text(.body))
	let answer = GrowingTextView(placeholder: "Answer", font: .text(.body))
	private let details = CardDetailsRow()
	private var buttons: CardButtons?
	private let lines = UIStackView(.vertical, spacing: 6)
	private let highlight = UIView()
	private var handlers: Handlers?
	private lazy var tap = UITapGestureRecognizer(target: self, action: #selector(tapped))

	override init(frame: CGRect) {
		super.init(frame: frame)
		for text in [question, answer] {
			text.onChange = { [weak self] _ in
				guard let self else { return }
				handlers?.onEdit(CardText(prompt: question.text, answer: answer.text))
			}
			text.onBeginEditing = { [weak self] in self?.handlers?.onBeginEditing() }
			lines.addArrangedSubview(text)
		}
		question.onReturn = { [weak self] in
			guard let self, handlers?.returnGoesToAnswer() == true else { return true }
			answer.becomeFirstResponder()
			return false
		}
		question.accessibilityIdentifier = "question"
		answer.accessibilityIdentifier = "answer"
		lines.addArrangedSubview(details)
		contentView.addSubview(lines)
		lines.translatesAutoresizingMaskIntoConstraints = false
		// Gives way while the row changes height, so that the text stays put.
		let bottom = lines.bottomAnchor.constraint(
			equalTo: contentView.bottomAnchor, constant: -14)
		bottom.priority = .init(999)
		NSLayoutConstraint.activate([
			lines.topAnchor.constraint(equalTo: contentView.topAnchor, constant: 14),
			lines.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 20),
			lines.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -20),
			bottom,
		])
		separatorLayoutGuide.leadingAnchor.constraint(equalTo: lines.leadingAnchor).isActive = true
		contentView.addGestureRecognizer(tap)

		highlight.isHidden = true
		highlight.backgroundColor = .selection
		highlight.layer.cornerRadius = 16
		highlight.layer.cornerCurve = .continuous
		insertSubview(highlight, belowSubview: contentView)
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		highlight.frame = bounds.insetBy(dx: 8, dy: 0)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	/// `buttons` is given when the card is selected.
	func show(
		_ card: Card, text: CardText, today: CalendarDate, buttons: CardButtons?,
		isChoosing: Bool, handlers: Handlers
	) {
		UIView.performWithoutAnimation {
			update(card, text: text, today: today, buttons: buttons)
			contentView.layoutIfNeeded()
		}
		self.handlers = handlers
		let isSelected = buttons != nil
		tap.isEnabled = !isSelected && !isChoosing
		isAccessibilityElement = !isSelected
		accessibilityLabel = [
			text.prompt.nonBlank ?? "Untitled", text.answer.nonBlank,
			card.spokenDetails(today: today),
		].compactMap(\.self).joined(separator: ", ")
		accessibilityHint = isChoosing ? nil : "Double-tap to edit"
	}

	private func update(
		_ card: Card, text: CardText, today: CalendarDate, buttons: CardButtons?
	) {
		let isSelected = buttons != nil
		// Leaves text alone while the user is typing in it.
		if !question.isFirstResponder { question.show(text.prompt) }
		if !answer.isFirstResponder { answer.show(text.answer) }
		question.placeholderText = isSelected ? "Question" : "Untitled"
		answer.isHidden = !isSelected && text.answer.isEmpty
		question.textColor = card.isRetired && !isSelected ? .textMuted : .textPrimary
		answer.textColor = card.isRetired && !isSelected ? .textMuted : .textSecondary
		for view in [question, answer] {
			view.isUserInteractionEnabled = isSelected
			view.isEditable = isSelected
			view.isSelectable = isSelected
		}

		details.show(card, today: today)
		details.isHidden = isSelected
		if self.buttons !== buttons {
			if self.buttons?.superview === lines { self.buttons?.removeFromSuperview() }
			self.buttons = buttons
		}
		if let buttons, buttons.superview !== lines { lines.addArrangedSubview(buttons) }
	}

	/// Rows that are chosen next to each other look like one block.
	func setNeighborsChosen(above: Bool, below: Bool) {
		var corners: CACornerMask = []
		if !above { corners.formUnion([.layerMinXMinYCorner, .layerMaxXMinYCorner]) }
		if !below { corners.formUnion([.layerMinXMaxYCorner, .layerMaxXMaxYCorner]) }
		highlight.layer.maskedCorners = corners
	}

	override func updateConfiguration(using state: UICellConfigurationState) {
		super.updateConfiguration(using: state)
		backgroundConfiguration = .clear()
		highlight.isHidden = !(state.isEditing && state.isSelected)
	}

	@objc private func tapped() {
		let isAnswer = !answer.isHidden && tap.location(in: contentView).y > answer.frame.minY + 14
		let text = isAnswer ? answer : question
		handlers?.onTap(text, tap.location(in: text))
	}

	override func accessibilityActivate() -> Bool {
		guard tap.isEnabled else { return super.accessibilityActivate() }
		handlers?.onTap(question, CGPoint(x: question.bounds.maxX, y: question.bounds.maxY))
		return true
	}
}

/// The buttons under a selected card: its details, flag, and other actions.
final class CardButtons: UIStackView {
	private let chips: CardChips
	private let flag = ChipButton()
	private let more = ChipButton()
	private lazy var others = UIStackView(.horizontal, spacing: 8, [flag, more])
	private let actions: CardActions
	private weak var screen: UIViewController?
	private var card: Card?

	init(session: Session, screen: UIViewController, actions: CardActions) {
		chips = CardChips(session: session, screen: screen)
		self.actions = actions
		self.screen = screen
		super.init(frame: .zero)
		spacing = 8
		isLayoutMarginsRelativeArrangement = true
		directionalLayoutMargins = .init(top: 6, leading: 0, bottom: 0, trailing: 0)
		chips.spacing = 8

		flag.accessibilityIdentifier = "flag"
		flag.addAction(
			UIAction { [weak self] _ in
				guard let self, let card else { return }
				Task { await self.actions.toggleFlagged([card]) }
			}, for: .primaryActionTriggered)
		more.show(Icon.more.image)
		more.showsMenuAsPrimaryAction = true
		more.accessibilityLabel = "Card actions"
		for view in [chips, others, UIView()] { addArrangedSubview(view) }

		registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _) in
			self.updateAxis()
		}
		updateAxis()
	}

	@available(*, unavailable)
	required init(coder: NSCoder) { fatalError() }

	/// Buttons that don't fit beside the details go below them.
	private func updateAxis() {
		let otherWidths = [flag, more].map(\.intrinsicContentSize.width).reduce(spacing * 3, +)
		let room = (screen?.view.bounds.width ?? .infinity) - 40
		let fits = chips.naturalWidth + otherWidths <= room
		axis = fits ? .horizontal : .vertical
		alignment = fits ? .center : .leading
	}

	func show(_ card: Card) {
		self.card = card
		chips.show(card)
		flag.show(CardActions.flagIcon(card.isFlagged))
		flag.accessibilityLabel = card.isFlagged ? "Unflag" : "Flag"
		more.menu = actions.menu(for: card, includesFlag: false)
		updateAxis()
	}
}
