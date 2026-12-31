import UIKit

/// A collection's description, which can be edited where it is.
final class DescriptionCell: UICollectionViewListCell {
	let text = GrowingTextView(
		placeholder: "Add description…", font: .text(.callout), color: .textSecondary)

	override init(frame: CGRect) {
		super.init(frame: frame)
		backgroundConfiguration = .clear()
		text.accessibilityIdentifier = "description"
		contentView.addFilling(text, insets: .init(top: 8, leading: 20, bottom: 14, trailing: 20))
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }
}

/// The collections inside this one, as a row of buttons.
final class SubcollectionsCell: UICollectionViewListCell {
	private let row = UIStackView(.horizontal, spacing: 8)
	private var shown: [CardCollection] = []

	override init(frame: CGRect) {
		super.init(frame: frame)
		backgroundConfiguration = .clear()
		let scroll = UIScrollView()
		scroll.showsHorizontalScrollIndicator = false
		scroll.contentInset = .init(top: 0, left: 20, bottom: 0, right: 20)
		contentView.addFilling(scroll, insets: .init(top: 0, leading: 0, bottom: 12, trailing: 0))
		scroll.addSubview(row)
		row.translatesAutoresizingMaskIntoConstraints = false
		NSLayoutConstraint.activate([
			row.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor),
			row.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor),
			row.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor),
			row.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor),
			row.heightAnchor.constraint(equalTo: scroll.frameLayoutGuide.heightAnchor),
		])
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ collections: [CardCollection], open: @escaping (CardCollection.ID) -> Void) {
		guard collections != shown else { return }
		shown = collections
		for view in row.arrangedSubviews { view.removeFromSuperview() }
		for collection in collections {
			let chip = ChipButton()
			chip.show(Icon.collections.image)
			var title = AttributedString(
				collection.displayTitle,
				attributes: AttributeContainer([
					.font: UIFont.text(.callout), .foregroundColor: UIColor.textPrimary,
				]))
			title.append(
				AttributedString(
					"  \(collection.totalCardCount)",
					attributes: AttributeContainer([
						.font: UIFont.text(.footnote), .foregroundColor: UIColor.textSecondary,
					])))
			chip.configuration?.attributedTitle = title
			chip.configuration?.baseForegroundColor = .textSecondary
			chip.accessibilityLabel =
				"\(collection.displayTitle), \(pluralize(collection.totalCardCount, "card"))"
			chip.addAction(
				UIAction { _ in open(collection.id) }, for: .primaryActionTriggered)
			row.addArrangedSubview(chip)
		}
	}
}

/// "New card", or another row that adds something to a list.
final class AddRowCell: ListCell {
	private let label = UILabel(font: .text(.body), color: .brandText)

	override init(frame: CGRect) {
		super.init(frame: frame)
		let icon = UIImageView(image: Icon.add.image)
		icon.tintColor = .brandText
		icon.preferredSymbolConfiguration = .init(textStyle: .body)
		icon.setContentHuggingPriority(.required, for: .horizontal)
		contentView.addFilling(
			UIStackView(.horizontal, spacing: 8, alignment: .center, [icon, label]),
			insets: .init(top: 12, leading: 20, bottom: 12, trailing: 20))
		isAccessibilityElement = true
		accessibilityTraits = .button
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ title: String) {
		label.text = title
		accessibilityLabel = title
	}
}

/// A section's heading. It stays at the top while its cards scroll.
final class SectionHeadingView: UICollectionViewListCell {
	var onAdd: (() -> Void)?
	var makeMenu: (() -> UIMenu)?

	private let title = UILabel(font: .text(.title2, .bold))
	private let add = UIButton(configuration: .plain())

	override init(frame: CGRect) {
		super.init(frame: frame)
		var background = UIBackgroundConfiguration.clear()
		background.backgroundColor = .surface
		backgroundConfiguration = background

		title.isAccessibilityElement = true
		title.accessibilityTraits = .header
		add.configuration?.image = Icon.add.image
		add.configuration?.baseForegroundColor = .brandText
		add.addAction(UIAction { [weak self] _ in self?.onAdd?() }, for: .primaryActionTriggered)

		let row = UIStackView(.horizontal, spacing: 8, alignment: .center, [title, add])
		contentView.addFilling(row, insets: .init(top: 12, leading: 20, bottom: 0, trailing: 8))
		add.setContentHuggingPriority(.required, for: .horizontal)
		add.setContentCompressionResistancePriority(.required, for: .horizontal)
		NSLayoutConstraint.activate([
			add.widthAnchor.constraint(equalToConstant: 44),
			row.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
		])
		contentView.addInteraction(UIContextMenuInteraction(delegate: self))
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ section: CardSection, canAdd: Bool) {
		title.text = section.displayTitle
		add.isHidden = !canAdd
		add.accessibilityLabel = "New card in \(section.displayTitle)"
		title.accessibilityCustomActions = makeMenu.map { makeMenu in
			makeMenu().actions.map { action in
				UIAccessibilityCustomAction(name: action.title) { _ in
					action.performWithSender(nil, target: nil)
					return true
				}
			}
		}
	}
}

extension SectionHeadingView: UIContextMenuInteractionDelegate {
	func contextMenuInteraction(
		_ interaction: UIContextMenuInteraction, configurationForMenuAtLocation location: CGPoint
	) -> UIContextMenuConfiguration? {
		guard let makeMenu else { return nil }
		return UIContextMenuConfiguration(actionProvider: { _ in makeMenu() })
	}
}

extension UIMenu {
	/// Every action in the menu, including those in its groups.
	fileprivate var actions: [UIAction] {
		children.flatMap { child in
			(child as? UIMenu)?.actions ?? [child as? UIAction].compactMap(\.self)
		}
	}
}
