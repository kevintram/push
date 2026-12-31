import UIKit

/// A sheet for choosing where to move something. It starts on where the thing
/// is now, and nothing moves until the user confirms.
final class CollectionPicker: UICollectionViewController {
	private enum Item: Hashable {
		case topLevel
		case collection(CollectionTree.Row)
	}

	private let session: Session
	/// The collection the thing is in, or nil at the top level.
	private let current: CardCollection.ID?
	private let movedCollection: CardCollection.ID?
	private let onMove: (CardCollection.ID?) -> Void

	private var selected: CardCollection.ID?
	private var expanded: Set<CardCollection.ID>
	private var query = ""
	private var hasScrolled = false
	private lazy var dataSource = makeDataSource()

	/// Give `movedCollection` when moving a collection, which can go to the top
	/// level but not into itself.
	private init(
		title: String, current: CardCollection.ID?, movedCollection: CardCollection.ID?,
		session: Session, onMove: @escaping (CardCollection.ID?) -> Void
	) {
		self.session = session
		self.current = current
		self.movedCollection = movedCollection
		self.onMove = onMove
		selected = current
		expanded = Set(current.flatMap(session.collection)?.path ?? [])
		super.init(collectionViewLayout: .plainList(background: .sheet))
		self.title = title
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	static func present(
		from screen: UIViewController, title: String, current: CardCollection.ID?,
		movedCollection: CardCollection.ID? = nil, session: Session,
		onMove: @escaping (CardCollection.ID?) -> Void
	) {
		let picker = CollectionPicker(
			title: title, current: current, movedCollection: movedCollection, session: session,
			onMove: onMove)
		screen.present(UINavigationController(rootViewController: picker), animated: true)
	}

	override func viewDidLoad() {
		super.viewDidLoad()
		view.tintColor = .brandText
		navigationItem.leftBarButtonItem = UIBarButtonItem(
			systemItem: .close,
			primaryAction: UIAction { [weak self] _ in self?.close() })
		navigationItem.rightBarButtonItem = .done("Move") { [weak self] in self?.finish() }

		let search = UISearchController()
		search.searchResultsUpdater = self
		search.obscuresBackgroundDuringPresentation = false
		search.hidesNavigationBarDuringPresentation = false
		search.searchBar.placeholder = "Search collections"
		navigationItem.searchController = search
		navigationItem.preferredSearchBarPlacement = .stacked
		navigationItem.hidesSearchBarWhenScrolling = false
		collectionView.keyboardDismissMode = .onDrag
	}

	override func updateProperties() {
		super.updateProperties()
		apply()
	}

	override func viewDidLayoutSubviews() {
		super.viewDidLayoutSubviews()
		guard !hasScrolled, view.window != nil, let current,
			let row = dataSource.snapshot().itemIdentifiers.first(where: {
				if case .collection(let row) = $0 { row.collection.id == current } else { false }
			}), let position = dataSource.indexPath(for: row)
		else { return }
		hasScrolled = true
		collectionView.scrollToItem(at: position, at: .centeredVertically, animated: false)
	}

	/// Closes the sheet. While searching, `dismiss` would only end the search.
	private func close() { presentingViewController?.dismiss(animated: true) }

	private func finish() {
		let destination = selected
		close()
		if destination != current { onMove(destination) }
	}

	private func apply(animated: Bool = false) {
		let collections = session.collections.value ?? []
		var items: [Item]
		if let query = query.nonBlank {
			items = collections.filter { $0.displayTitle.localizedStandardContains(query) }
				.map { .collection(.init(collection: $0, depth: 0, hasChildren: false)) }
		} else {
			items = CollectionTree(collections).rows(expanded: expanded).map(Item.collection)
			if movedCollection != nil { items.insert(.topLevel, at: 0) }
		}
		var snapshot = NSDiffableDataSourceSnapshot<Int, Item>()
		snapshot.appendSections([0])
		snapshot.appendItems(items)
		snapshot.reconfigureItems(items)
		dataSource.apply(snapshot, animatingDifferences: animated)
		contentUnavailableConfiguration =
			items.isEmpty && !query.isEmpty
			? UIContentUnavailableConfiguration.note("No results for “\(query)”.") : nil
	}

	private func canChoose(_ collection: CardCollection) -> Bool {
		guard let movedCollection else { return true }
		return collection.id != movedCollection && !collection.path.contains(movedCollection)
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Int, Item> {
		let registration = UICollectionView.CellRegistration<CollectionRowCell, Item> {
			[weak self] cell, _, item in
			guard let self else { return }
			switch item {
			case .topLevel:
				cell.show(title: "Top level", subtitle: nil, depth: 0, isExpanded: nil)
				cell.isEnabled = true
				cell.setChecked(selected == nil)
			case .collection(let row):
				let collection = row.collection
				let isSearching = !query.isEmpty
				let location = isSearching ? session.titles(to: collection.id).dropLast() : []
				cell.show(
					title: collection.displayTitle,
					subtitle: location.isEmpty ? nil : location.joined(separator: " / "),
					depth: row.depth,
					isExpanded: row.hasChildren ? expanded.contains(collection.id) : nil)
				cell.isEnabled = canChoose(collection)
				cell.setChecked(selected == collection.id)
				cell.onToggle = { [weak self] in
					self?.expanded.formSymmetricDifference([collection.id])
					self?.apply(animated: true)
				}
			}
		}
		return UICollectionViewDiffableDataSource(collectionView: collectionView) {
			$0.dequeueConfiguredReusableCell(using: registration, for: $1, item: $2)
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath
	) -> Bool {
		if case .collection(let row) = dataSource.itemIdentifier(for: indexPath) {
			return canChoose(row.collection)
		}
		return true
	}

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		collectionView.deselectItem(at: indexPath, animated: true)
		switch dataSource.itemIdentifier(for: indexPath) {
		case .topLevel: selected = nil
		case .collection(let row): selected = row.collection.id
		case nil: return
		}
		apply()
	}
}

extension CollectionPicker: UISearchResultsUpdating {
	func updateSearchResults(for searchController: UISearchController) {
		query = searchController.searchBar.text ?? ""
		apply()
	}
}

extension UIBarButtonItem {
	/// The filled check that finishes what the user is doing.
	static func done(_ label: String = "Done", action: @escaping () -> Void) -> UIBarButtonItem {
		let item = UIBarButtonItem(
			image: Icon.done.image, primaryAction: UIAction { _ in action() })
		item.image = Icon.done.image
		item.style = .prominent
		item.tintColor = .brand
		item.accessibilityLabel = label
		return item
	}
}
