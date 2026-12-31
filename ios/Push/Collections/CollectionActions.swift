import UIKit

/// Making, moving and deleting collections, from the list or their own page.
@MainActor
final class CollectionActions {
	private let session: Session
	private weak var screen: UIViewController?
	private var isCreating = false

	init(session: Session, screen: UIViewController) {
		self.session = session
		self.screen = screen
	}

	/// Makes a collection and opens it, ready for its title.
	func create(in parent: CardCollection.ID?) {
		// A double tap makes one.
		guard !isCreating else { return }
		isCreating = true
		Task {
			let id = await session.change { try await session.backend.createCollection(in: parent) }
			isCreating = false
			guard let id, let screen else { return }
			screen.show(
				CollectionViewController(collection: id, session: session, isNaming: true),
				sender: screen)
		}
	}

	func rename(_ collection: CardCollection) {
		guard let screen else { return }
		screen.show(
			CollectionViewController(collection: collection.id, session: session, isNaming: true),
			sender: screen)
	}

	func move(_ collection: CardCollection) {
		guard let screen else { return }
		CollectionPicker.present(
			from: screen, title: "Move “\(collection.displayTitle.shortened)”",
			current: collection.parentID, movedCollection: collection.id, session: session
		) { [session] parent in
			Task {
				let moved: Void? = await session.change {
					try await session.backend.moveCollection(collection.id, to: parent)
				}
				guard moved != nil else { return }
				session.showMoved(.name(collection.displayTitle), to: parent) {
					try await session.backend.moveCollection(collection.id, to: collection.parentID)
				}
			}
		}
	}

	func delete(_ collection: CardCollection) {
		screen?.confirm(
			"Delete “\(collection.displayTitle.shortened)”?",
			"This collection and all its cards will be permanently deleted. You can’t undo this action."
		) { [session] in
			let deleted: Void? = await session.change {
				try await session.backend.deleteCollection(collection.id)
			}
			guard deleted != nil else { return }
			let name = collection.title.nonBlank ?? "Untitled collection"
			session.messages.show(Message("Deleted " + .name(name)))
		}
	}
}
