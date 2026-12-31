import UIKit

/// A sheet for looking at and changing a past rep. Every change saves itself.
final class RepViewController: UIViewController {
	private var rep: Rep
	private let session: Session
	private let reps: LiveQuery<[Rep]>
	private let guessSaver: EditSaver<String>
	private let ratingSaver: EditSaver<Rating>
	private let dateSaver: EditSaver<CalendarDate>

	private let tray = RatingTray()
	private let guess = GrowingTextView(placeholder: "Add a guess…", font: .text(.body))
	private let date = UIDatePicker()
	private let strength = StrengthChangeView(font: .text(.body), color: .textSecondary)
	private let scroll = UIScrollView()
	private let content = UIStackView(.vertical, spacing: 12)

	init(rep: Rep, session: Session) {
		self.rep = rep
		self.session = session
		reps = LiveQuery { [backend = session.backend] in backend.reps(of: rep.cardID) }
		guessSaver = EditSaver(rep.guess, session: session) { [backend = session.backend] in
			try await backend.updateRep(rep.id, rating: nil, date: nil, guess: $0)
		}
		ratingSaver = EditSaver(rep.rating, session: session) { [backend = session.backend] in
			try await backend.updateRep(rep.id, rating: $0, date: nil, guess: nil)
		}
		dateSaver = EditSaver(rep.date, session: session) { [backend = session.backend] in
			try await backend.updateRep(rep.id, rating: nil, date: $0, guess: nil)
		}
		super.init(nibName: nil, bundle: nil)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		view.backgroundColor = .sheet

		let close = UIButton(
			configuration: .glass(),
			primaryAction: UIAction { [weak self] _ in self?.dismiss(animated: true) })
		close.configuration?.image = Icon.close.image
		close.configuration?.cornerStyle = .capsule
		close.configuration?.baseForegroundColor = .textPrimary
		close.accessibilityLabel = "Close"
		// Stays inside its circle, like the buttons in a navigation bar.
		close.maximumContentSizeCategory = .large
		let heading = UILabel("Rep", font: .text(.body, .semibold))
		heading.accessibilityTraits = .header
		let bar = UIView()
		for view in [close, heading] {
			bar.addSubview(view)
			view.translatesAutoresizingMaskIntoConstraints = false
			view.centerYAnchor.constraint(equalTo: bar.centerYAnchor).isActive = true
		}

		tray.onPick = { [weak self] in
			self?.tray.selected = $0
			self?.ratingSaver.pick($0)
		}
		guess.onChange = { [weak self] in self?.guessSaver.edit($0) }
		guess.onEndEditing = { [weak self] in self?.guessSaver.saveNow() }
		guess.accessibilityLabel = "Guess"

		date.datePickerMode = .date
		date.preferredDatePickerStyle = .compact
		date.maximumDate = session.today.startOfDay
		date.addAction(
			UIAction { [weak self] _ in
				guard let self else { return }
				dateSaver.pick(CalendarDate(date.date))
			}, for: .valueChanged)

		let guessBox = makeGroup([
			UIStackView(
				.vertical, spacing: 4,
				[UILabel("Guess", font: .text(.subheadline), color: .textSecondary), guess])
		])
		guessBox.directionalLayoutMargins.top = 16
		guessBox.directionalLayoutMargins.bottom = 16

		let line = UIView()
		line.backgroundColor = .separator
		line.heightAnchor.constraint(equalToConstant: 0.5).isActive = true
		let details = makeGroup([makeRow("Date", date), line, makeRow("Strength", strength)])

		var delete = UIButton.Configuration.filled()
		delete.attributedTitle = AttributedString(
			"Delete rep", attributes: AttributeContainer([.font: UIFont.text(.body)]))
		delete.baseForegroundColor = .danger
		delete.baseBackgroundColor = .group
		delete.cornerStyle = .capsule
		let deleteButton = UIButton(
			configuration: delete,
			primaryAction: UIAction { [weak self] _ in self?.confirmDelete() })

		for view in [bar, tray, guessBox, details, deleteButton] {
			content.addArrangedSubview(view)
		}
		view.addFilling(scroll)
		scroll.addSubview(content)
		content.translatesAutoresizingMaskIntoConstraints = false
		scroll.keyboardDismissMode = .interactive
		NSLayoutConstraint.activate([
			bar.heightAnchor.constraint(equalToConstant: 44),
			close.leadingAnchor.constraint(equalTo: bar.leadingAnchor),
			close.widthAnchor.constraint(equalToConstant: 44),
			close.heightAnchor.constraint(equalToConstant: 44),
			heading.centerXAnchor.constraint(equalTo: bar.centerXAnchor),
			deleteButton.heightAnchor.constraint(greaterThanOrEqualToConstant: 52),
			content.topAnchor.constraint(
				equalTo: scroll.contentLayoutGuide.topAnchor, constant: 16),
			content.bottomAnchor.constraint(
				equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -16),
			content.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
			content.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
			content.widthAnchor.constraint(equalTo: scroll.widthAnchor, constant: -32),
		])

		let fitted = UISheetPresentationController.Detent.custom { [weak self] context in
			guard let self else { return nil }
			let size = content.systemLayoutSizeFitting(
				CGSize(width: view.bounds.width - 32, height: 0),
				withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel
			)
			return min(size.height + 32, context.maximumDetentValue)
		}
		sheetPresentationController?.detents = [fitted]
		show()
	}

