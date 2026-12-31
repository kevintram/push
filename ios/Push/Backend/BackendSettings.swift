import Foundation

/// The Convex deployment and Clerk key this build talks to. They come from the
/// `Config/*.local.xcconfig` files, through Info.plist.
struct BackendSettings: Equatable {
	let convexURL: URL
	let clerkPublishableKey: String

	/// Returns nil when a setting is missing, or the host is a full URL, which
	/// a config file cuts off at "//". The build still succeeds without the
	/// local config files, but leaves the values empty.
	init?(infoDictionary: [String: Any]) {
		guard
			let host = infoDictionary["ConvexHost"] as? String, !host.isEmpty,
			!host.contains(where: { ":/".contains($0) }),
			let convexURL = URL(string: "https://\(host)"),
			let clerkPublishableKey = infoDictionary["ClerkPublishableKey"] as? String,
			!clerkPublishableKey.isEmpty
		else { return nil }

		self.convexURL = convexURL
		self.clerkPublishableKey = clerkPublishableKey
	}
}
