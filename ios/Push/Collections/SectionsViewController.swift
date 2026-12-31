import UIKit

/// A sheet for adding, renaming and reordering a collection's sections.
final class SectionsViewController: UICollectionViewController {
	enum Start {
		case browsing
		case adding
		case renaming(CardSection.ID)
	}

	private enum Item: Hashable {
		case section(CardSection.ID)
		/// The new section being named, which isn't saved yet.
		case draft
		case add
	}

	private let collection: CardCollection.ID
	private let session: Session
	private let page: CollectionPage
	private var isAdding = false
	/// Dragged sections still being saved where they were dropped.
	private var movesInProgress = 0
	var onRename: (() -> Void)?
	/// The row to put the cursor in once it is on screen.
	private var focus: Item?
	private lazy var dataSource = makeDataSource()

	init(
		collection: CardCollection.ID, page: CollectionPage, session: Session, start: Start
	) {
		self.collection = collection
		self.session = session
		self.page = page
		super.init(collectionViewLayout: UICollectionViewFlowLayout())
		title = "Sections"
		switch start {
		case .browsing: break
		case .adding:
			isAdding = true
			focus = .draft
		case .renaming(let id): focus = .section(id)
		}
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		navigationItem.rightBarButtonItem = .done { [weak self] in
			self?.view.endEditing(true)
			self?.dismiss(animated: true)
		}
		collectionView.collectionViewLayout = .plainList(background: .sheet) {
			$0.trailingSwipeActionsConfigurationProvider = { [weak self] path in
				guard let self, case .section(let id) = dataSource.itemIdentifier(for: path),
					let section = page.sections.value?.first(where: { $0.id == id })
				else { return nil }
				return .delete { [weak self] in self?.delete(section) }
			}
		}
		collectionView.keyboardDismissMode = .interactive
	}

	override func updateProperties() {
		super.updateProperties()
		apply()
	}

	override func viewDidAppear(_ animated: Bool) {
		super.viewDidAppear(animated)
		focusIfNeeded()
	}

	private func apply() {
		let items = (page.sections.value ?? []).inOrder().map { Item.section($0.id) }
		guard movesInProgress == 0 else { return }
		var snapshot = NSDiffableDataSourceSnapshot<Int, Item>()
		snapshot.appendSections([0])
		snapshot.appendItems(items + [isAdding ? .draft : .add])
		snapshot.reconfigureItems(items)
		dataSource.apply(snapshot, animatingDifferences: view.window != nil) { [weak self] in
			self?.focusIfNeeded()
		}
	}

	private func focusIfNeeded() {
		guard let focus, view.window != nil, let position = dataSource.indexPath(for: focus) else {
			return
		}
		collectionView.scrollToItem(at: position, at: .centeredVertically, animated: false)
		collectionView.layoutIfNeeded()
		guard let cell = collectionView.cellForItem(at: position) as? SectionRowCell else { return }
		self.focus = nil
		cell.field.becomeFirstResponder()
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Int, Item> {
		let row = UICollectionView.CellRegistration<SectionRowCell, Item> {
			[weak self] cell, _, item in
			guard let self else { return }
			if case .section(let id) = item,
				let section = page.sections.value?.first(where: { $0.id == id })
			{
				let count = (page.cards.value ?? []).count { $0.sectionID == id }
				cell.show(session.name(of: section), count: count) { [weak self] in
					self?.rename(section, to: $0)
				}
			} else {
				cell.show("", count: nil) { [weak self] in self?.add($0) }
			}
		}
		let add = UICollectionView.CellRegistration<AddRowCell, Item> { cell, _, _ in
			cell.show("New section")
		}
		let source = UICollectionViewDiffableDataSource<Int, Item>(collectionView: collectionView) {
			$2 == .add
				? $0.dequeueConfiguredReusableCell(using: add, for: $1, item: $2)
				: $0.dequeueConfiguredReusableCell(using: row, for: $1, item: $2)
		}
		source.reorderingHandlers.canReorderItem = { if case .section = $0 { true } else { false } }
		source.reorderingHandlers.didReorder = { [weak self] in
			self?.moved(
				from: $0.initialSnapshot.itemIdentifiers, to: $0.finalSnapshot.itemIdentifiers)
		}
		return source
	}

	override func collectionView(
		_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath
	) -> Bool { dataSource.itemIdentifier(for: indexPath) == .add }

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		collectionView.deselectItem(at: indexPath, animated: true)
		isAdding = true
		focus = .draft
		apply()
	}

