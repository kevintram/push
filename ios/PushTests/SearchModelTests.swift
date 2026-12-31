import Testing

@testable import Push

@MainActor
struct SearchModelTests {
	@Test func searchesOnceTheUserPauses() async throws {
		let model = SearchModel(backend: SampleBackend(), pause: .milliseconds(20))
		model.search("bio")
		model.search("biology")
		try await eventually { model.shown?.isLoaded == true }
		#expect(model.shown?.query == "biology")
		#expect(model.shown?.collections.value?.map(\.title) == ["Biology"])

		model.search(" ")
		#expect(model.shown == nil)
	}

	@Test func keepsOldResultsOnlyForAMoment() async throws {
		let backend = SampleBackend()
		let model = SearchModel(
			backend: backend, pause: .milliseconds(1), patience: .milliseconds(300))
		model.search("bio")
		try await eventually { model.shown?.isLoaded == true }

		backend.delay = .seconds(60)
		model.search("biology")
		try await eventually { model.latest?.query == "biology" }
		#expect(model.shown?.query == "bio")
		try await eventually { model.shown?.query == "biology" }
		#expect(model.shown?.isLoaded == false)
	}
}
