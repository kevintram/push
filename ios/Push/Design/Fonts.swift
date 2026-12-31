import UIKit

@MainActor
extension UIFont {
	/// One of the system's text styles, which follow the user's text size, in
	/// another weight. The designs use them at their default sizes:
	///
	/// - `largeTitle`: 34, screen titles
	/// - `title2`: 22, section headings and the card being studied
	/// - `body`: 17, rows, cards and buttons
	/// - `callout`: 16, chips and descriptions
	/// - `subheadline`: 15, details rows
	/// - `footnote`: 13, locations and subtitles
	///
	/// `limit` is for text in places that can't grow with the largest sizes.
	static func text(
		_ style: TextStyle, _ weight: Weight = .regular, upTo limit: UIContentSizeCategory? = nil
	) -> UIFont {
		let traits = limit.map {
			UITraitCollection(
				preferredContentSizeCategory: min(
					$0, UIApplication.shared.preferredContentSizeCategory))
		}
		guard weight != .regular else {
			return .preferredFont(forTextStyle: style, compatibleWith: traits)
		}
		let size = UIFontDescriptor.preferredFontDescriptor(
			withTextStyle: style,
			compatibleWith: UITraitCollection(preferredContentSizeCategory: .large)
		).pointSize
		return UIFontMetrics(forTextStyle: style)
			.scaledFont(for: .systemFont(ofSize: size, weight: weight), compatibleWith: traits)
	}
}

extension UILabel {
	convenience init(
		_ text: String? = nil, font: UIFont, color: UIColor = .textPrimary, lines: Int = 0
	) {
		self.init()
		self.text = text
		self.font = font
		textColor = color
		numberOfLines = lines
		adjustsFontForContentSizeCategory = true
	}
}

extension UIFont {
	/// The font with digits of equal width, so that changing numbers stay put.
	static func monospacedDigits(_ font: UIFont) -> UIFont {
		let descriptor = font.fontDescriptor.addingAttributes([
			.featureSettings: [
				[
					UIFontDescriptor.FeatureKey.type: kNumberSpacingType,
					UIFontDescriptor.FeatureKey.selector: kMonospacedNumbersSelector,
				]
			]
		])
		return UIFont(descriptor: descriptor, size: 0)
	}
}
