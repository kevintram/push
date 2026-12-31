import UIKit

/// A collection's page: its description, the collections inside it, and its
/// cards by section. Cards are added and edited where they are.
final class CollectionViewController: UICollectionViewController {
	enum Group: Hashable {
		case top
		case section(CardSection.ID)
	}

	enum Item: Hashable {
		case description
		case subcollections
		case card(Card.ID)
		case newCard(CardSection.ID?)
		/// Stands in for the cards of an empty section, to give cards being
		/// dragged somewhere to go.
		case empty(CardSection.ID)
	}

	let id: CardCollection.ID
	let session: Session
	let page: CollectionPage
	private(set) lazy var cardActions = CardActions(session: session, screen: self)
	private lazy var sectionActions = SectionActions(session: session, screen: self)
	private lazy var collectionActions = CollectionActions(session: session, screen: self)
	private(set) lazy var dataSource = makeDataSource()

	private(set) var outline = CollectionOutline(sections: [], cards: [])
	private(set) var cardsByID: [Card.ID: Card] = [:]
	private var shownTexts: [Card.ID: CardText] = [:]
	/// The day that due dates were last shown for.
	private var shownDay: CalendarDate?
	/// Whether the collection has been seen, so that its absence means it was
	/// deleted and not that it is still on its way.
	private var hasAppeared = false
	/// Whether the cards have been shown.
	private var hasLoaded = false
	/// Whether loading has taken long enough to say so.
	private var isSlow = false

	private enum Bar { case browsing, editing, choosing }
	/// New buttons lose a tap in progress, so they are only made when this
	/// changes.
	private var shownBar: Bar?

	// Editing; see CollectionViewController+Editing.swift.
	var selectedCard: Card.ID?
	/// Whether the user is working on the selected card, not just shown it.
	var isEditingCard = false
	var isEditingDescription = false
	/// Cards made here, which go away again if they are left blank.
	var newCards: Set<Card.ID> = []
	/// Set while a new card is being made.
	var isAddingCard = false
	/// A card to select once it arrives, and whether to put the cursor in it.
	var arriving: (card: Card.ID, isNew: Bool)?
	private(set) lazy var cardButtons = CardButtons(
		session: session, screen: self, actions: cardActions)
	var titleField: TitleField?
	private var isNamingAtStart: Bool
	private(set) lazy var titleSaver = makeTitleSaver()
	private(set) lazy var descriptionSaver = makeDescriptionSaver()

	// Choosing several; see CollectionViewController+Choosing.swift.
	var isChoosing = false
	var chosen: Set<Card.ID> = []
	/// Dragged cards still being saved where they were dropped.
	var movesInProgress = 0
	private(set) lazy var choiceBar = ChoiceBar()

	init(
		collection id: CardCollection.ID, session: Session, selecting card: Card.ID? = nil,
		isNaming: Bool = false
	) {
		self.id = id
		self.session = session
		page = session.page(of: id)
		arriving = card.map { ($0, false) }
		isNamingAtStart = isNaming
		super.init(collectionViewLayout: UICollectionViewFlowLayout())
		collectionView.collectionViewLayout = makeLayout()
		navigationItem.largeTitleDisplayMode = .never
		title = session.collection(id)?.displayTitle
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		collectionView.backgroundColor = .surface
		collectionView.keyboardDismissMode = .interactive
		collectionView.allowsMultipleSelectionDuringEditing = true
		Task { [weak self] in
			try? await Task.sleep(for: .milliseconds(500))
			self?.isSlow = true
			self?.setNeedsUpdateProperties()
		}
	}

	override func viewDidAppear(_ animated: Bool) {
		super.viewDidAppear(animated)
		if isNamingAtStart {
			isNamingAtStart = false
			startNaming()
		}
	}

	override func viewWillDisappear(_ animated: Bool) {
		super.viewWillDisappear(animated)
		whenLeaving { [self] in
			finishEditing()
			if isChoosing { stopChoosing() }
		}
	}

	// MARK: Following the data

