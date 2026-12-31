import UIKit

/// A sheet with every card left in the queue, for going to another one. It
/// shows only the questions, so no answer is given away.
final class QueueViewController: UICollectionViewController {
	private let model: StudyModel
	private let session: Session
	private var hasScrolled = false
	private lazy var dataSource = makeDataSource()

	init(model: StudyModel, session: Session) {
		self.model = model
		self.session = session
		super.init(collectionViewLayout: UICollectionViewFlowLayout())
		title = "Queue"
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		collectionView.collectionViewLayout = .plainList(background: .sheet) {
			$0.trailingSwipeActionsConfigurationProvider = { [weak self] in
				guard let self, let id = dataSource.itemIdentifier(for: $0),
					let card = model.cards.first(where: { $0.id == id })
				else { return nil }
				let actions = CardActions(session: session, screen: self)
				actions.isShowingFlaggedOnly = model.queue == .flagged
				if id == model.current?.id {
					actions.onRestore = { [model] _ in model.goBack(to: id) }
				}
				return actions.swipe(for: card)
			}
		}
		navigationItem.leftBarButtonItem = UIBarButtonItem(
			systemItem: .close,
			primaryAction: UIAction { [weak self] _ in self?.dismiss(animated: true) })
	}

	override func updateProperties() {
		super.updateProperties()
		navigationItem.subtitle = "\(model.cards.count) left"
		contentUnavailableConfiguration =
			model.cards.isEmpty ? UIContentUnavailableConfiguration.note("All caught up") : nil

		var snapshot = NSDiffableDataSourceSnapshot<Int, Card.ID>()
		snapshot.appendSections([0])
		snapshot.appendItems(model.cards.map(\.id))
		snapshot.reconfigureItems(snapshot.itemIdentifiers)
		dataSource.apply(snapshot, animatingDifferences: view.window != nil)
	}

	override func viewDidDisappear(_ animated: Bool) {
		super.viewDidDisappear(animated)
		// Keeps Undo on screen after the sheet closes.
		session.messages.screenChanged()
	}

	override func viewDidLayoutSubviews() {
		super.viewDidLayoutSubviews()
		guard !hasScrolled, view.window != nil, let current = model.current?.id,
			let position = dataSource.indexPath(for: current)
		else { return }
		hasScrolled = true
		collectionView.scrollToItem(at: position, at: .centeredVertically, animated: false)
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Int, Card.ID> {
		let registration = UICollectionView.CellRegistration<CardSummaryCell, Card.ID> {
			[weak self] cell, _, id in
			guard let self, let card = model.cards.first(where: { $0.id == id }) else { return }
			cell.show(
				card, prompt: session.text(of: card).prompt, answer: nil, location: nil,
				today: session.today)
			cell.isCurrent = id == model.current?.id
		}
		return UICollectionViewDiffableDataSource(collectionView: collectionView) {
			$0.dequeueConfiguredReusableCell(using: registration, for: $1, item: $2)
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		guard let id = dataSource.itemIdentifier(for: indexPath) else { return }
		model.select(id)
		dismiss(animated: true)
	}
}
