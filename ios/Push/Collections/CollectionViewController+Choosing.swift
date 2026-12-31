import UIKit

// Choosing several cards to act on, and dragging one to another place.
extension CollectionViewController {
	func startChoosing() {
		finishEditing()
		isChoosing = true
		chosen = []
		collectionView.isEditing = true
		tabBarController?.setTabBarHidden(true, animated: true)

		if choiceBar.superview == nil {
			view.addSubview(choiceBar)
			choiceBar.translatesAutoresizingMaskIntoConstraints = false
			NSLayoutConstraint.activate([
				choiceBar.centerXAnchor.constraint(equalTo: view.centerXAnchor),
				choiceBar.leadingAnchor.constraint(
					greaterThanOrEqualTo: view.leadingAnchor, constant: 12),
				choiceBar.bottomAnchor.constraint(equalTo: view.bottomAnchor, constant: -21),
			])
			choiceBar.onPick = { [weak self] in self?.act($0) }
		}
		choiceBar.isHidden = false
		collectionView.contentInset.bottom = 80
		choosingChanged()
	}

	func stopChoosing() {
		isChoosing = false
		chosen = []
		collectionView.isEditing = false
		choiceBar.isHidden = true
		collectionView.contentInset.bottom = 0
		tabBarController?.setTabBarHidden(false, animated: true)
		choosingChanged()
		setNeedsUpdateProperties()
	}

	private func choosingChanged() {
		updateBar()
		apply()
		reconfigure(outline.cards.map(\.id))
		session.messages.screenChanged()
	}

	func choose(_ id: Card.ID, _ isChosen: Bool) {
		if isChosen { chosen.insert(id) } else { chosen.remove(id) }
		choicesChanged()
	}

	func chooseAll() {
		chosen = Set(outline.cards.map(\.id))
		for id in chosen {
			collectionView.selectItem(
				at: dataSource.indexPath(for: .card(id)), animated: false, scrollPosition: [])
		}
		choicesChanged()
	}

	func choicesChanged() {
		updateBar()
		choiceBar.show(outline.cards.filter { chosen.contains($0.id) })
		for cell in collectionView.visibleCells {
			guard let cell = cell as? CardCell, let path = collectionView.indexPath(for: cell),
				case .card(let id) = dataSource.itemIdentifier(for: path)
			else { continue }
			showNeighbors(of: id, in: cell)
		}
	}

	func showNeighbors(of id: Card.ID, in cell: CardCell) {
		guard isChoosing,
			let group = outline.groups.first(where: { $0.cards.contains { $0.id == id } }),
			let index = group.cards.firstIndex(where: { $0.id == id })
		else { return }
		cell.setNeighborsChosen(
			above: index > 0 && chosen.contains(group.cards[index - 1].id),
			below: index + 1 < group.cards.count && chosen.contains(group.cards[index + 1].id))
	}

	private func act(_ action: ChoiceBar.Action) {
		let cards = outline.cards.filter { chosen.contains($0.id) }
		guard !cards.isEmpty else { return }
		switch action {
		case .flag: Task { await cardActions.toggleFlagged(cards) }
		case .retire: Task { await cardActions.toggleRetired(cards) }
		case .move: cardActions.move(cards)
		case .delete: cardActions.delete(cards)
		}
	}

	// MARK: Dragging

	typealias Snapshot = NSDiffableDataSourceSnapshot<Group, Item>

	static func movedCard(from old: Snapshot, to new: Snapshot) -> Card.ID? {
		// A card in another section can still be in the same place in the list,
		// or look like its neighbor is the one that moved.
		let moved =
			new.itemIdentifiers.first {
				old.sectionIdentifier(containingItem: $0)
					!= new.sectionIdentifier(containingItem: $0)
			}
			?? new.itemIdentifiers.difference(from: old.itemIdentifiers).insertions.lazy
			.compactMap { if case .insert(_, let item, _) = $0 { item } else { nil } }.first
		return if case .card(let id) = moved { id } else { nil }
	}

	func cardMoved(_ change: NSDiffableDataSourceTransaction<Group, Item>) {
		guard let moved = Self.movedCard(from: change.initialSnapshot, to: change.finalSnapshot),
			let group = change.finalSnapshot.sectionIdentifier(containingItem: .card(moved))
		else { return }

		let line = change.finalSnapshot.itemIdentifiers(inSection: group).compactMap {
			if case .card(let id) = $0 { id } else { nil }
		}
		let previous = line.firstIndex(of: moved).flatMap { $0 > 0 ? line[$0 - 1] : nil }
		let section: CardSection.ID? = if case .section(let id) = group { id } else { nil }
		movesInProgress += 1
		Task {
			let saved: Void? = await session.change {
				try await session.backend.moveCard(moved, to: section, after: previous)
			}
			// The new order arrives just after the answer.
			if saved != nil { try? await Task.sleep(for: .milliseconds(500)) }
			movesInProgress -= 1
			apply()
		}
	}
}

/// What can be done with the chosen cards, in place of the tab bar.
final class ChoiceBar: UIVisualEffectView {
	enum Action: String, CaseIterable { case flag, retire, move, delete }

	var onPick: ((Action) -> Void)?
	private var buttons: [Action: UIButton] = [:]

	init() {
		super.init(effect: UIGlassEffect())
		cornerConfiguration = .capsule()
		let row = UIStackView(.horizontal)
		row.distribution = .fillEqually
		for action in Action.allCases {
			var configuration = UIButton.Configuration.plain()
			configuration.imagePlacement = .top
			configuration.imagePadding = 3
			configuration.baseForegroundColor = .textPrimary
			configuration.contentInsets = .init(top: 6, leading: 6, bottom: 6, trailing: 6)
			let button = UIButton(
				configuration: configuration,
				primaryAction: UIAction { [weak self] _ in self?.onPick?(action) })
			button.accessibilityIdentifier = "bulk-\(action.rawValue)"
			buttons[action] = button
			row.addArrangedSubview(button)
		}
		contentView.addFilling(row, insets: .init(top: 4, leading: 4, bottom: 4, trailing: 4))
		maximumContentSizeCategory = .extraExtraExtraLarge
		NSLayoutConstraint.activate([
			heightAnchor.constraint(greaterThanOrEqualToConstant: 62),
			widthAnchor.constraint(greaterThanOrEqualToConstant: 272),
		])
		show([])
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ cards: [Card]) {
		let isFlagged = !cards.isEmpty && cards.allSatisfy(\.isFlagged)
		let isRetired = !cards.isEmpty && cards.allSatisfy(\.isRetired)
		set(.flag, isFlagged ? "Unflag" : "Flag", CardActions.flagIcon(isFlagged))
		set(.retire, isRetired ? "Unretire" : "Retire", CardActions.retireIcon(isRetired))
		set(.move, "Move", Icon.move.image)
		set(.delete, "Delete", Icon.delete.image)
		for view in buttons.values { view.isEnabled = !cards.isEmpty }
	}

	private func set(_ action: Action, _ title: String, _ image: UIImage) {
		buttons[action]?.configuration?.image = image
		buttons[action]?.configuration?.attributedTitle = AttributedString(
			title,
			attributes: AttributeContainer([
				.font: UIFontMetrics(forTextStyle: .caption2).scaledFont(
					for: .systemFont(ofSize: 11, weight: .medium))
			]))
	}
}
