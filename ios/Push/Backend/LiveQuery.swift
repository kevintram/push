import Observation

/// Data from the backend that stays up to date for as long as this exists.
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
	@ObservationIgnored private var task: Task<Void, Never>?

	init(_ updates: @escaping @MainActor () -> Updates<Value>) {
		self.updates = updates
		start()
	}

	deinit { task?.cancel() }

	/// Loads again after a failure.
	func retry() {
		state = value.map(State.loaded) ?? .loading
		start()
	}

	private func start() {
		task?.cancel()
		let stream = updates()
		task = Task { [weak self] in
			do {
				for try await value in stream {
					guard !Task.isCancelled, let self else { return }
					self.value = value
					state = .loaded(value)
				}
			} catch {
				guard !Task.isCancelled else { return }
				self?.state = .failed(error)
			}
		}
	}
}
