import UIKit

/// A card's reps, newest first, with the days between them along the right.
/// Tapping one opens it.
final class RepsPopover: UITableViewController {
	private let reps: LiveQuery<[Rep]>
	private let session: Session
	private weak var opener: UIViewController?

	init(card: Card.ID, session: Session, opener: UIViewController) {
		reps = LiveQuery { [backend = session.backend] in backend.reps(of: card) }
		self.session = session
		self.opener = opener
		super.init(style: .plain)
		preferredContentSize = CGSize(width: 340, height: 140)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		tableView.backgroundColor = .clear
		tableView.separatorStyle = .none
		tableView.rowHeight = UITableView.automaticDimension
		tableView.register(RepCell.self, forCellReuseIdentifier: "rep")

		let heading = UILabel("Reps", font: .text(.body, .semibold))
		heading.accessibilityTraits = .header
		let header = UIView()
		header.addFilling(heading, insets: .init(top: 16, leading: 20, bottom: 10, trailing: 20))
		header.frame.size = header.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
		tableView.tableHeaderView = header
	}

	override func updateProperties() {
		super.updateProperties()
		var content = UIContentUnavailableConfiguration.waiting(
			for: reps, "reps", connection: session.connection)
		if reps.value?.isEmpty == true { content = .note("No reps yet") }
		contentUnavailableConfiguration = content
		tableView.reloadData()
		tableView.layoutIfNeeded()
		let count = reps.value?.count ?? 0
		preferredContentSize.height = count == 0 ? 140 : min(tableView.contentSize.height + 12, 420)
	}

	override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
		reps.value?.count ?? 0
	}

	override func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath)
		-> UITableViewCell
	{
		let cell = tableView.dequeueReusableCell(withIdentifier: "rep", for: indexPath) as! RepCell
		let reps = reps.value!
		let rep = reps[indexPath.row]
		let newer = indexPath.row > 0 ? reps[indexPath.row - 1].date : session.today
		cell.show(
			rep, daysToNext: newer.days(since: rep.date), isNewest: indexPath.row == 0,
			isOldest: indexPath.row == reps.count - 1)
		return cell
	}

	/// Nil when the rep was just deleted and its row is still leaving.
	private func rep(at path: IndexPath) -> Rep? {
		guard let reps = reps.value, reps.indices.contains(path.row) else { return nil }
		return reps[path.row]
	}

	override func tableView(
		_ tableView: UITableView, trailingSwipeActionsConfigurationForRowAt indexPath: IndexPath
	) -> UISwipeActionsConfiguration? {
		guard let rep = rep(at: indexPath) else { return nil }
		return .delete { [weak self] in
			guard let self else { return }
			// The row going away is enough: a message would sit behind the popover.
			confirmDelete(rep, session: session)
		}
	}

	override func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
		guard let rep = rep(at: indexPath) else { return }
		dismiss(animated: true) { [session, opener] in
			opener?.present(RepViewController(rep: rep, session: session), animated: true)
		}
	}
}

private final class RepCell: UITableViewCell {
	private let rating = UIImageView()
	private let date = UILabel(font: .monospacedDigits(.text(.body)), lines: 1)
	private let strength = StrengthChangeView(font: .text(.body), color: .textSecondary)
	private let guess = UIImageView(image: Icon.guess.image)
	private let timeline = TimelineView()

