import Combine
@preconcurrency import ConvexMobile
import Foundation

/// The user's data in Convex. The app makes one client and keeps it: replacing
/// it has crashed the app (https://github.com/get-convex/convex-swift/issues/37).
@MainActor
final class ConvexBackend: Backend {
	typealias Arguments = [String: ConvexEncodable?]

	private let client: ConvexClient
	private let connection: Connection
	private var subscriptions: [String: AnyObject] = [:]
	private var connectionWatch: AnyCancellable?

	init(client: ConvexClient, connection: Connection) {
		self.client = client
		self.connection = connection
		connection.backendWentQuiet()
		connectionWatch = client.watchWebSocketState()
			.receive(on: DispatchQueue.main)
			.sink { state in
				MainActor.assumeIsolated {
					switch state {
					case .connected: connection.backendAnswered()
					case .connecting: connection.backendWentQuiet()
					}
				}
			}
	}

	// MARK: Reading

	func collections() -> Updates<[CardCollection]> {
		updates("collections:list")
	}

	func sections(in collection: CardCollection.ID) -> Updates<[CardSection]> {
		updates("sections:listByCollection", ["collectionId": collection.rawValue])
	}

	func cards(in collection: CardCollection.ID) -> Updates<[Card]> {
		updates("cards:listByCollection", ["collectionId": collection.rawValue])
	}

	func cards(in queue: Queue, today: CalendarDate) -> Updates<[Card]> {
		switch queue {
		case .due: updates("due:list", ["dueDate": today.description])
		// Everything due before today.
		case .late: updates("due:list", ["dueDate": ["to": today.description] as Arguments])
		case .new: updates("due:list", ["dueDate": nil])
		case .flagged: updates("cards:listFlagged")
		}
	}

	func reps(of card: Card.ID) -> Updates<[Rep]> {
		updates("reps:listByCard", ["cardId": card.rawValue])
	}

	func searchCollections(_ query: String) -> Updates<[CollectionSearchResult]> {
		updates("collections:search", ["query": query])
	}

	func searchCards(_ query: String) -> Updates<[CardSearchResult]> {
		updates("cards:search", ["query": query])
	}

	/// Shares one subscription between everything reading the same query. A
	/// second one to a query Convex already has can miss its first value, and
	/// then wait forever if the data never changes.
	private func updates<Value: Decodable & Sendable>(
		_ name: String, _ arguments: Arguments = [:]
	) -> Updates<Value> {
		let key = name + ((try? arguments.convexEncode()) ?? "")
		if let existing = subscriptions[key] as? SharedSubscription<Value> {
			return existing.updates()
		}

		let subscription = SharedSubscription<Value>(
			publisher: { [client] in client.subscribe(to: name, with: arguments) },
			connection: connection,
			onEnd: { [weak self] in self?.subscriptions[key] = nil })
		subscriptions[key] = subscription
		return subscription.updates()
	}

	/// Drops everything that was loaded, for when the user signs out.
	func forgetData() { subscriptions = [:] }

	// MARK: Collections

	func createCollection(in parent: CardCollection.ID?) async throws -> CardCollection.ID {
		var arguments: Arguments = [:]
		if let parent { arguments["parentId"] = parent.rawValue }
		return try await save("collections:create", arguments)
	}

	func updateCollection(_ id: CardCollection.ID, title: String?, description: String?)
		async throws
	{
		var arguments: Arguments = ["collectionId": id.rawValue]
		if let title { arguments["title"] = title }
		if let description { arguments["description"] = description }
		try await save("collections:update", arguments)
	}

	func moveCollection(_ id: CardCollection.ID, to parent: CardCollection.ID?) async throws {
		try await save(
			"collections:update", ["collectionId": id.rawValue, "parentId": parent?.rawValue])
	}

	func deleteCollection(_ id: CardCollection.ID) async throws {
		try await save("collections:remove", ["collectionId": id.rawValue])
	}

	// MARK: Sections

	func createSection(
		title: String, in collection: CardCollection.ID, after: CardSection.ID?
	) async throws -> CardSection.ID {
		try await save(
			"sections:create",
			[
				"title": title, "collectionId": collection.rawValue, "afterId": after?.rawValue,
			])
	}

