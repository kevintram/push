import Testing

@testable import Push

@MainActor
struct TextSaverTests {
	private let session = Session.sample().0

	@MainActor private final class Saves {
		var texts: [String] = []
		var fails = false

		func save(_ text: String) throws {
			if fails { throw CancellationError() }
			texts.append(text)
		}
	}
	private let saves = Saves()

	private func makeSaver(pause: Duration = .milliseconds(20)) -> TextSaver<String> {
		TextSaver("a", session: session, pause: pause) { [saves] in try saves.save($0) }
	}

	@Test func savesOnceTheUserPauses() async throws {
		let saver = makeSaver()
		saver.edit("ab")
		saver.edit("abc")

		try await eventually { !saver.isUnsaved }
		#expect(saves.texts == ["abc"])
	}

	@Test func keepsTheEditUntilTheBackendCatchesUp() async throws {
		let saver = makeSaver(pause: .seconds(60))
		saver.edit("ab")
		#expect(saver.text(given: "a") == "ab")

		saver.saveNow()
		try await eventually { !saver.isUnsaved }
		#expect(saver.text(given: "a") == "ab")
		#expect(saver.text(given: "ab") == "ab")
		#expect(saver.text(given: "changed on the web") == "changed on the web")
	}

	@Test func keepsTextThatCouldNotBeSaved() async throws {
		let saver = makeSaver()
		saves.fails = true
		saver.edit("ab")
		try await Task.sleep(for: .milliseconds(100))
		#expect(saver.isUnsaved)
		#expect(saver.text(given: "a") == "ab")

		saves.fails = false
		saver.saveNow()
		try await eventually { saves.texts == ["ab"] }
	}

	/// The app stays awake until this returns, when the user leaves it.
	@Test func finishesSavingWhatWasTypedDuringASave() async throws {
		let (saves, answer) = AsyncStream<Void>.makeStream()
		var saved: [String] = []
		let saver = TextSaver("a", session: session, pause: .seconds(60)) {
			saved.append($0)
			for await _ in saves { break }
		}
		saver.edit("ab")
		saver.saveNow()
		try await eventually { saved == ["ab"] }
		saver.edit("abc")

		var isDone = false
		Task {
			await saver.saveChanges()
			isDone = true
		}
		answer.yield()
		try await eventually { saved == ["ab", "abc"] }
		#expect(!isDone)
		answer.yield()
		try await eventually { isDone }
		#expect(!saver.isUnsaved)
	}

	/// Saving to a deleted card would fail and say so.
	@Test func savesNothingMoreOnceDiscarded() async throws {
		let (saves, answer) = AsyncStream<Void>.makeStream()
		var saved: [String] = []
		let saver = TextSaver("", session: session, pause: .seconds(60)) {
			saved.append($0)
			for await _ in saves { break }
		}
		saver.edit("a")
		saver.saveNow()
		try await eventually { saved == ["a"] }
		saver.edit("")
		saver.discard()
		answer.finish()
		await saver.saveChanges()
		#expect(saved == ["a"])
	}

	@Test func savesOnceBackOnline() async throws {
		let saver = makeSaver()
		session.connection.networkChanged(isAvailable: false)
		saver.edit("ab")
		try await Task.sleep(for: .milliseconds(100))
		#expect(saves.texts.isEmpty)

		session.connection.networkChanged(isAvailable: true)
		try await eventually { saves.texts == ["ab"] }
	}

	@Test func forgetsTextOfSomethingDeleted() async throws {
		let saver = makeSaver()
		saver.edit("ab")
		saver.discard()
		try await Task.sleep(for: .milliseconds(100))
		#expect(saves.texts.isEmpty)
		#expect(!saver.isUnsaved)
	}
}