	override func updateProperties() {
		super.updateProperties()
		let collection = session.collection(id)
		if collection != nil {
			hasAppeared = true
		} else if hasAppeared, session.collections.value != nil {
			return leave()
		}
		if let collection {
			let title = titleSaver.value(given: collection.title)
			self.title = title.nonBlank ?? "Untitled"
		}

		let waiting =
			UIContentUnavailableConfiguration.waiting(
				for: page.cards, "cards", connection: session.connection)
			?? .waiting(for: page.sections, "cards", connection: session.connection)
		let isLoading = page.isLoading && session.connection.isOnline
		contentUnavailableConfiguration = isLoading && !isSlow ? nil : waiting
		updateBar()
		// The description and subcollections are often known before the cards.
		guard page.isLoaded || isLoading else {
			return dataSource.apply(.init(), animatingDifferences: false)
		}
		apply(animated: hasLoaded)
		hasLoaded = page.isLoaded
	}

	/// The collection was deleted, here or somewhere else.
	private func leave() {
		hasAppeared = false
		selectedCard = nil
		newCards = []
		guard let navigationController else { return }
		if presentedViewController != nil { dismiss(animated: false) }
		var screens = navigationController.viewControllers
		screens.removeAll { $0 === self }
		navigationController.setViewControllers(screens, animated: view.window != nil)
	}

	func apply(animated: Bool = true) {
		guard movesInProgress == 0, !isAddingCard || isChoosing else { return }
		// Cards alone would show up outside their sections.
		let latest = page.isLoaded ? page.cards.value ?? [] : []
		var sections = page.isLoaded ? page.sections.value ?? [] : []
		for index in sections.indices { sections[index].title = session.name(of: sections[index]) }
		outline = CollectionOutline(sections: sections, cards: latest)
		let previous = cardsByID
		cardsByID = Dictionary(uniqueKeysWithValues: latest.map { ($0.id, $0) })
		chosen.formIntersection(cardsByID.keys)
		if let selectedCard, cardsByID[selectedCard] == nil {
			self.selectedCard = nil
			isEditingCard = false
		}
		if let arriving, arriving.isNew, selectedCard == nil, cardsByID[arriving.card] != nil,
			view.window != nil
		{
			// It appears ready to type in.
			selectedCard = arriving.card
			isEditingCard = true
			updateBar()
		}

		let children = CollectionTree(session.collections.value ?? []).children(of: id)
		var snapshot = NSDiffableDataSourceSnapshot<Group, Item>()
		for group in outline.groups {
			var items: [Item] = []
			if group.section == nil {
				items.append(.description)
				if !children.isEmpty { items.append(.subcollections) }
			}
			items += group.cards.map { .card($0.id) }
			if !page.isLoaded {
				// There may be cards to come above it.
			} else if !isChoosing {
				items.append(.newCard(group.section?.id))
			} else if let section = group.section, group.cards.isEmpty {
				items.append(.empty(section.id))
			}
			let key = group.section.map { Group.section($0.id) } ?? .top
			snapshot.appendSections([key])
			snapshot.appendItems(items, toSection: key)
		}

		let old = dataSource.snapshot()
		let texts = cardsByID.mapValues { session.text(of: $0) }
		let isNewDay = shownDay != session.today
		let changed = latest.filter {
			isNewDay || previous[$0.id] != $0 || shownTexts[$0.id] != texts[$0.id]
		}
		shownTexts = texts
		shownDay = session.today
		let updated =
			changed.map { Item.card($0.id) } + [.description, .subcollections]
		snapshot.reconfigureItems(
			updated.filter {
				old.indexOfItem($0) != nil && snapshot.indexOfItem($0) != nil
			})
		dataSource.apply(snapshot, animatingDifferences: animated && view.window != nil) {
			// This can run before `apply` is done, and the list can't change again
			// until it is.
			[weak self] in Task { self?.selectArrivedCard() }
		}
		// A card this page was opened for is there from the start.
		if arriving?.isNew == false { selectArrivedCard() }
		updateHeadings()
		if isChoosing { choicesChanged() }
	}

	func reconfigure(_ cards: [Card.ID?]) {
		var snapshot = dataSource.snapshot()
		let items = Set(cards.compactMap(\.self)).map(Item.card)
			.filter { snapshot.indexOfItem($0) != nil }
		snapshot.reconfigureItems(items)
		dataSource.apply(snapshot, animatingDifferences: view.window != nil)
	}

	// MARK: Navigation bar

