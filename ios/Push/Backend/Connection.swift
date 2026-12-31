import Foundation
import Network
import Observation

/// Whether the app can reach its data right now.
@MainActor
@Observable
final class Connection {
	private(set) var isOnline = true

	/// How long the backend can be out of reach before the app calls itself
	/// offline, so a quick reconnect doesn't flash a warning.
	@ObservationIgnored private let patience: Duration

	@ObservationIgnored private var hasNetwork = true
	@ObservationIgnored private var isBackendReachable = true
	@ObservationIgnored private var outage: Task<Void, Never>?
	@ObservationIgnored private var networkWatch: Task<Void, Never>?

	init(patience: Duration = .seconds(5)) {
		self.patience = patience
	}

	deinit {
		networkWatch?.cancel()
		outage?.cancel()
	}

	func waitUntilOnline() async {
		for await isOnline in Observations({ self.isOnline }) where isOnline { return }
	}

	/// Follows the phone's own network, which goes away the moment airplane
	/// mode turns on.
	func watchNetwork() {
		networkWatch = Task { [weak self] in
			for await path in NWPathMonitor() {
				self?.networkChanged(isAvailable: path.status == .satisfied)
			}
		}
	}

	func networkChanged(isAvailable: Bool) {
		hasNetwork = isAvailable
		update()
	}

	/// The backend answered, or its connection opened.
	func backendAnswered() {
		outage?.cancel()
		outage = nil
		isBackendReachable = true
		update()
	}

	/// The connection to the backend dropped, or is still being made.
	func backendWentQuiet() {
		guard outage == nil, isBackendReachable else { return }
		outage = Task { [weak self, patience] in
			try? await Task.sleep(for: patience)
			guard !Task.isCancelled, let self else { return }
			outage = nil
			isBackendReachable = false
			update()
		}
	}

	/// Runs a save, and counts the backend as out of reach if it takes too
	/// long. A connection can go quiet without closing, and Convex takes about
	/// half a minute to notice.
	func whileSaving<Value>(_ save: () async throws -> Value) async throws -> Value {
		backendWentQuiet()
		do {
			let value = try await save()
			backendAnswered()
			return value
		} catch {
			// A refusal is an answer too.
			backendAnswered()
			throw error
		}
	}

	private func update() {
		let isOnline = hasNetwork && isBackendReachable
		if self.isOnline != isOnline { self.isOnline = isOnline }
	}
}
