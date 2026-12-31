import UIKit

/// The title of a collection while it is being changed, in the navigation bar.
final class TitleField: UIVisualEffectView, UITextFieldDelegate {
	let field = UITextField()
	var onChange: ((String) -> Void)?
	var onDone: (() -> Void)?

	private let clear = UIButton(configuration: .plain())

	init() {
		super.init(effect: UIGlassEffect())
		cornerConfiguration = .capsule()

		field.font = .text(.body, .semibold)
		field.adjustsFontForContentSizeCategory = true
		field.maximumContentSizeCategory = .extraExtraExtraLarge
		field.textAlignment = .center
		field.placeholder = "Title"
		field.returnKeyType = .done
		field.tintColor = .brand
		field.delegate = self
		field.accessibilityLabel = "Title"
		field.accessibilityIdentifier = "title"
		field.addAction(
			UIAction { [weak self] _ in self?.changed() }, for: .editingChanged)

		clear.configuration?.image = Icon.clear.image
		clear.configuration?.baseForegroundColor = .faint
		clear.accessibilityLabel = "Clear title"
		clear.addAction(
			UIAction { [weak self] _ in
				self?.field.text = ""
				self?.changed()
			}, for: .primaryActionTriggered)

		for view in [field, clear] {
			contentView.addSubview(view)
			view.translatesAutoresizingMaskIntoConstraints = false
			view.centerYAnchor.constraint(equalTo: contentView.centerYAnchor).isActive = true
		}
		// The same room on both sides keeps the title in the middle.
		NSLayoutConstraint.activate([
			field.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 40),
			field.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -40),
			field.heightAnchor.constraint(equalToConstant: 44),
			clear.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
			clear.widthAnchor.constraint(equalToConstant: 44),
			clear.heightAnchor.constraint(equalToConstant: 44),
		])
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override var intrinsicContentSize: CGSize {
		CGSize(width: UIView.layoutFittingExpandedSize.width, height: 44)
	}

	func show(_ title: String) {
		field.text = title
		clear.isHidden = title.isEmpty
	}

	private func changed() {
		clear.isHidden = field.text?.isEmpty ?? true
		onChange?(field.text ?? "")
	}

	func textFieldShouldReturn(_ textField: UITextField) -> Bool {
		onDone?()
		return false
	}
}
