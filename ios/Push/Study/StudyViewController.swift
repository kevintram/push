import UIKit

/// Goes through a queue's cards one at a time: the question, a guess, the
/// answer, a rating.
final class StudyViewController: UIViewController {
	private let session: Session
	private let model: StudyModel
	private lazy var actions = CardActions(session: session, screen: self)

	private let scroll = UIScrollView()
	private let location = UIButton(configuration: .plain())
	private let question = GrowingTextView(placeholder: "Question", font: .text(.title2))
	private let answer = GrowingTextView(
		placeholder: "Answer", font: .text(.title2), color: .textSecondary)
	private lazy var controls = StudyControls(session: session, screen: self)
	private let fade = FadeView()
	private var showsControls = true
	/// The card whose question and answer are being edited.
	private var editedCard: Card?
	private var isEditingCard: Bool { editedCard != nil }
	private var shownCard: Card.ID?
	/// What the bar's buttons were made for. New buttons lose a tap in progress,
	/// so they are only made when this changes.
	private var shownButtons: (card: Card?, isEditing: Bool)?

	init(queue: Queue, session: Session) {
		self.session = session
		model = StudyModel(queue: queue, session: session)
		super.init(nibName: nil, bundle: nil)
		title = queue.title
		hidesBottomBarWhenPushed = true
		navigationItem.largeTitleDisplayMode = .never
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		view.backgroundColor = .surface
		actions.isShowingFlaggedOnly = model.queue == .flagged
		actions.onRestore = { [weak self] cards in
			if let id = cards.first { self?.model.goBack(to: id) }
		}

		location.configuration?.contentInsets = .init(top: 12, leading: 0, bottom: 12, trailing: 0)
		// Rounded corners would cut into large text.
		location.configuration?.cornerStyle = .fixed
		location.configuration?.background.cornerRadius = 0
		location.configuration?.baseForegroundColor = .textSecondary
		location.contentHorizontalAlignment = .leading
		location.accessibilityHint = "Opens the collection"
		location.accessibilityIdentifier = "location"
		location.addAction(
			UIAction { [weak self] _ in self?.openCollection() }, for: .primaryActionTriggered)

		for (text, identifier) in [(question, "question"), (answer, "answer")] {
			text.isEditable = false
			text.isSelectable = false
			text.accessibilityIdentifier = identifier
			text.accessibilityHint = "Double-tap to edit"
			text.onChange = { [weak self] _ in self?.saveText() }
			text.addGestureRecognizer(
				UITapGestureRecognizer(target: self, action: #selector(startEditing)))
		}

		let card = UIStackView(.vertical, spacing: 12, [location, question, answer])
		card.setCustomSpacing(-1, after: location)
		location.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
		scroll.alwaysBounceVertical = true
		scroll.keyboardDismissMode = .interactive
		view.addFilling(scroll)
		scroll.addSubview(card)
		view.addSubview(fade)
		view.addSubview(controls)
		fade.translatesAutoresizingMaskIntoConstraints = false
		card.translatesAutoresizingMaskIntoConstraints = false
		controls.translatesAutoresizingMaskIntoConstraints = false

		// The controls sit low, near the thumb, until the keyboard comes up.
		view.keyboardLayoutGuide.usesBottomSafeArea = false
		let resting = controls.bottomAnchor.constraint(equalTo: view.bottomAnchor, constant: -28)
		resting.priority = .defaultHigh
		NSLayoutConstraint.activate([
			card.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 3),
			card.bottomAnchor.constraint(
				equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -16),
			card.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 20),
			card.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -20),
			card.widthAnchor.constraint(equalTo: scroll.widthAnchor, constant: -40),

			controls.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 12),
			controls.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -12),
			resting,
			fade.leadingAnchor.constraint(equalTo: view.leadingAnchor),
			fade.trailingAnchor.constraint(equalTo: view.trailingAnchor),
			fade.topAnchor.constraint(equalTo: controls.topAnchor, constant: -FadeView.height),
			fade.bottomAnchor.constraint(equalTo: view.bottomAnchor),
			controls.bottomAnchor.constraint(
				lessThanOrEqualTo: view.keyboardLayoutGuide.topAnchor, constant: -8),
		])

		controls.onGuess = { [weak self] in self?.model.guess = $0 }
		controls.onToggleAnswer = { [weak self] in self?.model.toggleAnswer() }
		controls.onRate = { [weak self] rating in
			guard let self else { return }
			Task { await self.model.rate(rating) }
		}
		NotificationCenter.default.addObserver(
			self, selector: #selector(keyboardWillShow),
			name: UIResponder.keyboardWillShowNotification, object: nil)
	}

	override func viewDidLayoutSubviews() {
		super.viewDidLayoutSubviews()
		let covered =
			!showsControls
			? view.bounds.maxY - view.keyboardLayoutGuide.layoutFrame.minY
			: view.bounds.maxY - controls.frame.minY
		let bottom = max(covered - view.safeAreaInsets.bottom, 0)
		if scroll.contentInset.bottom != bottom {
			scroll.contentInset.bottom = bottom
			scroll.verticalScrollIndicatorInsets.bottom = bottom
			// The question stays in view while the user types a guess at it.
			if controls.isGuessing, !model.isAnswerShown {
				let frame = question.convert(question.bounds, to: view)
				let hidden = frame.maxY + 12 - (view.bounds.maxY - covered)
				let room = frame.minY - view.safeAreaInsets.top
				if hidden > 0 { scroll.contentOffset.y += max(min(hidden, room), 0) }
			}
		}
	}

	override func viewWillDisappear(_ animated: Bool) {
		super.viewWillDisappear(animated)
		whenLeaving { [self] in finishEditing() }
	}

	// MARK: Showing the card

	override func updateProperties() {
		super.updateProperties()
		let query = session.queues[model.queue]!
		let card = model.current
		// The card left the queue, so what is typed next isn't meant for it.
		if let editedCard, editedCard.id != card?.id { finishEditing() }
		scroll.isHidden = card == nil
		setShowsControls(card != nil && !isEditingCard)

		if let waiting = UIContentUnavailableConfiguration.waiting(
			for: query, "cards", connection: session.connection)
		{
			contentUnavailableConfiguration = waiting
		} else {
			contentUnavailableConfiguration = card == nil ? Self.caughtUp : nil
		}

		navigationItem.attributedSubtitle = card == nil ? nil : countText
		updateButtons(card)
		guard let card else {
			shownCard = nil
			return
		}

		if shownCard != card.id {
			let isFirst = shownCard == nil
			shownCard = card.id
			scroll.setContentOffset(
				CGPoint(x: 0, y: -scroll.adjustedContentInset.top), animated: false)
			if !isFirst { UIAccessibility.post(notification: .screenChanged, argument: question) }
		}

		location.configuration?.attributedTitle = AttributedString(
			pathText(session.titles(to: card.collectionID)),
			attributes: AttributeContainer([.font: UIFont.text(.subheadline)]))
		if !isEditingCard {
			let text = session.text(of: card)
			question.show(text.prompt)
			answer.show(text.answer)
			answer.isHidden = !model.isAnswerShown || !model.hasAnswer
		}
		controls.show(
			card, guess: model.guess, hasAnswer: model.hasAnswer,
			isAnswerShown: model.isAnswerShown, isOnline: session.connection.isOnline)
		view.setNeedsLayout()
	}

	private func setShowsControls(_ isShown: Bool) {
		guard isShown != showsControls else { return }
		showsControls = isShown
		controls.isUserInteractionEnabled = isShown
		controls.accessibilityElementsHidden = !isShown
		UIView.animate(withDuration: view.window == nil ? 0 : 0.2) { [controls, fade] in
			controls.alpha = isShown ? 1 : 0
			fade.alpha = isShown ? 1 : 0
		}
		// When editing starts, a message waits to move with the keyboard.
		if !isEditingCard || view.keyboardLayoutGuide.layoutFrame.height > 0 {
			session.messages.screenChanged(animated: true)
		}
	}

	@objc private func keyboardWillShow() {
		if isEditingCard { session.messages.screenChanged(animated: true) }
	}

	/// Bars keep their text from growing too large, but forget to when a
	/// subtitle changes.
	private var countText: AttributedString {
		AttributedString(
			"\(model.cards.count) left",
			attributes: AttributeContainer([
				.font: UIFont.text(.caption1, upTo: .extraExtraExtraLarge),
				.foregroundColor: UIColor.textSecondary,
			]))
	}

	private static var caughtUp: UIContentUnavailableConfiguration {
		var content = UIContentUnavailableConfiguration.empty()
		content.image = Icon.check.image
		content.imageProperties.tintColor = .success
		content.imageProperties.preferredSymbolConfiguration = .init(pointSize: 36)
		content.text = "All caught up"
		content.textProperties.font = .text(.body, .medium)
		content.textProperties.color = .textPrimary
		content.imageToTextPadding = 10
		return content
	}

	private func updateButtons(_ card: Card?) {
		if let shownButtons, shownButtons == (card, isEditingCard) { return }
		shownButtons = (card, isEditingCard)
		guard let card else {
			navigationItem.rightBarButtonItems = []
			return
		}
		if isEditingCard {
			navigationItem.rightBarButtonItems = [
				.done { [weak self] in self?.finishEditing() }
			]
			return
		}
		let queue = UIBarButtonItem(
			image: Icon.queue.image,
			primaryAction: UIAction { [weak self] _ in self?.showQueue() })
		queue.image = Icon.queue.image
		queue.accessibilityLabel = "Queue"
		let more = UIBarButtonItem(image: Icon.more.image, menu: actions.menu(for: card))
		more.accessibilityLabel = "Card actions"
		navigationItem.rightBarButtonItems = [more, queue]
	}

	// MARK: Actions

	private func showQueue() {
		let sheet = QueueViewController(model: model, session: session)
		present(UINavigationController(rootViewController: sheet), animated: true)
	}

	private func openCollection() {
		guard let card = model.current else { return }
		show(
			CollectionViewController(
				collection: card.collectionID, session: session, selecting: card.id),
			sender: self)
	}

	// MARK: Editing the card

	@objc private func startEditing(_ tap: UITapGestureRecognizer) {
		guard let text = tap.view as? GrowingTextView, let card = model.current else { return }
		if !isEditingCard {
			editedCard = card
			for view in [question, answer] {
				view.isEditable = true
				view.isSelectable = true
			}
		}
		// Before the guess is hidden, or it would take the keyboard back afterward.
		text.becomeFirstResponder()
		setNeedsUpdateProperties()
		updatePropertiesIfNeeded()
		text.placeCursor(at: tap.location(in: text))
	}

	private func saveText() {
		guard let card = editedCard else { return }
		session.textSaver(for: card).edit(
			CardText(
				prompt: question.text,
				answer: answer.isHidden ? session.text(of: card).answer : answer.text))
	}

	private func finishEditing() {
		guard let card = editedCard else { return }
		// First, because closing the keyboard can apply a last correction.
		view.endEditing(true)
		editedCard = nil
		for view in [question, answer] {
			view.isEditable = false
			view.isSelectable = false
		}
		session.textSaver(for: card).saveNow()
		setNeedsUpdateProperties()
	}
}

/// Hides long text behind the controls, fading it out just above them.
private final class FadeView: UIView {
	static let height: CGFloat = 24
	private let gradient = CAGradientLayer()

	init() {
		super.init(frame: .zero)
		backgroundColor = .surface
		isUserInteractionEnabled = false
		gradient.colors = [UIColor.clear.cgColor, UIColor.black.cgColor]
		layer.mask = gradient
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func layoutSubviews() {
		super.layoutSubviews()
		CATransaction.begin()
		CATransaction.setDisableActions(true)
		gradient.frame = bounds
		gradient.endPoint.y = bounds.height > 0 ? Self.height / bounds.height : 1
		CATransaction.commit()
	}
}

extension StudyViewController: MessageAnchoring {
	var messageAnchor: UIView? { showsControls ? controls : nil }
}