	override func updateProperties() {
		super.updateProperties()
		guard let latest = reps.value else { return }
		// Deleted somewhere else.
		guard let rep = latest.first(where: { $0.id == rep.id }) else {
			dismiss(animated: true)
			return
		}
		self.rep = rep
		show()
	}

	override func viewDidDisappear(_ animated: Bool) {
		super.viewDidDisappear(animated)
		guessSaver.saveNow()
		ratingSaver.saveNow()
		dateSaver.saveNow()
	}

	private func show() {
		tray.selected = ratingSaver.value(given: rep.rating)
		if !guess.isFirstResponder { guess.show(guessSaver.value(given: rep.guess)) }
		date.date = dateSaver.value(given: rep.date).startOfDay
		strength.show(rep)
	}

	private func makeGroup(_ rows: [UIView]) -> UIStackView {
		let group = UIStackView(.vertical, rows)
		group.isLayoutMarginsRelativeArrangement = true
		group.directionalLayoutMargins = .init(top: 0, leading: 20, bottom: 0, trailing: 20)
		group.backgroundColor = .group
		group.layer.cornerRadius = 26
		group.layer.cornerCurve = .continuous
		return group
	}

	private func makeRow(_ title: String, _ value: UIView) -> UIView {
		let label = UILabel(title, font: .text(.body))
		// Side by side, unless the text is too large to fit.
		let isLarge = UIApplication.shared.preferredContentSizeCategory.isAccessibilityCategory
		let row =
			isLarge
			? UIStackView(.vertical, spacing: 4, alignment: .leading, [label, value])
			: UIStackView(
				.horizontal, spacing: 8, alignment: .center, [label, UIView(), value])
		if isLarge {
			row.isLayoutMarginsRelativeArrangement = true
			row.directionalLayoutMargins = .init(top: 12, leading: 0, bottom: 12, trailing: 0)
		}
		row.heightAnchor.constraint(greaterThanOrEqualToConstant: 56).isActive = true
		return row
	}

	private func confirmDelete() {
		confirmDelete(rep, session: session) { [self] in
			guessSaver.discard()
			ratingSaver.discard()
			dateSaver.discard()
			await withCheckedContinuation { done in
				guard presentingViewController != nil, !isBeingDismissed else {
					return done.resume()
				}
				dismiss(animated: true) { done.resume() }
			}
			session.messages.show(Message("Deleted rep"))
		}
	}
}

extension UIViewController {
	func confirmDelete(
		_ rep: Rep, session: Session, onDelete: @escaping @MainActor () async -> Void = {}
	) {
		confirm(
			"Delete this rep?",
			"This rep will be permanently deleted. You can’t undo this action."
		) {
			let deleted: Void? = await session.change {
				try await session.backend.deleteRep(rep.id)
			}
			guard deleted != nil else { return }
			await onDelete()
		}
	}

	/// Asks before something that can't be undone.
	func confirm(
		_ title: String, _ message: String, _ button: String = "Delete",
		action: @escaping @MainActor () async -> Void
	) {
		let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
		alert.addAction(UIAlertAction(title: "Cancel", style: .cancel))
		alert.addAction(
			UIAlertAction(title: button, style: .destructive) { _ in Task { await action() } })
		present(alert, animated: true)
	}
}
