/// The user's collections, arranged by which one each is in.
struct CollectionTree {
	struct Row: Hashable {
		let collection: CardCollection
		/// How many collections it is inside.
		let depth: Int
		let hasChildren: Bool
	}

	private let children: [CardCollection.ID?: [CardCollection]]

	init(_ collections: [CardCollection]) {
		children = Dictionary(grouping: collections, by: \.parentID)
	}

	func children(of id: CardCollection.ID?) -> [CardCollection] { children[id] ?? [] }

	/// Every collection whose parents are all expanded, each above its children.
	func rows(expanded: Set<CardCollection.ID>) -> [Row] {
		func rows(in parent: CardCollection.ID?, depth: Int) -> [Row] {
			children(of: parent).flatMap { collection in
				let row = Row(
					collection: collection, depth: depth,
					hasChildren: children[collection.id] != nil)
				let isExpanded = expanded.contains(collection.id)
				return [row] + (isExpanded ? rows(in: collection.id, depth: depth + 1) : [])
			}
		}
		return rows(in: nil, depth: 0)
	}
}

/// Where something is, from the titles above it, such as "Biology / … / Mitosis".
func pathText(_ titles: [String]) -> String {
	let titles = titles.map { $0.nonBlank ?? "Untitled" }
	let shown = titles.count > 3 ? [titles[0], "…", titles[titles.count - 1]] : titles
	return shown.joined(separator: " / ")
}
