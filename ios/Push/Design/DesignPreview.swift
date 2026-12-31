#if DEBUG
	import UIKit

	/// Every color, text style and icon, to look over in Xcode.
	private final class DesignPreview: UIViewController {
		private static let colors: [(String, UIColor)] = [
			("surface", .surface), ("sheet", .sheet), ("group", .group), ("chip", .chip),
			("selection", .selection), ("brand", .brand), ("brandText", .brandText),
			("textPrimary", .textPrimary), ("textSecondary", .textSecondary),
			("textMuted", .textMuted), ("faint", .faint), ("separator", .separator),
			("today", .today), ("danger", .danger), ("success", .success), ("flagged", .flagged),
			("retired", .retired),
		]
		private static let styles: [(String, UIFont.TextStyle)] = [
			("largeTitle", .largeTitle), ("title2", .title2), ("body", .body),
			("callout", .callout), ("subheadline", .subheadline), ("footnote", .footnote),
		]

		override func viewDidLoad() {
			super.viewDidLoad()
			view.backgroundColor = .surface
			let list = UIStackView(.vertical, spacing: 8)
			for (name, color) in Self.colors {
				let swatch = UIView()
				swatch.backgroundColor = color
				swatch.layer.cornerRadius = 6
				swatch.layer.borderWidth = 0.5
				swatch.layer.borderColor = UIColor.gray.cgColor
				swatch.widthAnchor.constraint(equalToConstant: 44).isActive = true
				swatch.heightAnchor.constraint(equalToConstant: 24).isActive = true
				list.addArrangedSubview(row(swatch, name))
			}
			for (name, style) in Self.styles {
				list.addArrangedSubview(UILabel(name, font: .text(style)))
			}
			for rating in Rating.allCases {
				list.addArrangedSubview(row(UIImageView(image: .rating(rating)), rating.title))
			}
			for level in 0...4 {
				list.addArrangedSubview(
					row(UIImageView(image: .strengthBars(level: level)), "Strength \(level)"))
			}
			for icon in Icon.allCases {
				let image = UIImageView(image: icon.image)
				image.tintColor = .textPrimary
				list.addArrangedSubview(row(image, icon.rawValue))
			}

			let scroll = UIScrollView()
			view.addFilling(scroll)
			scroll.addFilling(list, insets: .init(top: 20, leading: 20, bottom: 20, trailing: 20))
		}

		private func row(_ view: UIView, _ name: String) -> UIView {
			view.setContentHuggingPriority(.required, for: .horizontal)
			return UIStackView(
				.horizontal, spacing: 12, alignment: .center,
				[view, UILabel(name, font: .text(.body))])
		}
	}

	#Preview("Light") {
		DesignPreview()
	}

	#Preview("Dark") {
		let screen = DesignPreview()
		screen.overrideUserInterfaceStyle = .dark
		return screen
	}
#endif
