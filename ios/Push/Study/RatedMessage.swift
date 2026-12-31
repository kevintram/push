import UIKit

@MainActor
extension Message {
	/// "Good on **question**", with when the card is due next and how its
	/// strength changed.
	static func rated(_ card: Card, _ created: CreatedRep, undo: @escaping () -> Void) -> Message {
		var message = Message(
			AttributedString("\(created.rep.rating.title) on ") + .name(card.displayPrompt),
			button: Button(title: "Undo", action: undo))
		message.icon = .rating(created.rep.rating, upTo: MessageView.largestText)

		// Side by side, unless the text is too large to fit.
		let isLarge = UIApplication.shared.preferredContentSizeCategory >= .extraExtraLarge
		let row = UIStackView(
			isLarge ? .vertical : .horizontal, spacing: isLarge ? 3 : 8,
			alignment: isLarge ? .leading : .center)
		var spoken: [String] = []
		if let dueDate = created.card.dueDate {
			let text = dueDate.relativeText()
			// "Due next tomorrow", but "Due next Jan 25".
			let day = ["Today", "Tomorrow", "Yesterday"].contains(text) ? text.lowercased() : text
			let label = UILabel(
				"Due next ", font: .text(.subheadline), color: .textSecondary, lines: 1)
			row.addArrangedSubview(
				UIStackView(
					.horizontal,
					[label, UILabel(day, font: .text(.subheadline, .semibold), lines: 1)]))
			spoken.append("Due next \(day)")
		}
		if let strength = created.rep.stabilityAfter.map(Strength.init) {
			if !spoken.isEmpty, !isLarge {
				row.addArrangedSubview(
					UILabel("·", font: .text(.subheadline), color: .textSecondary))
			}
			let change = StrengthChangeView(
				font: .text(.subheadline, .semibold), color: .textPrimary)
			change.show(created.rep, empty: .emptyBarOnChip, upTo: MessageView.largestText)
			row.addArrangedSubview(change)
			spoken.append(strength.explanation)
		}
		if !isLarge { row.addArrangedSubview(UIView()) }
		message.detail = row
		message.detailLabel = spoken.joined(separator: ", ")
		return message
	}
}

/// How strong a rep left its card, and how much that changed.
final class StrengthChangeView: UIStackView {
	private let bars = UIImageView()
	private let strength: UILabel
	private let change: UILabel

	init(font: UIFont, color: UIColor) {
		strength = UILabel(font: font, color: color, lines: 1)
		change = UILabel(font: font, lines: 1)
		super.init(frame: .zero)
		spacing = 5
		alignment = .center
		for view in [bars, strength, change] { addArrangedSubview(view) }
	}

	@available(*, unavailable)
	required init(coder: NSCoder) { fatalError() }

	func show(
		_ rep: Rep, empty: UIColor = .emptyBar, upTo limit: UIContentSizeCategory? = nil
	) {
		guard let after = rep.stabilityAfter.map(Strength.init) else {
			isHidden = true
			return
		}
		isHidden = false
		let before = rep.stabilityBefore.map(Strength.init)
		bars.image = .strengthBars(level: after.level, empty: empty, upTo: limit)
		strength.text = after.text
		change.text = after.changeText(since: before)
		change.textColor = after.days < before?.days ?? 0 ? .danger : .success
	}
}
