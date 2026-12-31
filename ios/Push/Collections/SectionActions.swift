import UIKit

/// What a section's heading offers when it is held.
@MainActor
final class SectionActions {
	private let session: Session
	private weak var screen: CollectionViewController?

	init(session: Session, screen: CollectionViewController) {
		self.session = session
		self.screen = screen
	}

	func menu(for section: CardSection) -> UIMenu {
		UIMenu(children: [
			UIAction(title: "Rename", image: Icon.rename.image) { [weak screen] _ in
				screen?.editSections(.renaming(section.id))
			},
			UIAction(title: "Move", image: Icon.move.image) { [self] _ in move(section) },
			UIAction(title: "Convert to subcollection", image: Icon.collections.image) {
				[self] _ in convert(section)
			},
			UIMenu(
				options: .displayInline,
				children: [
					UIAction(title: "Delete", image: Icon.delete.image, attributes: .destructive) {
						[session, weak screen] _ in
						guard let screen else { return }
						Self.delete(section, session: session, from: screen)
					}
				]),
		])
	}

	private func move(_ section: CardSection) {
		guard let screen else { return }
		CollectionPicker.present(
			from: screen, title: "Move “\(section.displayTitle.shortened)”",
			current: section.collectionID, session: session
		) { [session] destination in
			guard let destination else { return }
			Task {
				let moved: Void? = await session.change {
					try await session.backend.move(
						CollectionItems(sections: [section.id]), to: destination)
				}
				guard moved != nil else { return }
				session.showMoved(.name(section.displayTitle), to: destination) {
					try await session.backend.restorePlaces(sections: [section], cards: [])
				}
			}
		}
	}

	private func convert(_ section: CardSection) {
		Task {
			let id = await session.change {
				try await session.backend.convertSectionToCollection(section.id)
			}
			guard let id else { return }
			session.messages.show(
				Message(
					"Converted " + .name(section.displayTitle) + " to a subcollection",
					button: .init(title: "Open") { [session, weak screen] in
						screen?.show(
							CollectionViewController(collection: id, session: session),
							sender: screen)
					}))
		}
	}

	static func delete(
		_ section: CardSection, session: Session, from screen: UIViewController
	) {
		screen.confirm(
			"Delete “\(section.displayTitle.shortened)”?",
			"This section and all its cards will be permanently deleted. You can’t undo this action."
		) {
			let deleted: Void? = await session.change {
				try await session.backend.delete(CollectionItems(sections: [section.id]))
			}
			guard deleted != nil else { return }
			session.discardName(of: section.id)
			session.messages.show(Message("Deleted " + .name(section.displayTitle)))
		}
	}
}
