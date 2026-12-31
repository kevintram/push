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
	/// Whose data Convex gives. It can lag behind Clerk: a sign-out that fails
	/// partway leaves Convex with the last user.
	@ObservationIgnored private var convexUserID: String?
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
		signedOut()
	}

	private func convexChanged(_ state: AuthState<String>) {
		switch state {
		case .authenticated(let token): convexUserID = Self.userID(in: token)
		case .unauthenticated: convexUserID = nil
		case .loading: return
		}
		update()
	}

	private func update() {
		guard Clerk.shared.isLoaded else { return }
		guard let user = Clerk.shared.user else { return signedOut() }

		if convexUserID == user.id {
			retry?.cancel()
			if case .signedIn = status { return }
			status = .signedIn(backend)
		} else {
			// Keeps a signed-in user where they are while Convex reconnects.
			if case .signedOut = status { status = .loading }
			signInToConvexAgain()
		}
	}

	private func signedOut() {
		retry?.cancel()
		status = .signedOut
		// So the next user can't see the last one's data.
		convexUserID = nil
		backend.forgetData()
	}

	/// The user a Clerk token was made for. Convex checks the token itself.
	static func userID(in token: String) -> String? {
		struct Claims: Decodable { let sub: String }
		let parts = token.split(separator: ".")
		guard parts.count == 3 else { return nil }
		var payload = String(parts[1]).replacing("-", with: "+").replacing("_", with: "/")
		payload += String(repeating: "=", count: (4 - payload.count % 4) % 4)
		return Data(base64Encoded: payload)
			.flatMap { try? JSONDecoder().decode(Claims.self, from: $0) }?.sub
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
