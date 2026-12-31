import Testing

@testable import Push

extension Session {
	/// Signed in to sample data.
	static func sample() -> (Session, SampleBackend) {
		let backend = SampleBackend()
		return (Session(account: SampleAccount(backend: backend), backend: backend), backend)
	}
}

/// Waits for something to become true, for up to ten seconds.
@MainActor
func eventually(
	_ condition: () -> Bool, sourceLocation: SourceLocation = #_sourceLocation
) async throws {
	for _ in 0..<1000 where !condition() { try await Task.sleep(for: .milliseconds(10)) }
	#expect(condition(), sourceLocation: sourceLocation)
}
