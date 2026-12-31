import Observation

/// Data from the backend that stays up to date for as long as this exists. A
/// query ends when it fails, so this keeps starting it again.
@MainActor
@Observable
final class LiveQuery<Value: Sendable> {
	enum State {
		case loading
		case loaded(Value)
		case failed(any Error)
	}

	private(set) var state = State.loading

	/// The latest value. Stays available if the query fails later.
	private(set) var value: Value?

	@ObservationIgnored private let updates: @MainActor () -> Updates<Value>
	@ObservationIgnored private let firstWait: Duration
	@ObservationIgnored private var task: Task<Void, Never>?

	init(
		firstWait: Duration = .seconds(2), _ updates: @escaping @MainActor () -> Updates<Value>
	) {
		self.firstWait = firstWait
		self.updates = updates
		start()
	}

	deinit { task?.cancel() }

	/// Loads again now, after a failure.
	func retry() {
		state = value.map(State.loaded) ?? .loading
		start()
	}

	private func start() {
		task?.cancel()
		task = Task { [weak self, updates, firstWait] in
			var wait = firstWait
			while !Task.isCancelled {
				do {
					for try await value in updates() {
						guard !Task.isCancelled, let self else { return }
						self.value = value
						state = .loaded(value)
						wait = firstWait
					}
					return
				} catch {
					guard !Task.isCancelled else { return }
					self?.state = .failed(error)
				}
				try? await Task.sleep(for: wait)
				wait = min(wait * 2, .seconds(60))
			}
		}
	}
}
