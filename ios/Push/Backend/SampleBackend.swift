#if DEBUG
	import Foundation

	/// Sample data kept in memory, for tests, previews and trying the app without
	/// an account. It follows the real backend's rules, except that its schedule
	/// is a simple one. Run the app with `-sampleData` to use it.
	@MainActor
	final class SampleBackend: Backend {
		private var collectionsByID: [CardCollection.ID: CardCollection] = [:]
		private var sectionsByID: [CardSection.ID: CardSection] = [:]
		private var cardsByID: [Card.ID: Card] = [:]
		private var repsByID: [Rep.ID: Rep] = [:]
		private var readers: [UUID: () -> Void] = [:]
		private var clock = 0.0

		/// Set to make every change fail, to test what the app does then.
		var failure: (any Error)?
		/// How long every answer takes, to see the app on a slow connection.
		var delay: Duration?

		init(isEmpty: Bool = false) {
			if !isEmpty { addSamples() }
		}

		// MARK: Reading

		func collections() -> Updates<[CardCollection]> {
			updates { [self] in
				collectionsByID.values.sorted { $0.creationTime < $1.creationTime }.map {
					var collection = $0
					collection.path = path(of: $0.id)
					let tree = descendants(of: $0.id)
					collection.totalCardCount = cardsByID.values.count {
						tree.contains($0.collectionID)
					}
					return collection
				}
			}
		}

		func sections(in collection: CardCollection.ID) -> Updates<[CardSection]> {
			updates { [self] in
				_ = try find(collection)
				return sectionsByID.values.filter { $0.collectionID == collection }.inOrder()
			}
		}

		func cards(in collection: CardCollection.ID) -> Updates<[Card]> {
			updates { [self] in
				_ = try find(collection)
				return cardsByID.values.filter { $0.collectionID == collection }
					.sorted { $0.creationTime < $1.creationTime }
			}
		}

		func cards(in queue: Queue, today: CalendarDate) -> Updates<[Card]> {
			updates { [self] in
				let cards = cardsByID.values
				if queue == .flagged {
					return cards.filter(\.isFlagged).sorted {
						($0.flaggedAt!, $0.creationTime) > ($1.flaggedAt!, $1.creationTime)
					}
				}
				return cards.filter { queue.contains($0, today: today) }.sorted {
					// Newest due date first, then newest card first.
					if let a = $0.dueDate, let b = $1.dueDate, a != b { return a > b }
					return $0.creationTime > $1.creationTime
				}
			}
		}

		func reps(of card: Card.ID) -> Updates<[Rep]> {
			updates { [self] in
				_ = try find(card)
				return repsInOrder(of: card).reversed()
			}
		}

		func searchCollections(_ query: String) -> Updates<[CollectionSearchResult]> {
			updates { [self] in
				collectionsByID.values.sorted { $0.creationTime < $1.creationTime }
					.filter { matches(query, $0.title, $0.description) }
					.map {
						CollectionSearchResult(
							id: $0.id, title: $0.title, description: $0.description,
							pathTitles: path(of: $0.id).map { collectionsByID[$0]!.title })
					}
			}
		}

		func searchCards(_ query: String) -> Updates<[CardSearchResult]> {
			updates { [self] in
				cardsByID.values.sorted { $0.creationTime < $1.creationTime }
					.filter { matches(query, $0.prompt, $0.answer) }
					.map { card in
						CardSearchResult(
							id: card.id, collectionID: card.collectionID, prompt: card.prompt,
							answer: card.answer, repCount: card.repCount, dueDate: card.dueDate,
							stability: card.stability, flaggedAt: card.flaggedAt,
							retiredAt: card.retiredAt,
							pathTitles: (path(of: card.collectionID) + [card.collectionID])
								.map { collectionsByID[$0]!.title })
					}
			}
		}

		private func matches(_ query: String, _ texts: String...) -> Bool {
			texts.contains { $0.localizedStandardContains(query) }
		}

		private func updates<Value: Sendable & Equatable>(_ read: @escaping () throws -> Value)
			-> Updates<Value>
		{
			let (stream, continuation) = Updates<Value>.makeStream()
			let id = UUID()
			var latest: Value?
			let send = { [weak self] in
				do {
					let value = try read()
					if value != latest { continuation.yield(value) }
					latest = value
				} catch {
					self?.readers[id] = nil
					continuation.finish(throwing: error)
				}
			}
			readers[id] = send
			continuation.onTermination = { [weak self] _ in
				Task { @MainActor in self?.readers[id] = nil }
			}
			if let delay {
				Task {
					try? await Task.sleep(for: delay)
					send()
				}
			} else {
				send()
			}
			return stream
		}

		// MARK: Collections

		func createCollection(in parent: CardCollection.ID?) async throws -> CardCollection.ID {
			try await change {
				if let parent { _ = try find(parent) }
				let id = addCollection("", in: parent)
				touch(parent)
				return id
			}
		}

		func updateCollection(_ id: CardCollection.ID, title: String?, description: String?)
			async throws
		{
			try await change {
				var collection = try find(id)
				if let title, title != collection.title {
					collection.title = title
					touch(collection.parentID)
				}
				if let description { collection.description = description }
				collectionsByID[id] = collection
			}
		}

		func moveCollection(_ id: CardCollection.ID, to parent: CardCollection.ID?) async throws {
			try await change {
				let old = try find(id).parentID
				if let parent, descendants(of: id).contains(parent) {
					throw BackendError(message: "Can't move a collection into itself")
				}
				collectionsByID[id]?.parentID = parent
				touch(old)
				touch(parent)
			}
		}

		func deleteCollection(_ id: CardCollection.ID) async throws {
			try await change {
				let parent = try find(id).parentID
				let tree = descendants(of: id)
				removeCards { tree.contains($0.collectionID) }
				sectionsByID = sectionsByID.filter { !tree.contains($0.value.collectionID) }
				collectionsByID = collectionsByID.filter { !tree.contains($0.key) }
				touch(parent)
			}
		}

		// MARK: Sections

		func createSection(
			title: String, in collection: CardCollection.ID, after: CardSection.ID?
		) async throws -> CardSection.ID {
			try await change {
				_ = try find(collection)
				let id = addSection(title, in: collection)
				try place(id, after: after)
				touch(collection)
				return id
			}
		}

		func renameSection(_ id: CardSection.ID, to title: String) async throws {
			try await change {
				touch(try find(id).collectionID)
				sectionsByID[id]?.title = title
			}
		}

		func moveSection(_ id: CardSection.ID, after: CardSection.ID?) async throws {
			try await change { try place(id, after: after) }
		}

		private func place(_ id: CardSection.ID, after: CardSection.ID?) throws {
			let collection = try find(id).collectionID
			let line = sectionsByID.values
				.filter { $0.collectionID == collection && $0.id != id }.inOrder()
			sectionsByID[id]?.rank = try rank(in: line, after: after)
		}

		func convertSectionToCollection(_ id: CardSection.ID) async throws -> CardCollection.ID {
			try await change {
				let section = try find(id)
				let collection = addCollection(section.title, in: section.collectionID)
				for card in cardsByID.values where card.sectionID == id {
					cardsByID[card.id]?.collectionID = collection
					cardsByID[card.id]?.sectionID = nil
				}
				sectionsByID[id] = nil
				touch(section.collectionID)
				return collection
			}
		}

		// MARK: Cards

		func createCard(in collection: CardCollection.ID, section: CardSection.ID?) async throws
			-> Card.ID
		{
			try await change {
				_ = try find(collection)
				touch(collection)
				return addCard("", "", in: collection, section: section)
			}
		}

		func updateCard(_ id: Card.ID, prompt: String?, answer: String?) async throws {
			try await change {
				_ = try find(id)
				if let prompt { cardsByID[id]?.prompt = prompt }
				if let answer { cardsByID[id]?.answer = answer }
			}
		}

		func setStatus(_ status: CardStatus, of cards: [Card.ID: Double?]) async throws {
			try await change {
				for (id, time) in cards {
					_ = try find(id)
					switch status {
					case .flagged: cardsByID[id]?.flaggedAt = time
					case .retired: cardsByID[id]?.retiredAt = time
					}
				}
			}
		}

		func moveCard(_ id: Card.ID, to section: CardSection.ID?, after: Card.ID?) async throws {
			try await change {
				let collection = try find(id).collectionID
				let line = line(in: collection, section: section).filter { $0.id != id }
				cardsByID[id]?.rank = try rank(in: line, after: after)
				cardsByID[id]?.sectionID = section
			}
		}

		// MARK: Sections and cards together

		func move(_ items: CollectionItems, to collection: CardCollection.ID) async throws {
			try await change {
				_ = try find(collection)
				for id in items.sections {
					let old = try find(id).collectionID
					guard old != collection else { continue }
					sectionsByID[id]?.rank = nextRank()
					sectionsByID[id]?.collectionID = collection
					for card in cardsByID.values where card.sectionID == id {
						cardsByID[card.id]?.collectionID = collection
					}
					touch(old)
				}
				for id in items.cards {
					let card = try find(id)
					if let section = card.sectionID, items.sections.contains(section) { continue }
					guard card.collectionID != collection else { continue }
					cardsByID[id]?.rank = nextRank()
					cardsByID[id]?.sectionID = nil
					cardsByID[id]?.collectionID = collection
					touch(card.collectionID)
				}
				touch(collection)
			}
		}

		func restorePlaces(sections: [CardSection], cards: [Card]) async throws {
			try await change {
				for section in sections {
					touch(try find(section.id).collectionID)
					touch(section.collectionID)
					sectionsByID[section.id]?.collectionID = section.collectionID
					sectionsByID[section.id]?.rank = section.rank
					for card in cardsByID.values where card.sectionID == section.id {
						cardsByID[card.id]?.collectionID = section.collectionID
					}
				}
				for card in cards {
					touch(try find(card.id).collectionID)
					touch(card.collectionID)
					cardsByID[card.id]?.collectionID = card.collectionID
					cardsByID[card.id]?.sectionID = card.sectionID
					cardsByID[card.id]?.rank = card.rank
				}
			}
		}

		func delete(_ items: CollectionItems) async throws {
			try await change {
				for id in items.sections { touch(try find(id).collectionID) }
				for id in items.cards { touch(try find(id).collectionID) }
				removeCards { card in
					items.cards.contains(card.id)
						|| card.sectionID.map(items.sections.contains) ?? false
				}
				for id in items.sections { sectionsByID[id] = nil }
			}
		}

		// MARK: Reps

		func createRep(card: Card.ID, rating: Rating, date: CalendarDate, guess: String)
			async throws -> CreatedRep
		{
			try await change {
				_ = try find(card)
				let id = addRep(rating, on: date, guess: guess, card: card)
				return CreatedRep(rep: repsByID[id]!, card: cardsByID[card]!)
			}
		}

		func updateRep(_ id: Rep.ID, rating: Rating?, date: CalendarDate?, guess: String?)
			async throws
		{
			try await change {
				let card = try find(id).cardID
				if let rating { repsByID[id]?.rating = rating }
				if let date { repsByID[id]?.date = date }
				if let guess { repsByID[id]?.guess = guess }
				schedule(card)
			}
		}

		func deleteRep(_ id: Rep.ID) async throws {
			try await change {
				let card = try find(id).cardID
				repsByID[id] = nil
				schedule(card)
			}
		}

		private func repsInOrder(of card: Card.ID) -> [Rep] {
			repsByID.values.filter { $0.cardID == card }
				.sorted { ($0.date, $0.creationTime) < ($1.date, $1.creationTime) }
		}

		/// Works out a card's strength and due date again from all its reps.
		private func schedule(_ card: Card.ID) {
			let reps = repsInOrder(of: card)
			var strength: Double?
			for rep in reps {
				repsByID[rep.id]?.stabilityBefore = strength
				strength =
					switch rep.rating {
					case .miss: 1
					case .hard: (strength ?? 1) * 1.3
					case .good: max(3, (strength ?? 0) * 2.3)
					case .easy: max(8, (strength ?? 0) * 3.5)
					}
				repsByID[rep.id]?.stabilityAfter = strength
			}
			cardsByID[card]?.repCount = reps.count
			cardsByID[card]?.stability = strength
			cardsByID[card]?.dueDate = reps.last.map { rep in
				rep.date.adding(days: max(1, Int((strength ?? 1).rounded())))
			}
		}

		// MARK: Account

		func deleteAccount() async throws {
			try await change {
				collectionsByID = [:]
				sectionsByID = [:]
				cardsByID = [:]
				repsByID = [:]
			}
		}

		// MARK: Storage

		private func change<Value>(_ body: () throws -> Value) async throws -> Value {
			if let delay { try await Task.sleep(for: delay) }
			if let failure { throw failure }
			let value = try body()
			for send in readers.values { send() }
			return value
		}

		private func find(_ id: CardCollection.ID) throws -> CardCollection {
			guard let collection = collectionsByID[id] else {
				throw BackendError(message: "Collection not found")
			}
			return collection
		}

		private func find(_ id: CardSection.ID) throws -> CardSection {
			guard let section = sectionsByID[id] else {
				throw BackendError(message: "Section not found")
			}
			return section
		}

		private func find(_ id: Card.ID) throws -> Card {
			guard let card = cardsByID[id] else { throw BackendError(message: "Card not found") }
			return card
		}

		private func find(_ id: Rep.ID) throws -> Rep {
			guard let rep = repsByID[id] else { throw BackendError(message: "Rep not found") }
			return rep
		}

		private func path(of id: CardCollection.ID) -> [CardCollection.ID] {
			guard let parent = collectionsByID[id]?.parentID else { return [] }
			return path(of: parent) + [parent]
		}

		/// The collection and everything inside it.
		private func descendants(of id: CardCollection.ID) -> Set<CardCollection.ID> {
			collectionsByID.values.filter { $0.parentID == id }
				.reduce(into: [id]) { $0.formUnion(descendants(of: $1.id)) }
		}

		private func removeCards(where isRemoved: (Card) -> Bool) {
			let ids = Set(cardsByID.values.filter(isRemoved).map(\.id))
			cardsByID = cardsByID.filter { !ids.contains($0.key) }
			repsByID = repsByID.filter { !ids.contains($0.value.cardID) }
		}

		private func line(in collection: CardCollection.ID, section: CardSection.ID?) -> [Card] {
			cardsByID.values
				.filter { $0.collectionID == collection && $0.sectionID == section }.inOrder()
		}

		/// A key between an item and the next, or before the first.
		private func rank<Item: Ranked & Identifiable>(in line: [Item], after: Item.ID?) throws
			-> String
		{
			var index = 0
			if let after {
				guard let position = line.firstIndex(where: { $0.id == after }) else {
					throw BackendError(message: "The item to place after is not in this list")
				}
				index = position + 1
			}
			let low = index > 0 ? Double(line[index - 1].rank ?? "0")! : 0
			guard index < line.count else { return nextRank() }
			let high = Double(line[index].rank ?? "0")!
			return key((low + high) / 2)
		}

		private func nextRank() -> String { key(tick()) }

		/// Digits padded so that comparing the text compares the numbers.
		private func key(_ value: Double) -> String { String(format: "%024.12f", value) }

		private func tick() -> Double {
			clock += 1
			return clock
		}

		private func touch(_ id: CardCollection.ID?) {
			guard let id else { return }
			collectionsByID[id]?.modifiedAt = Date().timeIntervalSince1970 * 1000
		}

		private func addCollection(
			_ title: String, _ description: String = "", in parent: CardCollection.ID? = nil,
			modifiedDaysAgo: Int = 0
		) -> CardCollection.ID {
			let time = tick()
			let id = CardCollection.ID("collection-\(Int(time))")
			collectionsByID[id] = CardCollection(
				id: id, creationTime: time, title: title, description: description,
				parentID: parent, path: [], totalCardCount: 0,
				modifiedAt: (Date().timeIntervalSince1970 - Double(modifiedDaysAgo) * 86_400) * 1000
			)
			return id
		}

		private func addSection(_ title: String, in collection: CardCollection.ID)
			-> CardSection.ID
		{
			let time = tick()
			let id = CardSection.ID("section-\(Int(time))")
			sectionsByID[id] = CardSection(
				id: id, creationTime: time, collectionID: collection, title: title, rank: key(time))
			return id
		}

		@discardableResult
		private func addCard(
			_ prompt: String, _ answer: String, in collection: CardCollection.ID,
			section: CardSection.ID? = nil
		) -> Card.ID {
			let time = tick()
			let id = Card.ID("card-\(Int(time))")
			cardsByID[id] = Card(
				id: id, creationTime: time, collectionID: collection, sectionID: section,
				rank: key(time), prompt: prompt, answer: answer, repCount: 0)
			return id
		}

		@discardableResult
		private func addRep(
			_ rating: Rating, on date: CalendarDate, guess: String, card: Card.ID
		) -> Rep.ID {
			let time = tick()
			let id = Rep.ID("rep-\(Int(time))")
			repsByID[id] = Rep(
				id: id, creationTime: time, cardID: card, rating: rating, date: date, guess: guess)
			schedule(card)
			return id
		}

		// MARK: Samples

		private func addSamples() {
			let today = CalendarDate.today
			let now = Date().timeIntervalSince1970 * 1000

			let biology = addCollection(
				"Biology", "Cells, genes and how they divide", modifiedDaysAgo: 0)
			let languages = addCollection("Languages", modifiedDaysAgo: 2)
			let spanish = addCollection("Spanish", in: languages, modifiedDaysAgo: 3)
			let french = addCollection("French", in: languages, modifiedDaysAgo: 21)
			let genetics = addCollection("Genetics", in: biology, modifiedDaysAgo: 5)
			_ = addCollection("Music theory", modifiedDaysAgo: 40)

			// A rep `ago` days back leaves the card due that far into its interval.
			func add(
				_ prompt: String, _ answer: String, in collection: CardCollection.ID,
				section: CardSection.ID? = nil, reps: [(Rating, ago: Int, guess: String)] = []
			) -> Card.ID {
				let id = addCard(prompt, answer, in: collection, section: section)
				for rep in reps {
					addRep(rep.0, on: today.adding(days: -rep.ago), guess: rep.guess, card: id)
				}
				return id
			}

			_ = add(
				"What does the cell membrane do?",
				"It controls what goes in and out of the cell.", in: biology,
				reps: [(.good, 3, "Controls what gets in")])
			let ribosome = add(
				"What do ribosomes make?", "Proteins", in: biology,
				reps: [(.good, 20, ""), (.easy, 17, "Proteins"), (.good, 7, "")])
			cardsByID[ribosome]?.flaggedAt = now

			let interphase = addSection("Interphase", in: biology)
			_ = add(
				"What happens in S phase?",
				"The cell copies its DNA, so each chromosome has two sister chromatids.",
				in: biology, section: interphase,
				reps: [
					(.hard, 24, ""), (.good, 19, "DNA is copied"), (.good, 16, ""), (.good, 9, ""),
				]
			)
			_ = add(
				"What happens in G1 phase?", "The cell grows and does its normal work.",
				in: biology, section: interphase, reps: [(.good, 3, "It grows")])
			_ = add(
				"What does the G2 checkpoint look for?", "Damaged or uncopied DNA", in: biology,
				section: interphase)

			let mitosis = addSection("Mitosis", in: biology)
			_ = add(
				"What are the four stages of mitosis?", "Prophase, metaphase, anaphase, telophase",
				in: biology, section: mitosis, reps: [(.miss, 4, "")])
			let anaphase = add(
				"What moves apart in anaphase?", "Sister chromatids", in: biology, section: mitosis,
				reps: [(.easy, 30, ""), (.easy, 22, "")])
			cardsByID[anaphase]?.retiredAt = now

			_ = add("What is an allele?", "One version of a gene", in: genetics)
			_ = add(
				"What is a genotype?", "The alleles an organism has", in: genetics,
				reps: [(.good, 1, "")])

			_ = add("el puente", "bridge", in: spanish, reps: [(.good, 3, "bridge")])
			_ = add(
				"la ventana", "window", in: spanish, reps: [(.good, 6, ""), (.miss, 2, "wind")])
			_ = add("aprovechar", "to make the most of", in: spanish)
			_ = add("la fenêtre", "window", in: french, reps: [(.hard, 1, "")])
		}
	}
#endif
