import UIKit

// Editing cards, the title and the description in place.
extension CollectionViewController {
	// MARK: Cards

	func select(_ id: Card.ID, in text: GrowingTextView, at point: CGPoint) {
		isEditingCard = true
		// Before the last card stops being edited, so that the keyboard stays up.
		text.allowsEditing = true
		text.becomeFirstResponder()
		text.placeCursor(at: point)
		switchSelection(to: id)
	}

	/// Selects a card without starting to edit it.
	private func reveal(_ id: Card.ID) {
		switchSelection(to: id)
		guard let position = dataSource.indexPath(for: .card(id)) else { return }
		collectionView.scrollToItem(at: position, at: .centeredVertically, animated: false)
	}

	private func switchSelection(to id: Card.ID) {
		if titleField != nil { stopNaming() }
		let previous = selectedCard
		if previous != id { finish(previous) }
		selectedCard = id
		reconfigure([previous, id])
		updateBar()
		collectionView.layoutIfNeeded()
	}

	func deselectCard() {
		guard let previous = selectedCard else { return }
		selectedCard = nil
		isEditingCard = false
		finish(previous)
		reconfigure([previous])
		updateBar()
	}

	func edit(_ id: Card.ID, to text: CardText) {
		guard let card = cardsByID[id] else { return }
		session.textSaver(for: card).edit(text)
		scrollToCursor()
	}

	/// Saves a card the user is done with, or deletes it if it is new and they
	/// left it blank.
	private func finish(_ id: Card.ID?) {
		// It isn't new to the user anymore, even if its row is still appearing.
		if arriving?.card == id { arriving = nil }
		guard let id, let card = cardsByID[id] else { return }
		if newCards.contains(id), session.text(of: card).isBlank {
			Task { await deleteBlankCard(id) }
		} else {
			newCards.remove(id)
			session.textSaver(for: card).saveNow()
		}
	}

	private func deleteBlankCard(_ id: Card.ID) async {
		if !session.connection.isOnline {
			session.messages.show(.offline("The blank card will go away once you’re back online."))
			await session.connection.waitUntilOnline()
			// It may have been filled in since, here or on another device. The
			// newest cards arrive a moment after the connection does.
			try? await Task.sleep(for: .seconds(2))
			guard let card = page.cards.value?.first(where: { $0.id == id }),
				session.text(of: card).isBlank, selectedCard != id
			else { return }
		}
		guard newCards.remove(id) != nil else { return }
		session.discardText(of: id)
		let deleted: Void? = await session.change {
			try await session.backend.delete(CollectionItems(cards: [id]))
		}
		if deleted == nil { newCards.insert(id) }
	}

	func addCard(in section: CardSection.ID?) {
		// A double tap makes one.
		guard !isAddingCard else { return }
		finishEditing()
		isAddingCard = true
		Task {
			let created = await session.change {
				try await session.backend.createCard(in: id, section: section)
			}
			isAddingCard = false
			guard let created else { return apply() }
			newCards.insert(created)
			// The user went on to something else before the card was made.
			guard view.window != nil, navigationController?.topViewController === self,
				!isChoosing
			else { return await deleteBlankCard(created) }
			arriving = (created, true)
			apply()
		}
	}

	/// Selects the card that was just added, or that this page was opened for.
	func selectArrivedCard() {
		guard let arriving, let position = dataSource.indexPath(for: .card(arriving.card)),
			view.window != nil || !arriving.isNew
		else { return }
		self.arriving = nil
		guard arriving.isNew else { return reveal(arriving.card) }

		if collectionView.cellForItem(at: position) == nil {
			collectionView.scrollToItem(at: position, at: .centeredVertically, animated: false)
			collectionView.layoutIfNeeded()
		}
		guard let cell = collectionView.cellForItem(at: position) as? CardCell else { return }
		select(arriving.card, in: cell.question, at: .zero)
	}

	private func scrollToCursor() {
		guard let selectedCard, let position = dataSource.indexPath(for: .card(selectedCard)),
			let cell = collectionView.cellForItem(at: position) as? CardCell,
			let text = [cell.question, cell.answer].first(where: \.isFirstResponder),
			let end = text.selectedTextRange?.end
		else { return }
		// Waits for the card to grow around what was typed.
		Task { [collectionView] in
			guard let collectionView else { return }
			let cursor = text.convert(text.caretRect(for: end), to: collectionView)
			let room = collectionView.bounds.inset(by: collectionView.adjustedContentInset).height
			// Shows the buttons under the card too, unless the card is too long.
			let isShort = cell.frame.height < room
			collectionView.scrollRectToVisible(
				isShort ? cell.frame : cursor.insetBy(dx: 0, dy: -24), animated: true)
		}
	}

	// MARK: Title and description

	func startNaming() {
		guard let collection = session.collection(id) else {
			// It was only just made. Name it as soon as it arrives.
			Task { [weak self, session, id] in
				for await isHere in Observations({ session.collection(id) != nil }) where isHere {
					self?.startNaming()
					return
				}
			}
			return
		}
		let field = TitleField()
		field.show(titleSaver.value(given: collection.title))
		field.onChange = { [weak self] in self?.titleSaver.edit($0) }
		field.onDone = { [weak self] in self?.finishEditing() }
		titleField = field
		updateBar()
		field.field.becomeFirstResponder()
		// After, so that the keyboard stays up.
		deselectCard()
	}

	func stopNaming() {
		guard let titleField else { return }
		self.titleField = nil
		titleField.field.resignFirstResponder()
		titleSaver.saveNow()
		updateBar()
		setNeedsUpdateProperties()
	}

	func finishEditing() {
		stopNaming()
		// First, or the card would close the keyboard without animating it.
		viewIfLoaded?.endEditing(true)
		deselectCard()
		if let arriving, arriving.isNew {
			self.arriving = nil
			Task { await deleteBlankCard(arriving.card) }
		}
	}

	func makeTitleSaver() -> EditSaver<String> {
		EditSaver(session.collection(id)?.title ?? "", session: session) {
			[id, backend = session.backend] in
			try await backend.updateCollection(id, title: $0, description: nil)
		}
	}

	func makeDescriptionSaver() -> EditSaver<String> {
		EditSaver(session.collection(id)?.description ?? "", session: session) {
			[id, backend = session.backend] in
			try await backend.updateCollection(id, title: nil, description: $0)
		}
	}
}
