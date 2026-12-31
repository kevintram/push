import Observation

/// Collections and cards that match what the user types.
@MainActor
@Observable
final class SearchModel {
	struct Results {
		let query: String
		let collections: LiveQuery<[CollectionSearchResult]>
		let cards: LiveQuery<[CardSearchResult]>

		@MainActor var isLoaded: Bool { collections.value != nil && cards.value != nil }
	}

	/// The latest search, which may still be loading.
	private(set) var latest: Results?
	/// The search on screen. It stays for a moment while the latest one loads, so
	/// that results don't blink away while the user types.
	private var previous: Results?

	@ObservationIgnored private let backend: any Backend
	@ObservationIgnored private let pause: Duration
	@ObservationIgnored private let patience: Duration
	@ObservationIgnored private var countdown: Task<Void, Never>?
	@ObservationIgnored private var expiry: Task<Void, Never>?

	init(
		backend: any Backend, pause: Duration = .milliseconds(250),
		patience: Duration = .milliseconds(500)
	) {
		self.backend = backend
		self.pause = pause
		self.patience = patience
	}

	var shown: Results? {
		guard let latest else { return nil }
		return latest.isLoaded ? latest : previous ?? latest
	}

	func search(_ text: String) {
		countdown?.cancel()
		guard let query = text.nonBlank else {
			latest = nil
			previous = nil
			return
		}
		guard query != latest?.query else { return }
		countdown = Task { [weak self, pause] in
			try? await Task.sleep(for: pause)
			guard !Task.isCancelled, let self else { return }
			if let latest, latest.isLoaded { previous = latest }
			latest = Results(
				query: query,
				collections: LiveQuery { [backend] in backend.searchCollections(query) },
				cards: LiveQuery { [backend] in backend.searchCards(query) })
			expiry?.cancel()
			expiry = Task { [weak self, patience] in
				try? await Task.sleep(for: patience)
				if !Task.isCancelled { self?.previous = nil }
			}
		}
	}
}
