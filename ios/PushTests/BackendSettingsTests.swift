import Foundation
import Testing

@testable import Push

struct BackendSettingsTests {
	@Test func readsTheDeploymentAndKey() throws {
		let settings = try #require(
			BackendSettings(infoDictionary: [
				"ConvexHost": "example.convex.cloud",
				"ClerkPublishableKey": "pk_test_example",
			]))

		#expect(settings.convexURL == URL(string: "https://example.convex.cloud"))
		#expect(settings.clerkPublishableKey == "pk_test_example")
	}

	@Test(arguments: [("ConvexHost", ""), ("ClerkPublishableKey", ""), ("ConvexHost", "https:")])
	func isNilWhenASettingIsUnusable(key: String, value: String) {
		var infoDictionary = [
			"ConvexHost": "example.convex.cloud",
			"ClerkPublishableKey": "pk_test_example",
		]
		infoDictionary[key] = value

		#expect(BackendSettings(infoDictionary: infoDictionary) == nil)
	}
}