	func renameSection(_ id: CardSection.ID, to title: String) async throws {
		try await save("sections:update", ["sectionId": id.rawValue, "title": title])
	}

	func moveSection(_ id: CardSection.ID, after: CardSection.ID?) async throws {
		try await save(
			"sections:move", ["sectionIds": list([id.rawValue]), "afterId": after?.rawValue])
	}

	func convertSectionToCollection(_ id: CardSection.ID) async throws -> CardCollection.ID {
		let ids: [CardCollection.ID] = try await save(
			"sections:convertToCollection", ["sectionIds": list([id.rawValue])])
		guard let collection = ids.first else {
			throw BackendError(message: "Section not found")
		}
		return collection
	}

	// MARK: Cards

	func createCard(in collection: CardCollection.ID, section: CardSection.ID?) async throws
		-> Card.ID
	{
		var arguments: Arguments = ["collectionId": collection.rawValue]
		if let section { arguments["sectionId"] = section.rawValue }
		return try await save("cards:create", arguments)
	}

	func updateCard(_ id: Card.ID, prompt: String?, answer: String?) async throws {
		var arguments: Arguments = ["cardId": id.rawValue]
		if let prompt { arguments["prompt"] = prompt }
		if let answer { arguments["answer"] = answer }
		try await save("cards:update", arguments)
	}

	func setStatus(_ status: CardStatus, of cards: [Card.ID: Double?]) async throws {
		let field =
			switch status {
			case .flagged: "flaggedAt"
			case .retired: "retiredAt"
			}
		let patches: [ConvexEncodable?] = cards.map { id, time in
			["cardId": id.rawValue, field: time] as Arguments
		}
		try await save("cards:updateEach", ["patches": patches])
	}

	func moveCard(_ id: Card.ID, to section: CardSection.ID?, after: Card.ID?) async throws {
		try await save(
			"cards:move",
			[
				"cardIds": list([id.rawValue]), "sectionId": section?.rawValue,
				"afterId": after?.rawValue,
			])
	}

	// MARK: Sections and cards together

	func move(_ items: CollectionItems, to collection: CardCollection.ID) async throws {
		var arguments = self.arguments(for: items)
		arguments["collectionId"] = collection.rawValue
		try await save("collectionItems:moveToCollection", arguments)
	}

	func restorePlaces(sections: [CardSection], cards: [Card]) async throws {
		let sections: [ConvexEncodable?] = sections.map {
			[
				"sectionId": $0.id.rawValue, "collectionId": $0.collectionID.rawValue,
				"rank": $0.rank,
			] as Arguments
		}
		let cards: [ConvexEncodable?] = cards.map {
			[
				"cardId": $0.id.rawValue, "collectionId": $0.collectionID.rawValue,
				"sectionId": $0.sectionID?.rawValue, "rank": $0.rank,
			] as Arguments
		}
		try await save("collectionItems:moveToPlacements", ["sections": sections, "cards": cards])
	}

	func delete(_ items: CollectionItems) async throws {
		try await save("collectionItems:remove", arguments(for: items))
	}

	private func arguments(for items: CollectionItems) -> Arguments {
		[
			"sectionIds": list(items.sections.map(\.rawValue)),
			"cardIds": list(items.cards.map(\.rawValue)),
		]
	}

	// MARK: Reps

	func createRep(card: Card.ID, rating: Rating, date: CalendarDate, guess: String)
		async throws -> CreatedRep
	{
		try await save(
			"reps:create",
			[
				"cardId": card.rawValue, "rating": rating.rawValue, "date": date.description,
				"guess": guess,
			])
	}

	func updateRep(_ id: Rep.ID, rating: Rating?, date: CalendarDate?, guess: String?)
		async throws
	{
		var arguments: Arguments = ["repId": id.rawValue]
		if let rating { arguments["rating"] = rating.rawValue }
		if let date { arguments["date"] = date.description }
		if let guess { arguments["guess"] = guess }
		try await save("reps:update", arguments)
	}

	func deleteRep(_ id: Rep.ID) async throws {
		try await save("reps:remove", ["repId": id.rawValue])
	}

