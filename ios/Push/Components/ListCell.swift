import UIKit

/// A row on the plain background, tinted while it is pressed or selected.
class ListCell: UICollectionViewListCell {
	override func updateConfiguration(using state: UICellConfigurationState) {
		super.updateConfiguration(using: state)
		var background = UIBackgroundConfiguration.clear()
		if state.isHighlighted || state.isSelected { background.backgroundColor = .selection }
		backgroundConfiguration = background
	}
}

extension UICollectionViewLayout {
	/// Rows with hairlines between them, across the whole screen.
	static func plainList(
		background: UIColor = .surface,
		_ configure: (inout UICollectionLayoutListConfiguration) -> Void = { _ in }
	) -> UICollectionViewLayout {
		var list = UICollectionLayoutListConfiguration(appearance: .plain)
		list.backgroundColor = background
		list.separatorConfiguration = .hairline
		configure(&list)
		return UICollectionViewCompositionalLayout.list(using: list)
	}
}

extension UIListSeparatorConfiguration {
	/// A line under each row, from where its text starts to the screen's edge.
	static var hairline: UIListSeparatorConfiguration {
		var separator = UIListSeparatorConfiguration(listAppearance: .plain)
		separator.color = .separator
		separator.topSeparatorVisibility = .hidden
		separator.bottomSeparatorInsets = .init(
			top: 0, leading: automaticInsets.leading, bottom: 0, trailing: 0)
		return separator
	}
}

extension UITargetedPreview {
	/// A list row lifted off the screen, with rounded corners.
	static func row(in list: UICollectionView, at position: IndexPath) -> UITargetedPreview? {
		guard let cell = list.cellForItem(at: position) as? UICollectionViewListCell else {
			return nil
		}
		let parameters = UIPreviewParameters()
		parameters.backgroundColor = .surface
		parameters.visiblePath = UIBezierPath(
			roundedRect: cell.contentView.bounds.insetBy(dx: 8, dy: 0), cornerRadius: 24)
		return UITargetedPreview(view: cell.contentView, parameters: parameters)
	}
}
