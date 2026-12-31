#if DEBUG
	import UIKit

	/// Always signed in to sample data, until signing out. See `SampleBackend`.
	@MainActor
	@Observable
	final class SampleAccount: Account {
		private(set) var status: AccountStatus
		let connection = Connection()
		let emailAddress: String? = "sample@example.com"
		@ObservationIgnored private let backend: SampleBackend

		init(backend: SampleBackend = SampleBackend()) {
			self.backend = backend
			status = .signedIn(backend)
			let arguments = ProcessInfo.processInfo.arguments
			if arguments.contains("-offline") { connection.networkChanged(isAvailable: false) }
			if arguments.contains("-slow") { backend.delay = .milliseconds(800) }
		}

		func makeSignInScreen() -> UIViewController {
			let screen = UIViewController()
			var content = UIContentUnavailableConfiguration.empty()
			content.text = "Signed out"
			content.secondaryText = "Open the app again to use the sample data."
			screen.contentUnavailableConfiguration = content
			return screen
		}

		func signOut() async throws { status = .signedOut }

		func delete() async throws {
			try await backend.deleteAccount()
			status = .signedOut
		}
	}
#endif
