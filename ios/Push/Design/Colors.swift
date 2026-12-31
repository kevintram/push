import UIKit

// The web app's colors, from `src/styles/tokens.stylex.ts`, unless noted.
extension UIColor {
	static let surface = UIColor(light: .gray(0.985), dark: .gray(0.145))
	/// The background of sheets, one step up from the screen in dark mode.
	static let sheet = UIColor(light: .gray(0.985), dark: .gray(0.205))
	/// A group of controls on a sheet.
	static let group = UIColor(light: .white, dark: .gray(0.269))
	static let chip = UIColor(light: .gray(0.922), dark: .gray(0.269))
	static let chipPressed = UIColor(light: .gray(0.87), dark: .gray(0.371))
	/// Behind the selected row of a list.
	static let selection = UIColor(
		light: .black.withAlphaComponent(0.07), dark: .white.withAlphaComponent(0.1))

	static let brand = UIColor(oklch: 0.511, 0.262, 277)
	/// `brand` as text or an icon, which is lighter in dark mode to stand out.
	static let brandText = UIColor(
		light: UIColor(oklch: 0.511, 0.262, 277), dark: UIColor(oklch: 0.673, 0.182, 276.9))

	static let textPrimary = UIColor(light: .black, dark: .white)
	static let textSecondary = UIColor(light: .gray(0.439), dark: .gray(0.708))
	/// Retired cards. The web app's is too faint to read easily.
	static let textMuted = UIColor(light: .gray(0.54), dark: .gray(0.6))
	/// Placeholders, and icons that don't need to be noticed.
	static let faint = UIColor(light: .gray(0.708), dark: .gray(0.556))
	static let separator = UIColor(light: .gray(0.87), dark: .gray(0.371))

	static let today = UIColor(
		light: UIColor(oklch: 0.53, 0.245, 262.9), dark: UIColor(oklch: 0.707, 0.165, 254.6))
	/// Late cards and anything that deletes. Slightly darker than on the web, to
	/// stay readable on a light background.
	static let danger = UIColor(
		light: UIColor(oklch: 0.54, 0.235, 17.6), dark: UIColor(oklch: 0.81, 0.117, 11.6))
	static let success = UIColor(
		light: UIColor(oklch: 0.527, 0.154, 150.1), dark: UIColor(oklch: 0.871, 0.15, 154.5))
	static let flagged = UIColor(oklch: 0.705, 0.213, 47.6)
	static let retired = UIColor(oklch: 0.702, 0.183, 293.5)
	/// `retired` behind a white icon, which needs it darker.
	static let retiredFill = UIColor(oklch: 0.606, 0.219, 292.7)

	/// The strength bars that aren't filled.
	static let emptyBar = UIColor(light: .gray(0.87), dark: .gray(0.371))
	static let emptyBarOnChip = UIColor(light: .gray(0.708), dark: .gray(0.556))
	static let repMark = UIColor(light: .gray(0.8), dark: .gray(0.371))

	static func fill(for rating: Rating) -> UIColor {
		switch rating {
		case .miss:
			UIColor(
				light: UIColor(oklch: 0.586, 0.253, 17.6),
				dark: UIColor(oklch: 0.645, 0.246, 16.4))
		case .hard: UIColor(oklch: 0.666, 0.179, 58.3)
		case .good:
			UIColor(
				light: UIColor(oklch: 0.546, 0.245, 262.9),
				dark: UIColor(oklch: 0.623, 0.214, 259.8))
		case .easy: UIColor(oklch: 0.627, 0.194, 149.2)
		}
	}

	convenience init(light: UIColor, dark: UIColor) {
		self.init { $0.userInterfaceStyle == .dark ? dark : light }
	}

	private static func gray(_ lightness: Double) -> UIColor {
		UIColor(oklch: lightness, 0, 0)
	}

	/// A color written the way the web app's tokens are. Colors too vivid for
	/// sRGB keep their values beyond it, so they show in full on iPhone screens.
	convenience init(oklch lightness: Double, _ chroma: Double, _ hue: Double) {
		let a = chroma * cos(hue * .pi / 180)
		let b = chroma * sin(hue * .pi / 180)
		let l = pow(lightness + 0.3963377774 * a + 0.2158037573 * b, 3)
		let m = pow(lightness - 0.1055613458 * a - 0.0638541728 * b, 3)
		let s = pow(lightness - 0.0894841775 * a - 1.2914855480 * b, 3)

		func encode(_ linear: Double) -> Double {
			let size = abs(linear)
			let encoded = size <= 0.0031308 ? 12.92 * size : 1.055 * pow(size, 1 / 2.4) - 0.055
			return linear < 0 ? -encoded : encoded
		}
		self.init(
			red: encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
			green: encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
			blue: encode(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
			alpha: 1)
	}
}
