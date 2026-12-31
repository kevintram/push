import UIKit

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
	var window: UIWindow?

	func scene(
		_ scene: UIScene,
		willConnectTo session: UISceneSession,
		options connectionOptions: UIScene.ConnectionOptions
	) {
		guard let windowScene = scene as? UIWindowScene else { return }

		let window = UIWindow(windowScene: windowScene)
		window.rootViewController = RootViewController(account: Self.makeAccount())
		window.makeKeyAndVisible()
		self.window = window
	}

	private static func makeAccount() -> any Account {
		#if DEBUG
			let arguments = ProcessInfo.processInfo.arguments
			if arguments.contains("-sampleData") { return SampleAccount() }
			if arguments.contains("-emptySampleData") {
				return SampleAccount(backend: SampleBackend(isEmpty: true))
			}
		#endif
		guard let settings = BackendSettings(infoDictionary: Bundle.main.infoDictionary ?? [:])
		else { fatalError("Set up Config/*.local.xcconfig; see Config/Example.xcconfig") }
		return ClerkAccount(settings: settings)
	}
}
