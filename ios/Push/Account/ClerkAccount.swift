import ClerkConvex
import ClerkKit
import ClerkKitUI
import Combine
@preconcurrency import ConvexMobile
import Observation
import SwiftUI

/// Signs in with Clerk, which then signs in to Convex.
@MainActor
@Observable
final class ClerkAccount: Account {
	private(set) var status = AccountStatus.loading
	let connection = Connection()

	@ObservationIgnored private let client: ConvexClientWithAuth<String>
	@ObservationIgnored private let backend: ConvexBackend
	@ObservationIgnored private var isConvexSignedIn = false
	@ObservationIgnored private var convexWatch: AnyCancellable?
	@ObservationIgnored private var clerkWatch: Task<Void, Never>?
	@ObservationIgnored private var retry: Task<Void, Never>?

	init(settings: BackendSettings) {
		Clerk.configure(publishableKey: settings.clerkPublishableKey)
		client = ConvexClientWithAuth(
			deploymentUrl: settings.convexURL.absoluteString,
			authProvider: ClerkConvexAuthProvider())
		backend = ConvexBackend(client: client, connection: connection)
		connection.watchNetwork()

		convexWatch = client.authState.receive(on: DispatchQueue.main).sink { [weak self] state in
			MainActor.assumeIsolated { self?.convexChanged(state) }
		}
		clerkWatch = Task { [weak self] in
			while !Clerk.shared.isLoaded {
				try? await Task.sleep(for: .milliseconds(50))
				if Task.isCancelled { return }
			}
			self?.update()
			for await _ in Clerk.shared.auth.events { self?.update() }
		}
	}

	var emailAddress: String? { Clerk.shared.user?.primaryEmailAddress?.emailAddress }

	func makeSignInScreen() -> UIViewController {
		UIHostingController(rootView: AuthView(isDismissible: false).environment(Clerk.shared))
	}

	func signOut() async throws {
		// The connector signs out of Clerk first, but doesn't say if that failed.
		await client.logout()
		if Clerk.shared.user != nil { throw SignOutError() }
	}

	func delete() async throws {
		try await backend.deleteAccount()
		// The account is already gone, so Clerk may refuse to end its session.
		await client.logout()
		_ = try? await Clerk.shared.refreshClient()
		status = .signedOut
	}

	private func convexChanged(_ state: AuthState<String>) {
		switch state {
		case .authenticated: isConvexSignedIn = true
		case .unauthenticated: isConvexSignedIn = false
		case .loading: return
		}
		update()
	}

	private func update() {
		guard Clerk.shared.isLoaded else { return }
		guard Clerk.shared.user != nil else {
			retry?.cancel()
			status = .signedOut
			return
		}

		if isConvexSignedIn {
			retry?.cancel()
			if case .signedIn = status { return }
			status = .signedIn(backend)
		} else {
			// Keeps a signed-in user where they are while Convex reconnects.
			if case .signedOut = status { status = .loading }
			signInToConvexAgain()
		}
	}

	/// The connector tries once, which fails when the app opens without a
	/// connection. Keep trying for as long as Clerk has a user.
	private func signInToConvexAgain() {
		retry?.cancel()
		retry = Task { [weak self] in
			try? await Task.sleep(for: .seconds(3))
			guard !Task.isCancelled, let self, Clerk.shared.user != nil else { return }
			_ = await client.loginFromCache()
		}
	}
}

struct SignOutError: Error {}
