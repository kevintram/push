import UIKit

/// The Study tab: how many cards there are to study, by queue.
final class QueuesViewController: UICollectionViewController {
	private let session: Session

	init(session: Session) {
		self.session = session
		super.init(collectionViewLayout: .plainList())
		title = "Study"
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	private lazy var dataSource = makeDataSource()

	override func viewDidLoad() {
		super.viewDidLoad()
		navigationItem.rightBarButtonItem = .profile(session: session, screen: self)
		navigationItem.largeTitleDisplayMode = .always

		var snapshot = NSDiffableDataSourceSnapshot<Int, Queue>()
		snapshot.appendSections([0])
		snapshot.appendItems(Queue.allCases)
		dataSource.applySnapshotUsingReloadData(snapshot)
	}

	override func updateProperties() {
		super.updateProperties()
		// Waits for them all, so the counts don't come in one at a time.
		let waiting = Queue.allCases.compactMap {
			UIContentUnavailableConfiguration.waiting(
				for: session.queues[$0]!, "cards", connection: session.connection)
		}
		contentUnavailableConfiguration = waiting.first
		collectionView.isHidden = !waiting.isEmpty

		var snapshot = dataSource.snapshot()
		snapshot.reconfigureItems(Queue.allCases)
		dataSource.apply(snapshot, animatingDifferences: false)
	}

	private func makeDataSource() -> UICollectionViewDiffableDataSource<Int, Queue> {
		let registration = UICollectionView.CellRegistration<ListCell, Queue> {
			[session] cell, _, queue in
			var content = UIListContentConfiguration.cell()
			content.text = queue.title
			content.textProperties.font = .text(.body)
			content.image = queue.icon.image
			content.imageProperties.tintColor = .textPrimary
			let scale = UIFontMetrics(forTextStyle: .body)
			content.imageProperties.reservedLayoutSize.width = scale.scaledValue(for: 24)
			// The ringing bell is much wider than the others.
			let widest = scale.scaledValue(for: 28)
			content.imageProperties.maximumSize = CGSize(width: widest, height: widest)
			content.imageToTextPadding = 12
			content.directionalLayoutMargins = .init(
				top: 15, leading: 20, bottom: 15, trailing: 8)
			cell.contentConfiguration = content

			let count = session.queues[queue]?.value?.count ?? 0
			cell.accessories = [
				.label(
					text: "\(count)",
					options: .init(
						tintColor: .textSecondary, font: .monospacedDigits(.text(.body)))),
				.disclosureIndicator(options: .init(tintColor: .faint)),
			]
			cell.accessibilityLabel = queue.title
			cell.accessibilityValue = pluralize(count, "card")
			cell.accessibilityTraits = .button
			cell.accessibilityIdentifier = queue.title
		}
		return UICollectionViewDiffableDataSource(collectionView: collectionView) {
			$0.dequeueConfiguredReusableCell(using: registration, for: $1, item: $2)
		}
	}

	override func collectionView(
		_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath
	) {
		collectionView.deselectItem(at: indexPath, animated: true)
		guard let queue = dataSource.itemIdentifier(for: indexPath) else { return }
		show(StudyViewController(queue: queue, session: session), sender: self)
	}
}

extension Queue {
	fileprivate var icon: Icon {
		switch self {
		case .due: .due
		case .new: .new
		case .late: .late
		case .flagged: .flag
		}
	}
}
