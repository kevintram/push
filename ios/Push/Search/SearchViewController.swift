import UIKit

/// The Search tab: collections and cards that match some text.
final class SearchViewController: UICollectionViewController {
	private enum Group: Hashable { case collections, cards }
	private enum Item: Hashable {
		case collection(CardCollection.ID)
		case card(Card.ID)
	}

	/// More cards than this are left to "View all".
	private static let cardLimit = 3

	private let session: Session
	private let model: SearchModel
	private var results: SearchModel.Results?
	/// The search whose results are on screen.
	private var shownQuery: String?
	private lazy var dataSource = makeDataSource()

	init(session: Session) {
		self.session = session
		model = SearchModel(backend: session.backend)
		super.init(collectionViewLayout: UICollectionViewFlowLayout())
		title = "Search"
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		// The layout only colors its sections, and there are none without results.
		collectionView.backgroundColor = .surface
		let actions = CardActions(session: session, screen: self)
		collectionView.collectionViewLayout = .plainList {
			$0.headerMode = .supplementary
			$0.headerTopPadding = 0
			$0.trailingSwipeActionsConfigurationProvider = { [weak self] in
				guard let self, case .card(let id) = dataSource.itemIdentifier(for: $0) else {
					return nil
				}
				return results?.cards.value?.first { $0.id == id }.map(actions.swipe)
			}
		}
		navigationItem.rightBarButtonItem = .profile(session: session, screen: self)
		navigationItem.largeTitleDisplayMode = .always

		let search = UISearchController()
		search.searchResultsUpdater = self
		search.obscuresBackgroundDuringPresentation = false
		search.searchBar.placeholder = "Search"
		navigationItem.searchController = search
		navigationItem.preferredSearchBarPlacement = .stacked
		navigationItem.hidesSearchBarWhenScrolling = false
		collectionView.keyboardDismissMode = .onDrag
	}

	override func updateProperties() {
		super.updateProperties()
		results = model.shown
		contentUnavailableConfiguration = content(for: results)

		var snapshot = NSDiffableDataSourceSnapshot<Group, Item>()
		if let results, results.isLoaded {
			let collections = results.collections.value ?? []
			let cards = results.cards.value ?? []
			if !collections.isEmpty {
				snapshot.appendSections([.collections])
				snapshot.appendItems(collections.map { .collection($0.id) })
			}
			if !cards.isEmpty {
				snapshot.appendSections([.cards])
				snapshot.appendItems(cards.prefix(Self.cardLimit).map { .card($0.id) })
			}
			snapshot.reconfigureItems(snapshot.itemIdentifiers)
		}
		// Rows leave the results smoothly, but a new search replaces them at once.
		let isSameSearch = results?.query == shownQuery
		shownQuery = results?.query
		dataSource.apply(snapshot, animatingDifferences: isSameSearch && view.window != nil)
		updateHeadings()
	}

	/// Headings aren't items, so they don't update with them.
	private func updateHeadings() {
		let kind = UICollectionView.elementKindSectionHeader
		for path in collectionView.indexPathsForVisibleSupplementaryElements(ofKind: kind) {
			let view = collectionView.supplementaryView(forElementKind: kind, at: path)
			if let view = view as? ResultsHeadingView { show(view, at: path.section) }
		}
	}

	private func content(for results: SearchModel.Results?) -> UIContentUnavailableConfiguration? {
		guard let results else { return .note("Search collections and cards") }
		guard results.isLoaded else {
			if !session.connection.isOnline {
				return .offline("Search will work when you’re back online.")
			}
			return .waiting(for: results.collections, "results", connection: session.connection)
				?? .waiting(for: results.cards, "results", connection: session.connection)
		}
		let isEmpty = results.collections.value!.isEmpty && results.cards.value!.isEmpty
		return isEmpty ? .note("No results for “\(results.query)”.") : nil
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Group, Item> {
		let collection = UICollectionView.CellRegistration<CollectionResultCell, Item> {
			[weak self] cell, _, item in
			guard case .collection(let id) = item,
				let result = self?.results?.collections.value?.first(where: { $0.id == id })
			else { return }
			cell.show(result)
		}
		let card = UICollectionView.CellRegistration<CardSummaryCell, Item> {
			[weak self] cell, _, item in
			guard let self, case .card(let id) = item,
				let result = results?.cards.value?.first(where: { $0.id == id })
			else { return }
			cell.show(result, today: session.today)
		}
		let source = UICollectionViewDiffableDataSource<Group, Item>(collectionView: collectionView)
		{
			if case .card = $2 {
				$0.dequeueConfiguredReusableCell(using: card, for: $1, item: $2)
			} else {
				$0.dequeueConfiguredReusableCell(using: collection, for: $1, item: $2)
			}
		}
		let heading = UICollectionView.SupplementaryRegistration<ResultsHeadingView>(
			elementKind: UICollectionView.elementKindSectionHeader
		) { [weak self] view, _, path in self?.show(view, at: path.section) }
		source.supplementaryViewProvider = {
			$0.dequeueConfiguredReusableSupplementary(using: heading, for: $2)
		}
		return source
	}

	private func show(_ heading: ResultsHeadingView, at index: Int) {
		guard let results else { return }
		if dataSource.sectionIdentifier(for: index) == .collections {
			heading.show("Collections (\(results.collections.value?.count ?? 0))", onViewAll: nil)
		} else {
			let count = results.cards.value?.count ?? 0
			heading.show(
				"Cards (\(count))",
				onViewAll: count > Self.cardLimit ? { [weak self] in self?.viewAll(results) } : nil)
		}
	}

	private func viewAll(_ results: SearchModel.Results) {
		view.window?.endEditing(true)
		show(CardResultsViewController(results: results, session: session), sender: self)
	}

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		collectionView.deselectItem(at: indexPath, animated: true)
		view.window?.endEditing(true)
		switch dataSource.itemIdentifier(for: indexPath) {
		case .collection(let id):
			show(CollectionViewController(collection: id, session: session), sender: self)
		case .card(let id):
			guard let card = results?.cards.value?.first(where: { $0.id == id }) else { return }
			show(
				CollectionViewController(
					collection: card.collectionID, session: session, selecting: id),
				sender: self)
		case nil: return
		}
	}
}