	override func collectionView(
		_ collectionView: UICollectionView,
		targetIndexPathForMoveOfItemFromOriginalIndexPath original: IndexPath,
		atCurrentIndexPath current: IndexPath, toProposedIndexPath proposed: IndexPath
	) -> IndexPath {
		// The row that adds a section stays last.
		IndexPath(
			item: min(proposed.item, max(0, (page.sections.value?.count ?? 1) - 1)), section: 0)
	}

	// MARK: Changes

	private func rename(_ section: CardSection, to title: String) {
		// A section keeps its name rather than losing it.
		guard title.nonBlank != nil else { return apply() }
		session.nameSaver(for: section).pick(title)
		onRename?()
	}

	private func add(_ title: String) {
		guard isAdding else { return }
		guard let title = title.nonBlank else {
			isAdding = false
			return apply()
		}
		Task {
			let last = (page.sections.value ?? []).inOrder().last?.id
			let created = await session.change {
				try await session.backend.createSection(title: title, in: collection, after: last)
			}
			// Keeps the name in its row if it couldn't be saved.
			guard created != nil else { return }
			isAdding = false
			apply()
		}
	}

	private func delete(_ section: CardSection) {
		// The name on screen may still be saving.
		var section = section
		if let path = dataSource.indexPath(for: .section(section.id)),
			let row = collectionView.cellForItem(at: path) as? SectionRowCell,
			let name = row.field.text?.nonBlank
		{
			section.title = name
		}
		// Saves a name being typed, while there is still a section to save it to.
		view.endEditing(true)
		SectionActions.delete(section, session: session, from: self)
	}

	private func moved(from old: [Item], to new: [Item]) {
		guard let moved = Self.movedItem(from: old, to: new), case .section(let id) = moved,
			let index = new.firstIndex(of: moved)
		else { return }
		var previous: CardSection.ID?
		if index > 0, case .section(let above) = new[index - 1] { previous = above }
		movesInProgress += 1
		Task {
			let saved: Void? = await session.change {
				try await session.backend.moveSection(id, after: previous)
			}
			// The new order arrives just after the answer.
			if saved != nil { try? await Task.sleep(for: .milliseconds(500)) }
			movesInProgress -= 1
			apply()
		}
	}

	/// The one item whose removal makes the two orders the same.
	private static func movedItem(from old: [Item], to new: [Item]) -> Item? {
		new.difference(from: old).inferringMoves().compactMap {
			if case .insert(_, let item, .some) = $0 { item } else { nil }
		}.first
	}
}

private final class SectionRowCell: ListCell, UITextFieldDelegate {
	let field = UITextField()
	private let count = UILabel(font: .text(.subheadline), color: .textSecondary)
	private var onDone: ((String) -> Void)?

	override init(frame: CGRect) {
		super.init(frame: frame)
		field.font = .text(.body)
		field.adjustsFontForContentSizeCategory = true
		field.tintColor = .brand
		field.placeholder = "Section name"
		field.returnKeyType = .done
		field.delegate = self
		field.accessibilityLabel = "Section name"
		field.accessibilityIdentifier = "sectionName"
		count.setContentHuggingPriority(.required, for: .horizontal)
		let row = UIStackView(.horizontal, spacing: 12, alignment: .center, [field, count])
		contentView.addFilling(row, insets: .init(top: 0, leading: 20, bottom: 0, trailing: 8))
		field.heightAnchor.constraint(greaterThanOrEqualToConstant: 52).isActive = true
		separatorLayoutGuide.leadingAnchor.constraint(equalTo: field.leadingAnchor).isActive = true
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	/// `count` is nil for a section that isn't saved yet.
	func show(_ title: String, count: Int?, onDone: @escaping (String) -> Void) {
		self.onDone = onDone
		if !field.isFirstResponder { field.text = title }
		self.count.text = count.map(String.init)
		self.count.accessibilityLabel = count.map { pluralize($0, "card") }
		accessories =
			count == nil ? [] : [.reorder(displayed: .always, options: .init(tintColor: .faint))]
	}

	func textFieldShouldReturn(_ textField: UITextField) -> Bool {
		textField.resignFirstResponder()
		return true
	}

	func textFieldDidEndEditing(_ textField: UITextField) { onDone?(textField.text ?? "") }
}
