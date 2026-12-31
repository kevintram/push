import UIKit

/// When a card is due, how strong it is, how many reps it has, and whether it
/// is flagged or retired. Shown under a card wherever it is in a list.
final class CardDetailsRow: UIStackView {
	private let due = UILabel(font: .text(.subheadline), lines: 1)
	private let new = IconLabel(Icon.new.image, "New")
	private let strength = IconLabel(nil, "")
	private let reps = IconLabel(.repMark, "")
	private let flagged = UIImageView(image: Icon.flagged.image)
	private let retired = UIImageView(image: Icon.retire.image)

	override init(frame: CGRect) {
		super.init(frame: frame)
		spacing = 12
		alignment = .center

		new.icon.tintColor = .textSecondary
		flagged.tintColor = .flagged
		retired.tintColor = .retired
		for icon in [flagged, retired] {
			icon.preferredSymbolConfiguration = .init(textStyle: .footnote)
		}
		for view in [due, new, strength, reps, flagged, retired, UIView()] {
			addArrangedSubview(view)
		}
		registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _) in
			self.updateAxis()
		}
		updateAxis()
	}

	@available(*, unavailable)
	required init(coder: NSCoder) { fatalError() }

	func show(_ card: some CardDetails, today: CalendarDate = .today) {
		let status = DueStatus(dueDate: card.dueDate, isRetired: card.isRetired, today: today)
		due.text = status?.text
		due.textColor = status?.tone.color
		set(due, isShown: status != nil)
		set(new, isShown: card.repCount == 0 && !card.isRetired)

		if let value = card.strength {
			strength.show(.strengthBars(level: value.level), value.text)
		}
		set(strength, isShown: card.strength != nil)
		reps.label.text = "\(card.repCount)"
		set(reps, isShown: card.repCount > 0)
		for view in [strength, reps] {
			view.icon.alpha = card.isRetired ? 0.5 : 1
			view.label.textColor = card.isRetired ? .textMuted : .textSecondary
		}
		set(flagged, isShown: card.isFlagged)
		set(retired, isShown: card.isRetired)
	}

	/// Hiding a view that is already hidden, during an animation, can keep a
	/// stack view from ever showing it again.
	private func set(_ view: UIView, isShown: Bool) {
		if view.isHidden == isShown { view.isHidden = !isShown }
	}

	private func updateAxis() {
		let isLarge = traitCollection.preferredContentSizeCategory.isAccessibilityCategory
		axis = isLarge ? .vertical : .horizontal
		alignment = isLarge ? .leading : .center
		spacing = isLarge ? 4 : 12
	}
}

extension CardDetails {
	/// The details row in words, for VoiceOver.
	func spokenDetails(today: CalendarDate = .today) -> String {
		var parts: [String] = []
		if isRetired {
			parts.append("Retired")
		} else if let dueDate {
			let day = dueDate.relativeText(today: today)
			parts.append(dueDate < today ? "Late, was due \(day)" : "Due \(day)")
		}
		if repCount == 0, !isRetired { parts.append("New") }
		if let strength { parts.append(strength.explanation) }
		if repCount > 0 { parts.append(pluralize(repCount, "rep")) }
		if isFlagged { parts.append("Flagged") }
		return parts.joined(separator: ", ")
	}
}

extension DueStatus.Tone {
	var color: UIColor {
		switch self {
		case .normal: .textSecondary
		case .today: .today
		case .late: .danger
		case .muted: .textMuted
		}
	}
}

extension UIImage {
	/// The check beside a rep count.
	static var repMark: UIImage {
		Icon.reps.image.applyingSymbolConfiguration(
			UIImage.SymbolConfiguration(paletteColors: [.textSecondary, .repMark])
				.applying(UIImage.SymbolConfiguration(textStyle: .footnote)))!
	}
}

/// An icon and a short text beside it.
private final class IconLabel: UIStackView {
	let icon = UIImageView()
	let label = UILabel(font: .text(.subheadline), color: .textSecondary, lines: 1)

	init(_ image: UIImage?, _ text: String) {
		super.init(frame: .zero)
		spacing = 4
		alignment = .center
		icon.preferredSymbolConfiguration = .init(textStyle: .footnote)
		addArrangedSubview(icon)
		addArrangedSubview(label)
		show(image, text)
	}

	@available(*, unavailable)
	required init(coder: NSCoder) { fatalError() }

	func show(_ image: UIImage?, _ text: String) {
		icon.image = image
		label.text = text
	}
}