extension SearchViewController: UISearchResultsUpdating {
	func updateSearchResults(for searchController: UISearchController) {
		model.search(searchController.searchBar.text ?? "")
	}
}

extension CardSummaryCell {
	fileprivate func show(_ result: CardSearchResult, today: CalendarDate) {
		show(
			result, prompt: result.prompt, answer: result.answer, location: result.location,
			today: today)
	}
}

extension CardSearchResult {
	var location: String { pathText(pathTitles) }
}

private final class CollectionResultCell: ListCell {
	private let location = UILabel(font: .text(.footnote), color: .textSecondary, lines: 1)
	private let title = UILabel(font: .text(.body))
	private let detail = UILabel(font: .text(.body), color: .textSecondary, lines: 1)

	override init(frame: CGRect) {
		super.init(frame: frame)
		let lines = UIStackView(.vertical, spacing: 3, [location, title, detail])
		contentView.addFilling(lines, insets: .init(top: 11, leading: 20, bottom: 11, trailing: 20))
		separatorLayoutGuide.leadingAnchor.constraint(equalTo: lines.leadingAnchor).isActive = true
		isAccessibilityElement = true
		accessibilityTraits = .button
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ result: CollectionSearchResult) {
		let path = pathText(result.pathTitles)
		location.text = path
		location.isHidden = path.isEmpty
		title.text = result.title.nonBlank ?? "Untitled"
		detail.text = result.description
		detail.isHidden = result.description.nonBlank == nil
		accessibilityLabel = [location.text?.nonBlank, title.text, detail.text?.nonBlank]
			.compactMap(\.self).joined(separator: ", ")
	}
}

private final class ResultsHeadingView: UICollectionViewListCell {
	private let title = UILabel(font: .text(.title2, .bold))
	private let viewAll = UIButton(configuration: .plain())
	private var onViewAll: (() -> Void)?

	override init(frame: CGRect) {
		super.init(frame: frame)
		var background = UIBackgroundConfiguration.clear()
		background.backgroundColor = .surface
		backgroundConfiguration = background
		title.accessibilityTraits = .header
		viewAll.configuration?.attributedTitle = AttributedString(
			"View all", attributes: AttributeContainer([.font: UIFont.text(.body)]))
		viewAll.configuration?.baseForegroundColor = .brandText
		viewAll.configuration?.contentInsets = .init(top: 11, leading: 8, bottom: 11, trailing: 0)
		viewAll.accessibilityLabel = "View all cards"
		viewAll.addAction(
			UIAction { [weak self] _ in self?.onViewAll?() }, for: .primaryActionTriggered)
		let row = UIStackView(
			.horizontal, spacing: 8, alignment: .center, [title, UIView(), viewAll])
		contentView.addFilling(row, insets: .init(top: 8, leading: 20, bottom: 0, trailing: 20))
		row.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ text: String, onViewAll: (() -> Void)?) {
		title.text = text
		self.onViewAll = onViewAll
		viewAll.isHidden = onViewAll == nil
	}
}

/// Every card that matches a search.
final class CardResultsViewController: UICollectionViewController {
	private let results: SearchModel.Results
	private let session: Session
	private lazy var dataSource = makeDataSource()

	init(results: SearchModel.Results, session: Session) {
		self.results = results
		self.session = session
		super.init(collectionViewLayout: UICollectionViewFlowLayout())
		title = "Cards"
		navigationItem.largeTitleDisplayMode = .never
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		let actions = CardActions(session: session, screen: self)
		collectionView.collectionViewLayout = .plainList {
			$0.trailingSwipeActionsConfigurationProvider = { [weak self] in
				guard let self, let id = dataSource.itemIdentifier(for: $0) else { return nil }
				return results.cards.value?.first { $0.id == id }.map(actions.swipe)
			}
		}
	}

	override func updateProperties() {
		super.updateProperties()
		let cards = results.cards.value ?? []
		navigationItem.subtitle = "\(pluralize(cards.count, "result")) for “\(results.query)”"
		var snapshot = NSDiffableDataSourceSnapshot<Int, Card.ID>()
		snapshot.appendSections([0])
		snapshot.appendItems(cards.map(\.id))
		snapshot.reconfigureItems(snapshot.itemIdentifiers)
		dataSource.apply(snapshot, animatingDifferences: view.window != nil)
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Int, Card.ID> {
		let registration = UICollectionView.CellRegistration<CardSummaryCell, Card.ID> {
			[weak self] cell, _, id in
			guard let self, let card = results.cards.value?.first(where: { $0.id == id })
			else { return }
			cell.show(card, today: session.today)
		}
		return UICollectionViewDiffableDataSource(collectionView: collectionView) {
			$0.dequeueConfiguredReusableCell(using: registration, for: $1, item: $2)
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		collectionView.deselectItem(at: indexPath, animated: true)
		guard let id = dataSource.itemIdentifier(for: indexPath),
			let card = results.cards.value?.first(where: { $0.id == id })
		else { return }
		show(
			CollectionViewController(
				collection: card.collectionID, session: session, selecting: card.id),
			sender: self)
	}
}
