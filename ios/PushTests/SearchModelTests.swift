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
}