	func updateBar() {
		if navigationItem.titleView !== titleField { navigationItem.titleView = titleField }
		if isChoosing { title = "\(chosen.count) selected" }
		navigationItem.titleMenuProvider =
			isChoosing || titleField != nil ? nil : { [weak self] _ in self?.makeTitleMenu() }

		let isEditing = titleField != nil || isEditingCard || isEditingDescription
		let bar: Bar = isChoosing ? .choosing : isEditing ? .editing : .browsing
		guard bar != shownBar else { return }
		shownBar = bar
		navigationItem.leftBarButtonItem = nil
		navigationItem.pinnedTrailingGroup = nil
		switch bar {
		case .choosing:
			let selectAll = UIBarButtonItem(
				title: "Select all",
				primaryAction: UIAction { [weak self] _ in self?.chooseAll() })
			navigationItem.leftBarButtonItem = selectAll
			navigationItem.rightBarButtonItems = [
				.done { [weak self] in self?.stopChoosing() }
			]
		case .editing:
			navigationItem.rightBarButtonItems = [
				.done { [weak self] in self?.finishEditing() }
			]
		case .browsing:
			let add = UIBarButtonItem(image: Icon.add.image, menu: makeNewMenu())
			add.accessibilityLabel = "New"
			let more = UIBarButtonItem(image: Icon.more.image, menu: makeMoreMenu())
			more.accessibilityLabel = "Collection actions"
			navigationItem.rightBarButtonItems = nil
			// Pinned, or a long title would push them into a menu.
			navigationItem.pinnedTrailingGroup = .fixedGroup(items: [add, more])
		}
		navigationItem.hidesBackButton = isChoosing
	}

	private func makeNewMenu() -> UIMenu {
		UIMenu(children: [
			UIAction(title: "New section", image: Icon.newSection.image) { [weak self] _ in
				self?.editSections(.adding)
			},
			UIAction(title: "New subcollection", image: Icon.collections.image) { [weak self] _ in
				guard let self else { return }
				collectionActions.create(in: id)
			},
		])
	}

	private func makeMoreMenu() -> UIMenu {
		UIMenu(children: [
			UIAction(title: "Select cards", image: Icon.check.image) { [weak self] _ in
				self?.startChoosing()
			},
			UIAction(title: "Edit sections", image: Icon.editSections.image) { [weak self] _ in
				self?.editSections(.browsing)
			},
			UIAction(title: "Move", image: Icon.move.image) { [weak self] _ in
				guard let self, let collection = session.collection(id) else { return }
				collectionActions.move(collection)
			},
			UIMenu(
				options: .displayInline,
				children: [
					UIAction(title: "Delete", image: Icon.delete.image, attributes: .destructive) {
						[weak self] _ in
						guard let self, let collection = session.collection(id) else { return }
						collectionActions.delete(collection)
					}
				]),
		])
	}

	private func makeTitleMenu() -> UIMenu? {
		guard let collection = session.collection(id) else { return nil }
		let parents = collection.path.reversed().compactMap(session.collection).map { parent in
			UIAction(title: parent.displayTitle, image: Icon.collections.image) { [weak self] _ in
				self?.go(to: parent.id)
			}
		}
		let all = UIAction(title: "Collections", image: Icon.collections.image) { [weak self] _ in
			self?.go(to: nil)
		}
		return UIMenu(children: [
			UIMenu(
				title: pluralize(collection.totalCardCount, "card"), options: .displayInline,
				children: parents + [all]),
			UIMenu(
				options: .displayInline,
				children: [
					UIAction(title: "Rename", image: Icon.rename.image) { [weak self] _ in
						// The menu closes into the title, so that has to stay until it has.
						Task { self?.startNaming() }
					},
					UIAction(title: "Move", image: Icon.move.image) { [weak self] _ in
						self?.collectionActions.move(collection)
					},
				]),
		])
	}

	/// Goes up to a parent, or to the list of every collection.
	private func go(to parent: CardCollection.ID?) {
		guard let navigationController else { return }
		let screens = navigationController.viewControllers
		if let parent {
			let open = screens.last { ($0 as? CollectionViewController)?.id == parent }
			if let open {
				navigationController.popToViewController(open, animated: true)
			} else {
				show(CollectionViewController(collection: parent, session: session), sender: self)
			}
		} else if screens.first is CollectionsViewController {
			navigationController.popToRootViewController(animated: true)
		} else if let tabs = tabBarController {
			// Opened from Study or Search, which have no list to go back to.
			let tab = tabs.tabs[1]
			tabs.selectedTab = tab
			(tab.viewController as? UINavigationController)?.popToRootViewController(
				animated: false)
		}
	}

	func editSections(_ start: SectionsViewController.Start) {
		finishEditing()
		let sheet = SectionsViewController(
			collection: id, page: page, session: session, start: start)
		sheet.onRename = { [weak self] in self?.apply() }
		present(UINavigationController(rootViewController: sheet), animated: true)
	}

