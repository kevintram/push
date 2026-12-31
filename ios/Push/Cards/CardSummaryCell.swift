import UIKit

/// A card in a list that opens it, such as the queue and search results.
final class CardSummaryCell: ListCell {
	private let location = UILabel(font: .text(.footnote), color: .textSecondary, lines: 1)
	private let prompt = UILabel(font: .text(.body))
	private let answer = UILabel(font: .text(.body), color: .textSecondary)
	private let details = CardDetailsRow()

	/// Marks the card the user is on.
	var isCurrent = false {
		didSet {
			setNeedsUpdateConfiguration()
			accessibilityTraits = isCurrent ? [.button, .selected] : .button
		}
	}

	override init(frame: CGRect) {
		super.init(frame: frame)
		let lines = UIStackView(.vertical, spacing: 6, [location, prompt, answer, details])
		contentView.addFilling(lines, insets: .init(top: 14, leading: 20, bottom: 14, trailing: 20))
		separatorLayoutGuide.leadingAnchor.constraint(equalTo: lines.leadingAnchor).isActive = true
		isAccessibilityElement = true
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func updateConfiguration(using state: UICellConfigurationState) {
		super.updateConfiguration(using: state)
		if isCurrent { backgroundConfiguration?.backgroundColor = .selection }
	}

	func show(
		_ card: some CardDetails, prompt: String, answer: String?, location: String?,
		today: CalendarDate
	) {
		self.location.text = location
		self.location.isHidden = location == nil
		self.prompt.text = prompt.nonBlank ?? "Untitled"
		self.answer.text = answer
		self.answer.isHidden = answer?.nonBlank == nil
		self.prompt.textColor = card.isRetired ? .textMuted : .textPrimary
		self.answer.textColor = card.isRetired ? .textMuted : .textSecondary
		details.show(card, today: today)

		accessibilityLabel = [
			location, self.prompt.text, answer?.nonBlank, card.spokenDetails(today: today),
		].compactMap(\.self).joined(separator: ", ")
		accessibilityTraits = .button
	}
}
