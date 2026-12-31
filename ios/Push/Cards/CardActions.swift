import UIKit

/// Flagging, retiring, moving and deleting cards, one or several at a time.
/// Every screen with cards offers these.
@MainActor
final class CardActions {
	/// Called after an undo brings cards back.
	var onRestore: ((Set<Card.ID>) -> Void)?

	/// Whether unflagging takes a card off the screen, so that a message has to
	/// say so.
	var isShowingFlaggedOnly = false

	private let session: Session
	private weak var screen: UIViewController?

	init(session: Session, screen: UIViewController) {
		self.session = session
		self.screen = screen
	}

	func menu(for card: Card, includesFlag: Bool = true) -> UIMenu {
		var status = [
			UIAction(
				title: card.isRetired ? "Unretire" : "Retire",
				image: Self.retireIcon(card.isRetired)
			) { [self] _ in Task { await toggleRetired([card]) } }
		]
		if includesFlag {
			status.insert(
				UIAction(
					title: card.isFlagged ? "Unflag" : "Flag", image: Self.flagIcon(card.isFlagged)
				) { [self] _ in Task { await toggleFlagged([card]) } }, at: 0)
		}
		status.append(
			UIAction(title: "Move", image: Icon.move.image) { [self] _ in move([card]) })
		let deleteAction = UIAction(
			title: "Delete", image: Icon.delete.image, attributes: .destructive
		) { [self] _ in delete([card]) }
		return UIMenu(
			children: status + [UIMenu(options: .displayInline, children: [deleteAction])])
	}

	/// What swiping a card left offers.
	func swipe(for card: any CardDetails) -> UISwipeActionsConfiguration {
		// The first one is at the edge.
		.withoutFullSwipe([
			.delete { [self] in delete([card]) },
			UIContextualAction(
				card.isRetired ? "Unretire" : "Retire", card.isRetired ? .unretire : .retire,
				.retiredFill
			) { [self] in Task { await toggleRetired([card]) } },
			UIContextualAction(
				card.isFlagged ? "Unflag" : "Flag", card.isFlagged ? .unflag : .flag, .flagged
			) { [self] in Task { await toggleFlagged([card]) } },
		])
	}

	static func flagIcon(_ isFlagged: Bool) -> UIImage {
		isFlagged
			? Icon.flagged.image.withTintColor(.flagged, renderingMode: .alwaysOriginal)
			: Icon.flag.image
	}

	static func retireIcon(_ isRetired: Bool) -> UIImage {
		isRetired
			? Icon.retire.image.withTintColor(.retired, renderingMode: .alwaysOriginal)
			: Icon.retire.image
	}

	// MARK: Flag and retire

	/// Flags the cards that aren't, or unflags them all if they all are.
	func toggleFlagged(_ cards: [any CardDetails]) async {
		let isSetting = !cards.allSatisfy(\.isFlagged)
		let changed = cards.filter { $0.isFlagged != isSetting }
		guard await setStatus(.flagged, isSetting, changed) else { return }
		// The flag itself shows that one card was flagged.
		if cards.count > 1 || isShowingFlaggedOnly && !isSetting {
			session.messages.show(
				Message(
					(isSetting ? "Flagged " : "Unflagged ") + Self.name(changed),
					button: undoStatus(.flagged, of: changed)))
		}
	}

	/// Retires the cards that aren't, or unretires them all if they all are.
	func toggleRetired(_ cards: [any CardDetails]) async {
		let isSetting = !cards.allSatisfy(\.isRetired)
		let changed = cards.filter { $0.isRetired != isSetting }
		guard await setStatus(.retired, isSetting, changed) else { return }
		if isSetting {
			var message = Message(
				"Retired " + Self.name(changed), button: undoStatus(.retired, of: changed))
			let explanation =
				"\(changed.count == 1 ? "It" : "They") will no longer come up for review"
			message.detail = UILabel(explanation, font: .text(.subheadline), color: .textSecondary)
			message.detailLabel = explanation
			session.messages.show(message)
		} else if cards.count > 1 {
			session.messages.show(
				Message(
					"Unretired \(pluralize(changed.count, "card"))",
					button: undoStatus(.retired, of: changed)))
		}
	}

	private func setStatus(_ status: CardStatus, _ isSetting: Bool, _ cards: [any CardDetails])
		async -> Bool
	{
		let now = Date().timeIntervalSince1970 * 1000
		let times = Dictionary(
			uniqueKeysWithValues: cards.map { ($0.id, isSetting ? now : Double?.none) })
		let changed: Void? = await session.change {
			try await session.backend.setStatus(status, of: times)
		}
		return changed != nil
	}

	private func undoStatus(_ status: CardStatus, of cards: [any CardDetails]) -> Message.Button {
		.init(title: "Undo") { [self] in
			let times = Dictionary(
				uniqueKeysWithValues: cards.map {
					($0.id, status == .flagged ? $0.flaggedAt : $0.retiredAt)
				})
			Task {
				let undone: Void? = await session.change {
					try await session.backend.setStatus(status, of: times)
				}
				if undone != nil { onRestore?(Set(times.keys)) }
			}
		}
	}

	// MARK: Move and delete

	func move(_ cards: [Card]) {
		guard let first = cards.first, let screen else { return }
		let title =
			cards.count == 1 ? "Move card" : "Move \(pluralize(cards.count, "card"))"
		CollectionPicker.present(
			from: screen, title: title, current: first.collectionID, session: session
		) { [self] destination in
			guard let destination else { return }
			Task {
				let moved: Void? = await session.change {
					try await session.backend.move(
						CollectionItems(cards: cards.map(\.id)), to: destination)
				}
				guard moved != nil else { return }
				session.showMoved(Self.name(cards), to: destination) { [session] in
					try await session.backend.restorePlaces(sections: [], cards: cards)
				}
			}
		}
	}

	func delete(_ cards: [any CardDetails]) {
		guard let first = cards.first else { return }
		let title =
			cards.count == 1
			? "Delete “\(first.displayPrompt.shortened)”?"
			: "Delete \(pluralize(cards.count, "card"))?"
		let what = cards.count == 1 ? "This card and its reps" : "These cards and their reps"
		screen?.confirm(
			title, "\(what) will be permanently deleted. You can’t undo this action."
		) { [self] in
			let deleted: Void? = await session.change {
				try await session.backend.delete(CollectionItems(cards: cards.map(\.id)))
			}
			guard deleted != nil else { return }
			for card in cards { session.discardText(of: card.id) }
			session.messages.show(Message("Deleted " + Self.name(cards)))
		}
	}

	private static func name(_ cards: [any CardDetails]) -> AttributedString {
		guard cards.count == 1 else { return AttributedString(pluralize(cards.count, "card")) }
		return .name(cards[0].prompt.nonBlank ?? "Untitled card")
	}
}

extension Session {
	/// Says where something went, with a way to put it back.
	func showMoved(
		_ name: AttributedString, to destination: CardCollection.ID?,
		undo: @escaping () async throws -> Void
	) {
		let place =
			destination.map { AttributedString.name(collection($0)?.displayTitle ?? "Untitled") }
			?? AttributedString("the top level")
		messages.show(
			Message(
				"Moved " + name + " to " + place,
				button: .init(title: "Undo") { [self] in Task { await change(undo) } }))
	}
}
