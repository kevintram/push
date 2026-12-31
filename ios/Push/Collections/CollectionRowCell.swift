import UIKit

/// A collection in a tree, with an arrow that shows what is inside it.
final class CollectionRowCell: ListCell {
	var onToggle: (() -> Void)?

	private let arrow = UIButton(configuration: .plain())
	private let titleLabel = UILabel(font: .text(.body))
	private let subtitleLabel = UILabel(font: .text(.footnote), color: .textSecondary)
	private var leading: NSLayoutConstraint!

	override init(frame: CGRect) {
		super.init(frame: frame)
		arrow.configuration?.contentInsets = .zero
		arrow.configuration?.baseForegroundColor = .brandText
		arrow.configuration?.preferredSymbolConfigurationForImage = .init(
			font: .text(.footnote, .semibold))
		arrow.addAction(
			UIAction { [weak self] _ in self?.onToggle?() }, for: .primaryActionTriggered)

		let lines = UIStackView(.vertical, spacing: 2, [titleLabel, subtitleLabel])
		for view in [arrow, lines] {
			contentView.addSubview(view)
			view.translatesAutoresizingMaskIntoConstraints = false
		}
		leading = arrow.leadingAnchor.constraint(equalTo: contentView.leadingAnchor)
		NSLayoutConstraint.activate([
			leading,
			arrow.widthAnchor.constraint(equalToConstant: 44),
			arrow.topAnchor.constraint(equalTo: contentView.topAnchor),
			arrow.bottomAnchor.constraint(equalTo: contentView.bottomAnchor),
			lines.leadingAnchor.constraint(equalTo: arrow.trailingAnchor),
			lines.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -20),
			lines.centerYAnchor.constraint(equalTo: contentView.centerYAnchor),
			lines.topAnchor.constraint(greaterThanOrEqualTo: contentView.topAnchor, constant: 9),
			contentView.heightAnchor.constraint(greaterThanOrEqualToConstant: 48),
			separatorLayoutGuide.leadingAnchor.constraint(equalTo: lines.leadingAnchor),
		])
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	var isEnabled = true {
		didSet {
			contentView.alpha = isEnabled ? 1 : 0.35
			accessibilityTraits = isEnabled ? .button : [.button, .notEnabled]
		}
	}

	/// `isExpanded` is nil when nothing is inside.
	func show(title: String, subtitle: String?, depth: Int, isExpanded: Bool?) {
		titleLabel.text = title
		subtitleLabel.text = subtitle
		subtitleLabel.isHidden = subtitle == nil
		// Deep collections stop moving right before they run out of room.
		leading.constant = 4 + 16 * CGFloat(min(depth, 8))

		arrow.isHidden = isExpanded == nil
		arrow.configuration?.image = isExpanded == true ? Icon.expanded.image : Icon.open.image
		onToggle = nil

		isAccessibilityElement = true
		accessibilityLabel = [title, subtitle].compactMap(\.self).joined(separator: ", ")
		accessibilityTraits = .button
		accessibilityValue = isExpanded.map { $0 ? "Expanded" : "Collapsed" }
		accessibilityCustomActions = isExpanded.map { isExpanded in
			[
				UIAccessibilityCustomAction(name: isExpanded ? "Collapse" : "Expand") {
					[weak self] _ in
					self?.onToggle?()
					return true
				}
			]
		}
	}

	func setChecked(_ isChecked: Bool) {
		accessories =
			isChecked
			? [.checkmark(options: .init(tintColor: .brandText))]
			: []
		if isChecked { accessibilityTraits.insert(.selected) }
	}
}