	// MARK: Rows

	private func makeLayout() -> UICollectionViewLayout {
		let layout = UICollectionViewCompositionalLayout { [weak self] index, environment in
			var list = UICollectionLayoutListConfiguration(appearance: .plain)
			list.backgroundColor = .surface
			list.separatorConfiguration = .hairline
			list.headerMode = index == 0 ? .none : .supplementary
			list.headerTopPadding = 0
			list.itemSeparatorHandler = { path, separator in
				var separator = separator
				if case .card = self?.dataSource.itemIdentifier(for: path),
					self?.isChoosing == false
				{
					separator.bottomSeparatorVisibility = .visible
				} else {
					separator.bottomSeparatorVisibility = .hidden
				}
				return separator
			}
			list.trailingSwipeActionsConfigurationProvider = { [weak self] in
				guard let self, let card = unselectedCard(at: $0) else { return nil }
				return cardActions.swipe(for: card)
			}
			let section = NSCollectionLayoutSection.list(
				using: list, layoutEnvironment: environment)
			section.contentInsets.bottom = 8
			return section
		}
		return layout
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Group, Item> {
		let description = UICollectionView.CellRegistration<DescriptionCell, Item> {
			[weak self] cell, _, _ in self?.show(cell)
		}
		let subcollections = UICollectionView.CellRegistration<SubcollectionsCell, Item> {
			[weak self] cell, _, _ in
			guard let self else { return }
			let children = CollectionTree(session.collections.value ?? []).children(of: id)
			cell.show(children) { [weak self] child in
				guard let self else { return }
				show(CollectionViewController(collection: child, session: session), sender: self)
			}
		}
		let card = UICollectionView.CellRegistration<CardCell, Item> {
			[weak self] cell, _, item in
			if case .card(let id) = item, let card = self?.cardsByID[id] {
				self?.show(card, in: cell)
			}
		}
		let newCard = UICollectionView.CellRegistration<AddRowCell, Item> { cell, _, _ in
			cell.show("New card")
			cell.accessibilityIdentifier = "newCard"
		}
		let empty = UICollectionView.CellRegistration<UICollectionViewListCell, Item> {
			cell, _, _ in
			var content = UIListContentConfiguration.cell()
			content.text = "No cards"
			content.textProperties.color = .textMuted
			content.textProperties.font = .text(.body)
			content.directionalLayoutMargins.leading = 58
			cell.contentConfiguration = content
			cell.backgroundConfiguration = .clear()
		}
		let source = UICollectionViewDiffableDataSource<Group, Item>(
			collectionView: collectionView
		) { list, path, item in
			switch item {
			case .description:
				list.dequeueConfiguredReusableCell(using: description, for: path, item: item)
			case .subcollections:
				list.dequeueConfiguredReusableCell(using: subcollections, for: path, item: item)
			case .card:
				list.dequeueConfiguredReusableCell(using: card, for: path, item: item)
			case .newCard:
				list.dequeueConfiguredReusableCell(using: newCard, for: path, item: item)
			case .empty:
				list.dequeueConfiguredReusableCell(using: empty, for: path, item: item)
			}
		}

		let heading = UICollectionView.SupplementaryRegistration<SectionHeadingView>(
			elementKind: UICollectionView.elementKindSectionHeader
		) { [weak self] view, _, path in self?.show(view, at: path.section) }
		source.supplementaryViewProvider = { list, _, path in
			list.dequeueConfiguredReusableSupplementary(using: heading, for: path)
		}
		source.reorderingHandlers.canReorderItem = { if case .card = $0 { true } else { false } }
		source.reorderingHandlers.didReorder = { [weak self] in self?.cardMoved($0) }
		return source
	}

	private func show(_ cell: DescriptionCell) {
		let text = descriptionSaver.value(given: session.collection(id)?.description ?? "")
		if !cell.text.isFirstResponder { cell.text.show(text) }
		cell.text.isEditable = !isChoosing
		cell.text.isUserInteractionEnabled = !isChoosing
		cell.text.onChange = { [weak self] in self?.descriptionSaver.edit($0) }
		cell.text.onBeginEditing = { [weak self] in
			guard let self else { return }
			if titleField != nil { stopNaming() }
			deselectCard()
			isEditingDescription = true
			updateBar()
		}
		cell.text.onEndEditing = { [weak self] in
			guard let self else { return }
			descriptionSaver.saveNow()
			isEditingDescription = false
			updateBar()
		}
	}

	private func show(_ card: Card, in cell: CardCell) {
		let isSelected = selectedCard == card.id
		if isSelected { cardButtons.show(card) }
		cell.show(
			card, text: session.text(of: card), today: session.today,
			buttons: isSelected ? cardButtons : nil, isChoosing: isChoosing,
			handlers: CardCell.Handlers(
				onTap: { [weak self] in self?.select(card.id, in: $0, at: $1) },
				onBeginEditing: { [weak self] in
					guard let self, !isEditingCard else { return }
					isEditingCard = true
					updateBar()
				},
				onEdit: { [weak self] in self?.edit(card.id, to: $0) },
				returnGoesToAnswer: { [weak self] in self?.newCards.contains(card.id) ?? false }))
		cell.accessories = [
			.multiselect(displayed: .whenEditing),
			.reorder(
				displayed: .whenEditing,
				options: .init(tintColor: .faint, showsVerticalSeparator: false)
			),
		]
		showNeighbors(of: card.id, in: cell)
	}

	private func show(_ heading: SectionHeadingView, at index: Int) {
		guard outline.groups.indices.contains(index), let section = outline.groups[index].section
		else { return }
		heading.makeMenu =
			isChoosing ? nil : { [sectionActions] in sectionActions.menu(for: section) }
		heading.onAdd = { [weak self] in self?.addCard(in: section.id) }
		heading.show(section, canAdd: !isChoosing)
	}

	/// Headings aren't items, so they don't update with them.
	private func updateHeadings() {
		let kind = UICollectionView.elementKindSectionHeader
		for path in collectionView.indexPathsForVisibleSupplementaryElements(ofKind: kind) {
			let view = collectionView.supplementaryView(forElementKind: kind, at: path)
			if let view = view as? SectionHeadingView { show(view, at: path.section) }
		}
	}

	// MARK: Tapping and holding rows

	override func collectionView(
		_ collectionView: UICollectionView, shouldHighlightItemAt indexPath: IndexPath
	) -> Bool { self.collectionView(collectionView, shouldSelectItemAt: indexPath) }

	override func collectionView(
		_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath
	) -> Bool {
		switch dataSource.itemIdentifier(for: indexPath) {
		case .card: isChoosing
		case .newCard: true
		default: false
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		switch dataSource.itemIdentifier(for: indexPath) {
		case .card(let id): choose(id, true)
		case .newCard(let section):
			collectionView.deselectItem(at: indexPath, animated: true)
			addCard(in: section)
		default: return
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView, didDeselectItemAt indexPath: IndexPath
	) {
		if case .card(let id) = dataSource.itemIdentifier(for: indexPath) { choose(id, false) }
	}

	/// A card to hold or swipe. The selected one has buttons instead.
	private func unselectedCard(at path: IndexPath) -> Card? {
		guard !isChoosing, case .card(let id) = dataSource.itemIdentifier(for: path),
			id != selectedCard
		else { return nil }
		return cardsByID[id]
	}

	override func collectionView(
		_ collectionView: UICollectionView,
		contextMenuConfigurationForItemsAt indexPaths: [IndexPath], point: CGPoint
	) -> UIContextMenuConfiguration? {
		guard let path = indexPaths.first, let card = unselectedCard(at: path) else { return nil }
		return UIContextMenuConfiguration(identifier: path as NSIndexPath, previewProvider: nil) {
			[cardActions] _ in
			cardActions.menu(for: card)
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView,
		contextMenuConfiguration configuration: UIContextMenuConfiguration,
		highlightPreviewForItemAt indexPath: IndexPath
	) -> UITargetedPreview? { .row(in: collectionView, at: indexPath) }

	override func collectionView(
		_ collectionView: UICollectionView,
		targetIndexPathForMoveOfItemFromOriginalIndexPath original: IndexPath,
		atCurrentIndexPath current: IndexPath, toProposedIndexPath proposed: IndexPath
	) -> IndexPath {
		// Cards stay below the description and subcollections.
		guard proposed.section == 0 else { return proposed }
		let fixed = dataSource.snapshot().itemIdentifiers(inSection: .top)
			.count { $0 == .description || $0 == .subcollections }
		return IndexPath(item: max(proposed.item, fixed), section: 0)
	}
}

extension CollectionViewController: MessageAnchoring {
	var messageAnchor: UIView? { isChoosing ? choiceBar : nil }
}
