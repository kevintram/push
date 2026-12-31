import UIKit

/// The user's collections.
final class CollectionsViewController: UITableViewController {
	private let collections: LiveQuery<[CardCollection]>

	init(backend: any Backend) {
		collections = LiveQuery { backend.collections() }
		super.init(style: .plain)
		title = "Collections"
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		tableView.register(UITableViewCell.self, forCellReuseIdentifier: "collection")
	}

	override func updateProperties() {
		super.updateProperties()
		_ = collections.value
		tableView.reloadData()
	}

	override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
		collections.value?.count ?? 0
	}

	override func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath)
		-> UITableViewCell
	{
		let cell = tableView.dequeueReusableCell(withIdentifier: "collection", for: indexPath)
		var content = cell.defaultContentConfiguration()
		content.text = collections.value?[indexPath.row].displayTitle
		cell.contentConfiguration = content
		return cell
	}
}
