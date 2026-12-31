import UIKit

/// Every SF Symbol the app uses.
enum Icon: String, CaseIterable {
	case study = "book"
	case collections = "square.stack.3d.up"
	case search = "magnifyingglass"
	case profile = "person"

	case due = "calendar"
	case new = "sparkles"
	case late = "bell.and.waves.left.and.right"
	case flag = "flag"
	case flagged = "flag.fill"
	case unflag = "flag.slash"
	case retire = "archivebox"
	case unretire = "arrow.up.bin"
	case reps = "checkmark.square.fill"
	case guess = "questionmark.bubble"

	case add = "plus"
	case more = "ellipsis"
	case queue = "list.bullet"
	case done = "checkmark"
	case close = "xmark"
	case clear = "xmark.circle.fill"
	case open = "chevron.right"
	case expanded = "chevron.down"
	case check = "checkmark.circle"
	case offline = "wifi.slash"

	case rename = "pencil"
	case move = "folder"
	case delete = "trash"
	case newSection = "textformat"
	case editSections = "list.bullet.below.rectangle"
	case reminder = "bell"
	case signOut = "rectangle.portrait.and.arrow.right"

	var image: UIImage { UIImage(systemName: rawValue)! }
}

@MainActor
extension UIImage {
	/// A rating's filled icon, as on the web. SF Symbols has no construction
	/// barrier or double check, so all four are drawn to match each other.
	static func rating(_ rating: Rating, upTo limit: UIContentSizeCategory? = nil) -> UIImage {
		let size = scaled(18, upTo: limit)
		return drawn(CGSize(width: size, height: size)) {
			UIColor.fill(for: rating).setFill()
			// UIBezierPath's own rounded corners turn a small square into a circle.
			UIBezierPath(
				cgPath: CGPath(
					roundedRect: CGRect(x: 0, y: 0, width: size, height: size),
					cornerWidth: size / 3, cornerHeight: size / 3, transform: nil)
			).fill()

			// The lines are in Lucide's 24 point square, inside a sixth of padding.
			let glyph = UIBezierPath()
			for line in lines(of: rating) {
				glyph.move(to: line[0])
				line.dropFirst().forEach(glyph.addLine)
			}
			glyph.apply(CGAffineTransform(scaleX: size / 36, y: size / 36))
			glyph.apply(CGAffineTransform(translationX: size / 6, y: size / 6))
			glyph.lineWidth = size / 12
			glyph.lineCapStyle = .round
			glyph.lineJoinStyle = .round
			UIColor.white.setStroke()
			glyph.stroke()
		}
	}

	private static func lines(of rating: Rating) -> [[CGPoint]] {
		func line(_ values: CGFloat...) -> [CGPoint] {
			stride(from: 0, to: values.count, by: 2).map {
				CGPoint(x: values[$0], y: values[$0 + 1])
			}
		}
		return switch rating {
		case .miss: [line(18, 6, 6, 18), line(6, 6, 18, 18)]
		case .hard:
			[
				line(2, 7, 22, 7, 22, 15, 2, 15, 2, 7),
				line(17, 15, 17, 21), line(7, 15, 7, 21), line(17, 3, 17, 7), line(7, 3, 7, 7),
				line(10, 15, 2.3, 7.3), line(14, 7, 21.7, 14.7), line(8, 7, 16, 15),
			]
		case .good: [line(20, 6, 9, 17, 4, 12)]
		case .easy: [line(18, 6, 7, 17, 2, 12), line(22, 10, 14.5, 17.5, 13, 16)]
		}
	}

	/// Four bars, the first `level` of them filled.
	static func strengthBars(
		level: Int, empty: UIColor = .emptyBar, upTo limit: UIContentSizeCategory? = nil
	) -> UIImage {
		let size = scaled(17, upTo: limit)
		return drawn(CGSize(width: size, height: size)) {
			let scale = size / 24
			for (index, height) in [CGFloat(5), 9, 13, 17].enumerated() {
				(index < level ? UIColor.textSecondary : empty).setFill()
				let bar = CGRect(
					x: 2.5 + CGFloat(index) * 5, y: 21 - height, width: 4, height: height)
				UIBezierPath(
					roundedRect: bar.applying(CGAffineTransform(scaleX: scale, y: scale)),
					cornerRadius: 2 * scale
				).fill()
			}
		}
	}

	/// An icon's size beside the user's size of text.
	private static func scaled(_ size: CGFloat, upTo limit: UIContentSizeCategory?) -> CGFloat {
		let current = UIApplication.shared.preferredContentSizeCategory
		return UIFontMetrics(forTextStyle: .subheadline).scaledValue(
			for: size,
			compatibleWith: UITraitCollection(
				preferredContentSizeCategory: limit.map { min($0, current) } ?? current))
	}

	/// Draws an image once for light mode and once for dark.
	private static func drawn(_ size: CGSize, _ draw: @escaping () -> Void) -> UIImage {
		let asset = UIImageAsset()
		for style in [UIUserInterfaceStyle.light, .dark] {
			let traits = UITraitCollection {
				$0.userInterfaceStyle = style
				$0.displayScale = 3
			}
			traits.performAsCurrent {
				let renderer = UIGraphicsImageRenderer(size: size, format: .init(for: traits))
				asset.register(renderer.image { _ in draw() }, with: traits)
			}
		}
		return asset.image(with: .current).withRenderingMode(.alwaysOriginal)
	}
}
