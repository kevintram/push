import Testing
import UIKit

@testable import Push

struct ColorTests {
	/// Text needs a contrast of 4.5 to 1 to be easy to read.
	@Test(arguments: [UIUserInterfaceStyle.light, .dark])
	func textStandsOut(style: UIUserInterfaceStyle) {
		let traits = UITraitCollection(userInterfaceStyle: style)
		let colors: [(String, UIColor)] = [
			("primary", .textPrimary), ("secondary", .textSecondary), ("muted", .textMuted),
			("brand", .brandText), ("today", .today), ("danger", .danger), ("success", .success),
		]
		for (name, color) in colors {
			let contrast = contrast(color, .surface, traits)
			#expect(contrast >= 4.5, "\(name) is \(contrast) on the background")
		}
		#expect(contrast(.white, .brand, traits) >= 4.5)
	}

	private func contrast(_ a: UIColor, _ b: UIColor, _ traits: UITraitCollection) -> Double {
		let lights = [a, b].map { luminance($0.resolvedColor(with: traits)) }.sorted()
		return (lights[1] + 0.05) / (lights[0] + 0.05)
	}

	private func luminance(_ color: UIColor) -> Double {
		var red: CGFloat = 0
		var green: CGFloat = 0
		var blue: CGFloat = 0
		color.getRed(&red, green: &green, blue: &blue, alpha: nil)
		func linear(_ value: Double) -> Double {
			let value = min(max(value, 0), 1)
			return value <= 0.04045 ? value / 12.92 : pow((value + 0.055) / 1.055, 2.4)
		}
		return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
	}
}
