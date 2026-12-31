import UIKit

/// The Collections tab: every collection, inside the ones they are in.
final class CollectionsViewController: UICollectionViewController {
	private static let expandedKey = "expandedCollections"

	private let session: Session
	private lazy var actions = CollectionActions(session: session, screen: self)
	private var rows: [CardCollection.ID: CollectionTree.Row] = [:]
	private lazy var dataSource = makeDataSource()

	private var expanded: Set<CardCollection.ID> {
		didSet {
			UserDefaults.standard.set(expanded.map(\.rawValue), forKey: Self.expandedKey)
		}
	}

	init(session: Session) {
		self.session = session
		let saved = UserDefaults.standard.stringArray(forKey: Self.expandedKey) ?? []
		expanded = Set(saved.map(CardCollection.ID.init(_:)))
		super.init(collectionViewLayout: UICollectionViewFlowLayout())
		title = "Collections"
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		collectionView.collectionViewLayout = .plainList {
			$0.trailingSwipeActionsConfigurationProvider = { [weak self] path in
				guard let self, let id = dataSource.itemIdentifier(for: path),
					let collection = session.collection(id)
				else { return nil }
				return .delete { [actions] in actions.delete(collection) }
			}
		}
		let add = UIBarButtonItem(
			image: Icon.add.image,
			primaryAction: UIAction { [weak self] _ in self?.actions.create(in: nil) })
		add.image = Icon.add.image
		add.accessibilityLabel = "New collection"
		navigationItem.rightBarButtonItems = [.profile(session: session, screen: self), add]
		navigationItem.largeTitleDisplayMode = .always
	}

	override func updateProperties() {
		super.updateProperties()
		var content = UIContentUnavailableConfiguration.waiting(
			for: session.collections, "collections", connection: session.connection)
		if session.collections.value?.isEmpty == true {
			content = .note("No collections yet.", button: "New collection") { [weak self] in
				self?.actions.create(in: nil)
			}
		}
		contentUnavailableConfiguration = content
		apply(animated: view.window != nil)
	}

	private func apply(animated: Bool) {
		let latest = CollectionTree(session.collections.value ?? []).rows(expanded: expanded)
		rows = Dictionary(uniqueKeysWithValues: latest.map { ($0.collection.id, $0) })
		var snapshot = NSDiffableDataSourceSnapshot<Int, CardCollection.ID>()
		snapshot.appendSections([0])
		snapshot.appendItems(latest.map(\.collection.id))
		snapshot.reconfigureItems(snapshot.itemIdentifiers)
		dataSource.apply(snapshot, animatingDifferences: animated)
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Int, CardCollection.ID> {
		let registration = UICollectionView.CellRegistration<
			CollectionRowCell, CardCollection.ID
		> { [weak self] cell, _, id in
			guard let self, let row = rows[id] else { return }
			let modified = CalendarDate(
				Date(timeIntervalSince1970: row.collection.modifiedAt / 1000))
			cell.show(
				title: row.collection.displayTitle,
				subtitle:
					"\(modified.shortText(today: session.today)) · \(pluralize(row.collection.totalCardCount, "card"))",
				depth: row.depth, isExpanded: row.hasChildren ? expanded.contains(id) : nil)
			cell.onToggle = { [weak self] in
				self?.expanded.formSymmetricDifference([id])
				self?.apply(animated: true)
			}
		}
		return UICollectionViewDiffableDataSource(collectionView: collectionView) {
			$0.dequeueConfiguredReusableCell(using: registration, for: $1, item: $2)
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		collectionView.deselectItem(at: indexPath, animated: true)
		guard let id = dataSource.itemIdentifier(for: indexPath) else { return }
		show(CollectionViewController(collection: id, session: session), sender: self)
	}

	override func collectionView(
		_ collectionView: UICollectionView,
		contextMenuConfigurationForItemsAt indexPaths: [IndexPath], point: CGPoint
	) -> UIContextMenuConfiguration? {
		guard let path = indexPaths.first, let id = dataSource.itemIdentifier(for: path),
			let collection = session.collection(id)
		else { return nil }
		return UIContextMenuConfiguration(identifier: path as NSIndexPath, previewProvider: nil) {
			[actions] _ in
			UIMenu(children: [
				UIAction(title: "New subcollection", image: Icon.add.image) { _ in
					actions.create(in: id)
				},
				UIAction(title: "Rename", image: Icon.rename.image) { _ in
					actions.rename(collection)
				},
				UIAction(title: "Move", image: Icon.move.image) { _ in actions.move(collection) },
				UIMenu(
					options: .displayInline,
					children: [
						UIAction(
							title: "Delete", image: Icon.delete.image, attributes: .destructive
						) { _ in actions.delete(collection) }
					]),
			])
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView,
		contextMenuConfiguration configuration: UIContextMenuConfiguration,
		highlightPreviewForItemAt indexPath: IndexPath
	) -> UITargetedPreview? { .row(in: collectionView, at: indexPath) }
}