	// MARK: Account

	func deleteAccount() async throws {
		// Not counted against the connection: a large account takes a while.
		do {
			try await client.action("account:remove", with: [:])
		} catch {
			throw Self.readable(error)
		}
	}

	// MARK: Saving

	private func save<Value: Decodable & Sendable>(_ name: String, _ arguments: Arguments)
		async throws -> Value
	{
		// Only plain values, which nothing changes after this.
		nonisolated(unsafe) let arguments: Arguments? = arguments
		do {
			return try await connection.whileSaving {
				try await client.mutation(name, with: arguments)
			}
		} catch {
			throw Self.readable(error)
		}
	}

	private func save(_ name: String, _ arguments: Arguments) async throws {
		// Some of these return the document they changed, which the app has no use for.
		let _: IgnoredResult = try await save(name, arguments)
	}

	private func list(_ values: [String]) -> [ConvexEncodable?] { values }

	/// Turns an error the backend threw for the user to read into its message.
	fileprivate static func readable(_ error: any Error) -> any Error {
		guard case ClientError.ConvexError(let data) = error else { return error }
		let json = Data(data.utf8)
		// Most are plain text. Those an app has to recognize also have a code.
		guard
			let message = (try? JSONDecoder().decode(String.self, from: json))
				?? (try? JSONDecoder().decode(CodedError.self, from: json))?.message
		else { return error }
		return BackendError(message: message)
	}

	private struct CodedError: Decodable {
		let message: String
	}
}

/// Decodes from any value, including null.
private struct IgnoredResult: Decodable, Sendable {
	init(from decoder: any Decoder) {}
}

/// One Convex subscription passed on to any number of readers. Each gets the
/// latest value first. The subscription ends with its last reader.
@MainActor
private final class SharedSubscription<Value: Decodable & Sendable> {
	private let publisher: () -> AnyPublisher<Value, ClientError>
	private let connection: Connection
	private let onEnd: () -> Void
	private var latest: Value?
	private var readers: [UUID: Updates<Value>.Continuation] = [:]
	private var subscription: AnyCancellable?
	private var watchdog: Task<Void, Never>?

	init(
		publisher: @escaping () -> AnyPublisher<Value, ClientError>, connection: Connection,
		onEnd: @escaping () -> Void
	) {
		self.publisher = publisher
		self.connection = connection
		self.onEnd = onEnd
		start()
		// Convex can also drop a first value that arrives before its own
		// subscribe call returns, so ask again if nothing comes.
		watchdog = Task { [weak self] in
			var wait = Duration.seconds(4)
			while !Task.isCancelled {
				try? await Task.sleep(for: wait)
				guard !Task.isCancelled, let self, latest == nil else { return }
				if connection.isOnline { start() }
				// Longer each time, for a lot of data on a slow connection.
				wait *= 2
			}
		}
	}

	func updates() -> Updates<Value> {
		let (stream, reader) = Updates<Value>.makeStream(bufferingPolicy: .bufferingNewest(1))
		let id = UUID()
		readers[id] = reader
		if let latest { reader.yield(latest) }
		reader.onTermination = { [weak self] _ in
			Task { @MainActor in self?.removeReader(id) }
		}
		return stream
	}

	private func start() {
		subscription = publisher()
			.receive(on: DispatchQueue.main)
			.sink { [weak self] completion in
				MainActor.assumeIsolated {
					guard case .failure(let error) = completion else { return }
					self?.end(throwing: ConvexBackend.readable(error))
				}
			} receiveValue: { [weak self] value in
				MainActor.assumeIsolated { self?.receive(value) }
			}
	}

	private func receive(_ value: Value) {
		connection.backendAnswered()
		latest = value
		for reader in readers.values { reader.yield(value) }
	}

	private func removeReader(_ id: UUID) {
		guard readers.removeValue(forKey: id) != nil, readers.isEmpty else { return }
		stop()
	}

	private func end(throwing error: any Error) {
		stop()
		let readers = readers.values
		self.readers = [:]
		for reader in readers { reader.finish(throwing: error) }
	}

	private func stop() {
		watchdog?.cancel()
		subscription = nil
		onEnd()
	}
}
