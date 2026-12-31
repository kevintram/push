import UIKit

/// A sheet for turning the daily reminder on and choosing its time.
final class ReminderViewController: UIViewController {
	private let reminder = Reminder.shared
	private let toggle = UISwitch()
	private let picker = UIDatePicker()
	private let note = UILabel(font: .text(.subheadline), color: .textSecondary)
	private let settings = UIButton(configuration: .plain())
	private lazy var pickerFold = FoldingView(picker)
	private lazy var noteFold = FoldingView(note)
	private lazy var settingsFold = FoldingView(settings)
	private let content = UIStackView(.vertical, spacing: 12)

	static func present(from screen: UIViewController) {
		let navigation = UINavigationController(rootViewController: ReminderViewController())
		screen.present(navigation, animated: true)
	}

	override func viewDidLoad() {
		super.viewDidLoad()
		title = "Daily reminder"
		view.backgroundColor = .sheet
		view.tintColor = .brandText
		navigationItem.rightBarButtonItem = .done { [weak self] in self?.dismiss(animated: true) }

		toggle.accessibilityLabel = "Remind me to review"
		toggle.addAction(
			UIAction { [weak self] _ in self?.setOn(self?.toggle.isOn ?? false) },
			for: .valueChanged)
		picker.datePickerMode = .time
		picker.preferredDatePickerStyle = .wheels
		picker.addAction(UIAction { [weak self] _ in self?.setTime() }, for: .valueChanged)

		let row = UIStackView(
			.horizontal, spacing: 8, alignment: .center,
			[UILabel("Remind me to review", font: .text(.body)), toggle])
		row.heightAnchor.constraint(greaterThanOrEqualToConstant: 56).isActive = true
		let group = UIStackView(.vertical, [row, pickerFold])
		group.isLayoutMarginsRelativeArrangement = true
		group.directionalLayoutMargins = .init(top: 0, leading: 20, bottom: 0, trailing: 20)
		group.backgroundColor = .group
		group.layer.cornerRadius = 26
		group.layer.cornerCurve = .continuous

		settings.configuration?.attributedTitle = AttributedString(
			"Open Settings", attributes: AttributeContainer([.font: UIFont.text(.body)]))
		settings.configuration?.baseForegroundColor = .brandText
		settings.configuration?.contentInsets = .init(top: 11, leading: 0, bottom: 11, trailing: 0)
		settings.addAction(
			UIAction { _ in
				UIApplication.shared.open(
					URL(string: UIApplication.openNotificationSettingsURLString)!)
			}, for: .primaryActionTriggered)
		let notes = UIStackView(.vertical, alignment: .leading, [noteFold, settingsFold])
		notes.isLayoutMarginsRelativeArrangement = true
		notes.directionalLayoutMargins = .init(top: 0, leading: 20, bottom: 0, trailing: 20)

		content.addArrangedSubview(group)
		content.addArrangedSubview(notes)
		view.addSubview(content)
		content.translatesAutoresizingMaskIntoConstraints = false
		NSLayoutConstraint.activate([
			content.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 8),
			content.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
			content.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
		])

		let fitted = UISheetPresentationController.Detent.custom { [weak self] context in
			guard let self else { return nil }
			let height = content.systemLayoutSizeFitting(
				CGSize(width: view.bounds.width - 32, height: 0),
				withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel
			).height
			return min(height + 96, context.maximumDetentValue)
		}
		navigationController?.sheetPresentationController?.detents = [fitted]

		NotificationCenter.default.addObserver(
			self, selector: #selector(checkPermission),
			name: UIApplication.willEnterForegroundNotification, object: nil)
		checkPermission()
	}

	override func updateProperties() {
		super.updateProperties()
		let isOn = reminder.isOn && !reminder.isBlocked
		toggle.setOn(isOn, animated: true)
		picker.date =
			Calendar.current.date(
				bySettingHour: reminder.time / 60, minute: reminder.time % 60, second: 0, of: Date()
			)
			?? Date()
		note.text =
			reminder.isBlocked
			? "Notifications are turned off for Push. To get reminders, turn them on in Settings."
			: "You’ll get one notification a day at this time."
		let show = { [self] in
			pickerFold.isOpen = isOn
			noteFold.isOpen = isOn || reminder.isBlocked
			settingsFold.isOpen = reminder.isBlocked
			view.layoutIfNeeded()
		}
		guard view.window != nil, let sheet = navigationController?.sheetPresentationController
		else { return show() }
		sheet.animateChanges {
			show()
			sheet.invalidateDetents()
		}
	}

	@objc private func checkPermission() {
		Task { await reminder.checkPermission() }
	}

	private func setOn(_ isOn: Bool) {
		Task {
			if isOn { await reminder.turnOn() } else { await reminder.turnOff() }
			setNeedsUpdateProperties()
		}
	}

	private func setTime() {
		let parts = Calendar.current.dateComponents([.hour, .minute], from: picker.date)
		Task { await reminder.setTime((parts.hour ?? 0) * 60 + (parts.minute ?? 0)) }
	}
}

/// Fades its content out as it closes over it. Hiding a view in a stack moves
/// it first, which shows while the sheet is still changing its height.
private final class FoldingView: UIView {
	private lazy var closed = heightAnchor.constraint(equalToConstant: 0)

	var isOpen = true {
		didSet {
			closed.isActive = !isOpen
			alpha = isOpen ? 1 : 0
		}
	}

	init(_ content: UIView) {
		super.init(frame: .zero)
		clipsToBounds = true
		addSubview(content)
		content.translatesAutoresizingMaskIntoConstraints = false
		// Gives way when closed, so the content keeps its size.
		let bottom = content.bottomAnchor.constraint(equalTo: bottomAnchor)
		bottom.priority = .init(500)
		NSLayoutConstraint.activate([
			content.topAnchor.constraint(equalTo: topAnchor),
			content.leadingAnchor.constraint(equalTo: leadingAnchor),
			content.trailingAnchor.constraint(equalTo: trailingAnchor),
			bottom,
		])
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }
}
