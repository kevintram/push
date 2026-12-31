import Testing

@testable import Push

@MainActor
struct ConnectionTests {
	private let connection = Connection(patience: .milliseconds(20))

	@Test func isOfflineAsSoonAsTheNetworkGoes() {
		connection.networkChanged(isAvailable: false)
		#expect(!connection.isOnline)

		connection.networkChanged(isAvailable: true)
		#expect(connection.isOnline)
	}

	@Test func waitsBeforeCallingAQuietBackendOffline() async throws {
		connection.backendWentQuiet()
		#expect(connection.isOnline)

		try await Task.sleep(for: .milliseconds(200))
		#expect(!connection.isOnline)

		connection.backendAnswered()
		#expect(connection.isOnline)
	}

	@Test func aSaveThatHangsCountsAsOffline() async throws {
		let isOnlineDuringSave = try await connection.whileSaving {
			try await Task.sleep(for: .milliseconds(200))
			return connection.isOnline
		}

		#expect(!isOnlineDuringSave)
		#expect(connection.isOnline)
	}
}