	override init(style: CellStyle, reuseIdentifier: String?) {
		super.init(style: style, reuseIdentifier: reuseIdentifier)
		backgroundColor = .clear
		guess.tintColor = .faint
		guess.preferredSymbolConfiguration = .init(textStyle: .subheadline)
		for view in [rating, guess] {
			view.setContentHuggingPriority(.required, for: .horizontal)
			view.setContentCompressionResistancePriority(.required, for: .horizontal)
		}
		date.setContentCompressionResistancePriority(.required, for: .horizontal)

		let isLarge = UIApplication.shared.preferredContentSizeCategory.isAccessibilityCategory
		let facts = UIStackView(
			isLarge ? .vertical : .horizontal, spacing: isLarge ? 4 : 12,
			alignment: isLarge ? .leading : .center, [date, strength])
		let row = UIStackView(
			.horizontal, spacing: 10, alignment: .center, [rating, facts, UIView(), guess])
		contentView.addSubview(row)
		contentView.addSubview(timeline)
		row.translatesAutoresizingMaskIntoConstraints = false
		timeline.translatesAutoresizingMaskIntoConstraints = false
		NSLayoutConstraint.activate([
			contentView.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
			date.widthAnchor.constraint(greaterThanOrEqualToConstant: 58),
			row.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 20),
			row.topAnchor.constraint(greaterThanOrEqualTo: contentView.topAnchor, constant: 6),
			row.centerYAnchor.constraint(equalTo: contentView.centerYAnchor),
			timeline.leadingAnchor.constraint(equalTo: row.trailingAnchor, constant: 10),
			timeline.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -16),
			timeline.topAnchor.constraint(equalTo: contentView.topAnchor),
			timeline.bottomAnchor.constraint(equalTo: contentView.bottomAnchor),
		])
		clipsToBounds = false
		contentView.clipsToBounds = false
		isAccessibilityElement = true
		accessibilityTraits = .button
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(_ rep: Rep, daysToNext: Int, isNewest: Bool, isOldest: Bool) {
		rating.image = .rating(rep.rating)
		date.text = rep.date.shortText()
		strength.show(rep)
		guess.isHidden = rep.guess.nonBlank == nil
		timeline.show(days: daysToNext, isNewest: isNewest, isOldest: isOldest)
		accessibilityLabel = [
			rep.rating.title, rep.date.shortText(),
			rep.stabilityAfter.map { Strength(stability: $0).explanation },
			rep.guess.nonBlank.map { "Guess: \($0)" },
		].compactMap(\.self).joined(separator: ", ")
	}
}

/// A rep's dot, the line through it, and the days until the next rep. The
/// newest rep's line leads on to today.
private final class TimelineView: UIView {
	private let days = UILabel(font: .text(.footnote), color: .textSecondary, lines: 1)
	private var isNewest = false
	private var isOldest = false

	override init(frame: CGRect) {
		super.init(frame: frame)
		backgroundColor = .clear
		contentMode = .redraw
		addSubview(days)
		days.translatesAutoresizingMaskIntoConstraints = false
		NSLayoutConstraint.activate([
			days.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 14),
			days.trailingAnchor.constraint(equalTo: trailingAnchor),
			days.centerYAnchor.constraint(equalTo: topAnchor),
			days.widthAnchor.constraint(greaterThanOrEqualToConstant: 24),
		])
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	func show(days count: Int, isNewest: Bool, isOldest: Bool) {
		self.isNewest = isNewest
		self.isOldest = isOldest
		days.text = count > 0 ? "\(count)d" : nil
		setNeedsDisplay()
	}

	override func draw(_ rect: CGRect) {
		let x: CGFloat = 4
		UIColor.separator.setStroke()
		let above = UIBezierPath()
		above.lineWidth = 2
		above.move(to: CGPoint(x: x, y: 0))
		above.addLine(to: CGPoint(x: x, y: bounds.midY))
		if isNewest { above.setLineDash([3, 3], count: 2, phase: 0) }
		above.stroke()
		if !isOldest {
			let below = UIBezierPath()
			below.lineWidth = 2
			below.move(to: CGPoint(x: x, y: bounds.midY))
			below.addLine(to: CGPoint(x: x, y: bounds.maxY))
			below.stroke()
		}
		UIColor.faint.setFill()
		UIBezierPath(ovalIn: CGRect(x: x - 4, y: bounds.midY - 4, width: 8, height: 8)).fill()
	}
}
